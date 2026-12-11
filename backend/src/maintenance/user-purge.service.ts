import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, LessThanOrEqual, Not } from 'typeorm';
import { User } from '@/entities/user.entity';
import { Session } from '@/entities/session.entity';
import { Review, ReviewStatus } from '@/entities/review.entity';
import { Report } from '@/entities/report.entity';
import { ClaimRequest } from '@/entities/claim-request.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Media, MediaOwner } from '@/entities/media.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { StorageService } from '@/media/storage.service';

/** Bilan d'un compte supprimé définitivement (aussi écrit dans le journal d'audit). */
export interface PurgedUser {
  id: string;
  role: string;
  deletedAt: string;
  reviews: number;
  reports: number;
  claimRequests: number;
  media: number;
}

export interface UserPurgeResult {
  /** Comptes bloqués depuis assez longtemps, passés en supprimés (deletedAt) lors de ce passage. */
  blockedCutoff: string;
  softDeleted: string[];
  /** Comptes supprimés (deletedAt) depuis assez longtemps, effacés définitivement. */
  purgeCutoff: string;
  purged: PurgedUser[];
  failed: { id: string; step: 'soft-delete' | 'purge'; error: string }[];
}

type UserRow = Pick<User, 'id' | 'role' | 'blockedAt' | 'deletedAt'>;

const DAY_MS = 86_400_000;

/** Lit un nombre de jours dans l'environnement (entier ≥ 1), sinon la valeur par défaut. */
function days(config: ConfigService, key: string, fallback: number): number {
  const n = Number(config.get(key, fallback));
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
}

/**
 * Cycle de vie des comptes, chaque nuit à 3 h 30 (heure de Cotonou), désactivable avec USER_PURGE_ENABLED=false.
 * Lancement manuel : `npm run purge:users` (option `--dry-run` pour lister sans rien modifier).
 *
 * 1. Compte bloqué depuis au moins USER_BLOCKED_DELETE_AFTER_DAYS jours (60) → supprimé (deletedAt rempli) et
 *    sessions révoquées. Le numéro et l'e-mail restent réservés : impossible de se réinscrire avec avant la purge.
 * 2. Compte supprimé (deletedAt) depuis au moins USER_PURGE_AFTER_DAYS jours (30) → effacé définitivement.
 *    Un compte bloqué disparaît donc au bout de 60 + 30 = 90 jours.
 *
 * Pour chaque compte effacé, dans une transaction :
 * - supprimés à la main (pas de clé étrangère) : demandes de revendication, médias du compte (avatar), de ses
 *   avis et de ses signalements ;
 * - puis la ligne `users`, ce qui supprime en cascade : sessions, favoris, contacts (et leurs suivis et lignes de
 *   commande), avis, signalements émis, notifications, abonnements push, zones d'agent ;
 * - la fiche vendeur éventuelle est conservée, détachée du compte (vendors.userId → NULL) : ses points de vente
 *   restent en ligne ;
 * - la note moyenne des points de vente dont des avis ont disparu est recalculée.
 * Les fichiers des médias sont effacés du stockage après la transaction.
 *
 * Conservés : le journal d'audit (où chaque opération ajoute `user.auto_delete` ou `user.purge`), les signalements
 * visant ce compte et les éléments qu'il a créés en tant qu'équipe (vendeurs, photos de points de vente…).
 */
