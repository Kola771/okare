import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, LessThanOrEqual, Not, IsNull } from 'typeorm';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Dish } from '@/entities/dish.entity';
import { Review } from '@/entities/review.entity';
import { Report } from '@/entities/report.entity';
import { Media, MediaOwner } from '@/entities/media.entity';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { PosDishDailyStats } from '@/entities/pos-dish-daily-stats.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { StorageService } from '@/media/storage.service';

/** Bilan d'un point de vente purgé (aussi écrit dans le journal d'audit). */
export interface PurgedPos {
  id: string;
  name: string;
  deletedAt: string;
  dishes: number;
  media: number;
  reports: number;
  dailyStats: number;
  dishStats: number;
}

export interface PurgeResult {
  cutoff: string;
  purged: PurgedPos[];
  failed: { id: string; error: string }[];
}

const DAY_MS = 86_400_000;

/**
 * Purge définitive des points de vente supprimés (soft-delete) depuis au moins N jours (POS_PURGE_AFTER_DAYS, 30).
 *
 * Tâche planifiée chaque nuit à 3 h (heure de Cotonou), désactivable avec POS_PURGE_ENABLED=false.
 * Lancement manuel : `npm run purge:pos` (option `--dry-run` pour lister sans supprimer).
 *
 * Pour chaque point de vente, dans une transaction :
 * - supprimés à la main (pas de clé étrangère) : statistiques journalières (point et plats), signalements visant
 *   le point, ses plats ou ses avis, médias du point, de ses plats, de ses avis et de ces signalements ;
 * - puis la ligne `points_of_sale`, ce qui supprime en cascade (clés étrangères ON DELETE CASCADE) : plats,
 *   plats du jour, horaires exceptionnels, favoris, contacts (et leurs suivis et lignes de commande), avis,
 *   tests de réponse, liens de partage des stats, abonnements (et leurs zones et créneaux), liste d'attente.
 * Les fichiers des médias sont effacés du stockage après la transaction.
 *
 * Conservés : la fiche vendeur, ses commandes et paiements (rattachés au vendeur, pas au point), et le journal
 * d'audit (historique), où chaque purge ajoute une ligne `pos.purge` avec le bilan.
 */
@Injectable()
export class PosPurgeService {
  private readonly logger = new Logger(PosPurgeService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /** Délai avant purge, en jours (POS_PURGE_AFTER_DAYS, défaut 30, minimum 1). */
  get retentionDays(): number {
    const n = Number(this.config.get('POS_PURGE_AFTER_DAYS', 30));
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 30;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'pos-purge', timeZone: 'Africa/Porto-Novo' })
  async scheduledPurge(): Promise<void> {
    if (this.config.get('POS_PURGE_ENABLED', 'true') === 'false') return;
    try {
      const r = await this.purge();
      if (r.purged.length || r.failed.length) {
        this.logger.log(`Purge : ${r.purged.length} point(s) de vente supprimé(s), ${r.failed.length} échec(s).`);
      }
    } catch (error) {
      this.logger.error('Purge des points de vente échouée', error);
    }
  }

  /** Points de vente à purger : supprimés (deletedAt) au plus tard à `cutoff`. */
  async findExpired(now = new Date()): Promise<{ cutoff: Date; list: PointOfSale[] }> {
    const cutoff = new Date(now.getTime() - this.retentionDays * DAY_MS);
    const list = await this.dataSource.getRepository(PointOfSale).find({
      withDeleted: true,
      where: { deletedAt: LessThanOrEqual(cutoff) },
      select: { id: true, name: true, deletedAt: true },
      order: { deletedAt: 'ASC' },
    });
    return { cutoff, list };
  }

  /** Purge tous les points de vente expirés. Un échec n'empêche pas de purger les suivants. */
  async purge(now = new Date()): Promise<PurgeResult> {
    const { cutoff, list } = await this.findExpired(now);
    const result: PurgeResult = { cutoff: cutoff.toISOString(), purged: [], failed: [] };
    for (const pos of list) {
      try {
        result.purged.push(await this.purgeOne(pos));
      } catch (error) {
        this.logger.error(`Purge du point de vente ${pos.id} échouée`, error);
        result.failed.push({ id: pos.id, error: error instanceof Error ? error.message : String(error) });
      }
    }
    return result;
  }

  private async purgeOne(pos: PointOfSale): Promise<PurgedPos> {
    const { files, summary } = await this.dataSource.transaction(async (m) => {
      const dishIds = (await m.find(Dish, { withDeleted: true, where: { posId: pos.id }, select: { id: true } })).map((d) => d.id);
      const reviewIds = (await m.find(Review, { where: { posId: pos.id }, select: { id: true } })).map((r) => r.id);

      const reportWhere = [
        { posId: pos.id },
        ...(dishIds.length ? [{ dishId: In(dishIds) }] : []),
        ...(reviewIds.length ? [{ reviewId: In(reviewIds) }] : []),
      ];
      const reportIds = (await m.find(Report, { where: reportWhere, select: { id: true } })).map((r) => r.id);

      const owners: { ownerType: MediaOwner; ids: string[] }[] = [
        { ownerType: MediaOwner.POS, ids: [pos.id] },
        { ownerType: MediaOwner.DISH, ids: dishIds },
        { ownerType: MediaOwner.REVIEW, ids: reviewIds },
        { ownerType: MediaOwner.REPORT, ids: reportIds },
      ].filter((o) => o.ids.length);
      const media = await m.find(Media, {
        withDeleted: true,
        where: owners.map((o) => ({ ownerType: o.ownerType, ownerId: In(o.ids) })),
        select: { id: true, originalKey: true },
      });

      const dailyStats = (await m.delete(PosDailyStats, { posId: pos.id })).affected ?? 0;
      const dishStats = (await m.delete(PosDishDailyStats, { posId: pos.id })).affected ?? 0;
      if (reportIds.length) await m.delete(Report, { id: In(reportIds) });
      if (media.length) await m.delete(Media, { id: In(media.map((x) => x.id)) });
      // Suppression définitive : les tables liées par clé étrangère suivent en cascade.
      await m.delete(PointOfSale, { id: pos.id, deletedAt: Not(IsNull()) });

      const summary: PurgedPos = {
        id: pos.id,
        name: pos.name,
        deletedAt: new Date(pos.deletedAt!).toISOString(),
        dishes: dishIds.length,
        media: media.length,
        reports: reportIds.length,
        dailyStats,
        dishStats,
      };
      await m.insert(AuditLog, {
        actorId: null,
        actorRole: null,
        action: 'pos.purge',
        entityType: 'PointOfSale',
        entityId: pos.id,
        before: { name: pos.name, deletedAt: summary.deletedAt },
        after: { dishes: summary.dishes, media: summary.media, reports: summary.reports, dailyStats, dishStats },
        ipHash: null,
      });
      return { files: media.map((x) => x.originalKey), summary };
    });

    // Fichiers effacés après la transaction : la base reste cohérente même si le disque échoue (erreur journalisée).
    for (const key of files) await this.storage.delete(key);
    return summary;
  }
}