@Injectable()
export class UserPurgeService {
  private readonly logger = new Logger(UserPurgeService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /** Jours de blocage avant suppression (USER_BLOCKED_DELETE_AFTER_DAYS, défaut 60). */
  get blockedDays(): number {
    return days(this.config, 'USER_BLOCKED_DELETE_AFTER_DAYS', 60);
  }

  /** Jours entre la suppression et l'effacement définitif (USER_PURGE_AFTER_DAYS, défaut 30). */
  get retentionDays(): number {
    return days(this.config, 'USER_PURGE_AFTER_DAYS', 30);
  }

  @Cron('30 3 * * *', { name: 'user-purge', timeZone: 'Africa/Porto-Novo' })
  async scheduledPurge(): Promise<void> {
    if (this.config.get('USER_PURGE_ENABLED', 'true') === 'false') return;
    try {
      const r = await this.run();
      if (r.softDeleted.length || r.purged.length || r.failed.length) {
        this.logger.log(
          `Comptes : ${r.softDeleted.length} bloqué(s) supprimé(s), ${r.purged.length} effacé(s), ${r.failed.length} échec(s).`,
        );
      }
    } catch (error) {
      this.logger.error('Purge des comptes échouée', error);
    }
  }

  /** Ce que ferait `run()` maintenant, sans rien modifier. */
  async findCandidates(now = new Date()) {
    const blockedCutoff = new Date(now.getTime() - this.blockedDays * DAY_MS);
    const purgeCutoff = new Date(now.getTime() - this.retentionDays * DAY_MS);
    const repo = this.dataSource.getRepository(User);
    const select = { id: true, role: true, blockedAt: true, deletedAt: true } as const;
    const [blocked, expired] = await Promise.all([
      repo.find({
        where: { isBlocked: true, blockedAt: LessThanOrEqual(blockedCutoff) },
        select,
        order: { blockedAt: 'ASC' },
      }),
      repo.find({
        withDeleted: true,
        where: { deletedAt: LessThanOrEqual(purgeCutoff) },
        select,
        order: { deletedAt: 'ASC' },
      }),
    ]);
    return { blockedCutoff, blocked: blocked as UserRow[], purgeCutoff, expired: expired as UserRow[] };
  }

  /**
   * Étape 1 (bloqués → supprimés) puis étape 2 (effacement). Un compte passé en supprimé à l'étape 1 a un
   * deletedAt tout neuf : il n'est pas effacé dans le même passage. Un échec n'arrête pas les comptes suivants.
   */
  async run(now = new Date()): Promise<UserPurgeResult> {
    const { blockedCutoff, blocked, purgeCutoff, expired } = await this.findCandidates(now);
    const result: UserPurgeResult = {
      blockedCutoff: blockedCutoff.toISOString(),
      softDeleted: [],
      purgeCutoff: purgeCutoff.toISOString(),
      purged: [],
      failed: [],
    };

    for (const user of blocked) {
      try {
        await this.softDeleteBlocked(user, now);
        result.softDeleted.push(user.id);
      } catch (error) {
        this.logger.error(`Suppression du compte bloqué ${user.id} échouée`, error);
        result.failed.push({ id: user.id, step: 'soft-delete', error: errorMessage(error) });
      }
    }

    for (const user of expired) {
      try {
        result.purged.push(await this.purgeOne(user));
      } catch (error) {
        this.logger.error(`Effacement du compte ${user.id} échoué`, error);
        result.failed.push({ id: user.id, step: 'purge', error: errorMessage(error) });
      }
    }
    return result;
  }

  private async softDeleteBlocked(user: UserRow, now: Date): Promise<void> {
    await this.dataSource.transaction(async (m) => {
      await m.update(Session, { userId: user.id, revokedAt: IsNull() }, { revokedAt: now });
      // Garde-fou : ne touche que si le compte est toujours bloqué et pas déjà supprimé (débloqué entre-temps ?).
      const res = await m.update(User, { id: user.id, isBlocked: true, deletedAt: IsNull() }, { deletedAt: now });
      if (!res.affected) return;
      await m.insert(AuditLog, {
        actorId: null,
        actorRole: null,
        action: 'user.auto_delete',
        entityType: 'User',
        entityId: user.id,
        before: { blockedAt: user.blockedAt ? new Date(user.blockedAt).toISOString() : 'inconnue' },
        after: { deletedAt: now.toISOString(), reason: `bloqué depuis au moins ${this.blockedDays} jours` },
        ipHash: null,
      });
    });
  }

  private async purgeOne(user: UserRow): Promise<PurgedUser> {
    const { files, summary } = await this.dataSource.transaction(async (m) => {
      const reviews = await m.find(Review, { where: { userId: user.id }, select: { id: true, posId: true } });
      const reviewIds = reviews.map((r) => r.id);
      const reportIds = (await m.find(Report, { where: { userId: user.id }, select: { id: true } })).map((r) => r.id);

      const owners: { ownerType: MediaOwner; ids: string[] }[] = [
        { ownerType: MediaOwner.USER, ids: [user.id] },
        { ownerType: MediaOwner.REVIEW, ids: reviewIds },
        { ownerType: MediaOwner.REPORT, ids: reportIds },
      ].filter((o) => o.ids.length);
      const media = await m.find(Media, {
        withDeleted: true,
        where: owners.map((o) => ({ ownerType: o.ownerType, ownerId: In(o.ids) })),
        select: { id: true, originalKey: true },
      });

      const claimRequests = (await m.delete(ClaimRequest, { userId: user.id })).affected ?? 0;
      if (media.length) await m.delete(Media, { id: In(media.map((x) => x.id)) });
      // Effacement définitif : les tables liées par clé étrangère suivent en cascade (avis et signalements compris).
      await m.delete(User, { id: user.id, deletedAt: Not(IsNull()) });

      await this.refreshRatings(m, [...new Set(reviews.map((r) => r.posId))]);

      const summary: PurgedUser = {
        id: user.id,
        role: user.role,
        deletedAt: new Date(user.deletedAt!).toISOString(),
        reviews: reviewIds.length,
        reports: reportIds.length,
        claimRequests,
        media: media.length,
      };
      await m.insert(AuditLog, {
        actorId: null,
        actorRole: null,
        action: 'user.purge',
        entityType: 'User',
        entityId: user.id,
        before: { role: user.role, deletedAt: summary.deletedAt },
        after: { reviews: summary.reviews, reports: summary.reports, claimRequests, media: summary.media },
        ipHash: null,
      });
      return { files: media.map((x) => x.originalKey), summary };
    });

    // Fichiers effacés après la transaction : la base reste cohérente même si le disque échoue (erreur journalisée).
    for (const key of files) await this.storage.delete(key);
    return summary;
  }

  /** Recalcule note moyenne et nombre d'avis publiés des points de vente donnés. */
  private async refreshRatings(m: EntityManager, posIds: string[]): Promise<void> {
    for (const posId of posIds) {
      const row = await m
        .createQueryBuilder(Review, 'r')
        .select('AVG(r.rating)', 'avg')
        .addSelect('COUNT(*)', 'count')
        .where('r.posId = :posId AND r.status = :status', { posId, status: ReviewStatus.PUBLISHED })
        .getRawOne<{ avg: string | null; count: string }>();
      const count = Number(row?.count ?? 0);
      await m.update(
        PointOfSale,
        { id: posId },
        { ratingCount: count, ratingAvg: count ? Number(row!.avg) : null },
      );
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
