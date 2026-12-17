import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'crypto';
import { Between, In, IsNull, Like, Not, Repository } from 'typeorm';
import { PointOfSale, PosStatus, PosType } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { Role, User } from '@/entities/user.entity';
import { Vendor } from '@/entities/vendor.entity';
import { distanceM } from '@/catalog/catalog.service';
import { isAdmin } from '@/scope/scope.service';
import { CreatePointOfSaleDto } from './dto/create-point-of-sale.dto';
import { UpdatePointOfSaleDto } from './dto/update-point-of-sale.dto';
import { CheckDuplicatesDto } from './dto/check-duplicates.dto';
import { ModeratePosDto, type ModerationAction } from './dto/moderate-pos.dto';
import { ManagedPosService, type ManagedPos } from './managed-pos.service';

const QR_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const UNVERSIONED = new Set(['openingHours', 'holidayPolicy', 'hoursConfirmedAt', 'pricesCheckedAt']);
const NEXT_STATUS: Record<ModerationAction, PosStatus> = {
  hold: PosStatus.PENDING, publish: PosStatus.PUBLISHED, suspend: PosStatus.SUSPENDED,
  reactivate: PosStatus.PUBLISHED, archive: PosStatus.ARCHIVED,
};

const slugify = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** « Chez Afi », « chez afi » et « CHEZ AFÍ » sont le même nom. */
const nameKey = (s: string): string => slugify(s) || s.trim().toLowerCase();

/** `ok: false` : nom refusé, `field` dit quoi changer. `ok: true` avec un message : simple information. */
export interface NameCheck { ok: boolean; field: 'name' | 'zoneId' | null; message: string | null }

/**
 * Service CRUD pour la table "points_of_sale" (points de vente).
 *
 * - Génère un slug et un QR code uniques à la création.
 * - Soft delete : les POS ne sont jamais supprimés physiquement (deletedAt).
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PointsOfSaleService {
  private readonly logger = new Logger(PointsOfSaleService.name);

  constructor(
    @InjectRepository(PointOfSale)
    private readonly repo: Repository<PointOfSale>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
    private readonly managed: ManagedPosService,
  ) {}

  /** Retourne les points de vente triés par nom, avec vendeur et zone. ?q filtre par nom. includeDeleted inclut les supprimés. zoneIds : zones de l'agent. */
  async findAll(q?: string, includeDeleted = false, zoneIds: string[] | null = null): Promise<PointOfSale[]> {
    if (zoneIds && !zoneIds.length) return [];
    try {
      const qb = this.repo.createQueryBuilder('pos')
        .leftJoinAndSelect('pos.vendor', 'vendor')
        .leftJoinAndSelect('pos.zone', 'zone')
        .leftJoinAndSelect('zone.category', 'category')
        .leftJoinAndSelect('zone.city', 'city')
        .orderBy('pos.name', 'ASC');
      if (includeDeleted) {
        qb.withDeleted();
      } else {
        qb.where('pos.deletedAt IS NULL');
      }
      if (zoneIds) qb.andWhere('pos.zoneId IN (:...zoneIds)', { zoneIds });
      if (q?.trim()) {
        qb.andWhere('LOWER(pos.name) LIKE :q', { q: `%${q.trim().toLowerCase()}%` });
      }
      return await qb.getMany();
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des points de vente', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des points de vente.');
    }
  }

  /** Retourne les points de vente d'un vendeur donné. */
  async findByVendor(vendorId: string, zoneIds: string[] | null = null): Promise<PointOfSale[]> {
    try {
      return await this.repo.find({
        where: { vendorId, ...(zoneIds ? { zoneId: In(zoneIds) } : {}) },
        order: { name: 'ASC' },
        relations: ['zone', 'zone.category', 'zone.city'],
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des points du vendeur ${vendorId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les points de vente.');
    }
  }

  /** Retourne un point de vente par son UUID. */
  async findOne(id: string): Promise<PointOfSale> {
    try {
      const pos = await this.repo.findOne({
        where: { id },
        relations: ['vendor', 'zone', 'zone.category', 'zone.city'],
      });
      if (!pos) throw new NotFoundException('Point de vente introuvable.');
      return pos;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce point de vente.');
    }
  }

  /** Vue de gestion d'un point. */
  async findManaged(id: string): Promise<ManagedPos> {
    const [view] = await this.managed.build([await this.findOne(id)]);
    return view;
  }

  /** Crée et publie un point de vente. Le slug et le QR code sont générés ici. */
  async create(dto: CreatePointOfSaleDto, caller: User): Promise<PointOfSale> {
    try {
      if (!dto.vendorId) throw new BadRequestException('Vendeur obligatoire.');
      await this.assertParticulierRule(dto.vendorId, dto.type);
      await this.assertNameRule(caller, dto.name, dto.vendorId, dto.zoneId);

      const now = new Date();
      const pos = this.repo.create({
        ...dto,
        slug: await this.uniqueSlug(dto.slug || dto.name),
        qrCode: await this.uniqueQrCode(),
        deliveryZoneIds: dto.deliveryZoneIds ?? [],
        publishedAt: now,
        consentById: caller.id,
        createdById: caller.id,
      });
      const saved = await this.repo.save(pos);
      await this.repo.manager.update(Vendor, { id: dto.vendorId, firstPublishedAt: IsNull() }, { firstPublishedAt: now });
      await this.audit(caller, 'pos.create', saved.id, null, { name: saved.name, type: saved.type, slug: saved.slug });
      return saved;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error('Erreur lors de la création du point de vente', error);
      throw new InternalServerErrorException('Impossible de créer ce point de vente.');
    }
  }

  /**
   * Met à jour un point de vente.
   * `dto.version` (facultatif) : version lue par l'écran ; 409 VERSION_CONFLICT si la fiche a changé depuis.
   */
  async update(id: string, dto: UpdatePointOfSaleDto, caller: User): Promise<PointOfSale> {
    try {
      const { version, ...changes } = dto;
      const pos = await this.findOne(id);
      if (version !== undefined && version !== pos.version) throw this.versionConflict();
      if (changes.type && changes.type !== pos.type) await this.assertParticulierRule(pos.vendorId, changes.type, id);
      // Vérifié seulement si le nom ou la zone change : un ancien doublon reste modifiable.
      const name = changes.name ?? pos.name;
      const zoneId = changes.zoneId ?? pos.zoneId;
      if (nameKey(name) !== nameKey(pos.name) || zoneId !== pos.zoneId) {
        await this.assertNameRule(caller, name, pos.vendorId, zoneId, id);
      }

      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(changes)) {
        if (v !== undefined && (pos as any)[k] !== v) { before[k] = (pos as any)[k]; after[k] = v; }
      }

      if (changes.slug && changes.slug !== pos.slug) {
        await this.checkSlugUnique(changes.slug, id);
      }

      // Horaires et « prix vérifiés » ne changent pas la version : ils ne doivent pas bloquer le formulaire Informations.
      const bump = Object.entries(changes).some(([k, v]) => v !== undefined && !UNVERSIONED.has(k));
      const res = await this.repo.update(
        { id, version: pos.version },
        { ...changes, updatedById: caller.id, version: pos.version + (bump ? 1 : 0) } as any,
      );
      if (!res.affected) throw this.versionConflict();
      const updated = await this.findOne(id);
      if (Object.keys(after).length) await this.audit(caller, 'pos.update', id, before, after);
      return updated;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Erreur lors de la modification du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce point de vente.');
    }
  }

  /**
   * Cycle de vie (OKARE_SPEC.md 12.7). Le droit de suspendre ou réactiver est vérifié par le contrôleur ;
   * ici : un point suspendu ou archivé ne peut être remis en ligne que par un admin.
   */
  async moderate(id: string, dto: ModeratePosDto, caller: User): Promise<{ ok: true }> {
    try {
      const reason = dto.reason?.trim();
      if (dto.action === 'suspend' && !reason) throw new BadRequestException('Motif obligatoire pour suspendre.');
      const pos = await this.findOne(id);
      const locked = pos.status === PosStatus.SUSPENDED || pos.status === PosStatus.ARCHIVED;
      if (locked && !isAdmin(caller)) {
        throw new ForbiddenException('Ce point est suspendu ou archivé : seul un admin peut changer son statut.');
      }
      const status = NEXT_STATUS[dto.action];
      await this.repo.update(id, { status, updatedById: caller.id });
      await this.audit(caller, `pos.${dto.action}`, id, { status: pos.status }, { status, ...(reason ? { reason } : {}) });
      return { ok: true };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Erreur lors du changement de statut du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de changer le statut de ce point de vente.');
    }
  }

  /** Points avec le même WhatsApp, ou à moins de 50 m avec un nom proche. */
  async checkDuplicates(dto: CheckDuplicatesDto): Promise<string[]> {
    const delta = 0.0006; // un peu plus de 50 m : pré-filtre SQL, la distance exacte est calculée ensuite
    const near = {
      locationLat: Between(dto.lat - delta, dto.lat + delta),
      locationLng: Between(dto.lng - delta, dto.lng + delta),
    };
    const rows = await this.repo.find({
      where: dto.whatsappPhone ? [{ whatsappPhone: dto.whatsappPhone }, near] : near,
      take: 100,
    });
    const start = slugify(dto.name).slice(0, 6);
    return rows
      .filter((p) => (!!dto.whatsappPhone && p.whatsappPhone === dto.whatsappPhone)
        || (distanceM({ lat: p.locationLat, lng: p.locationLng }, dto) < 50 && slugify(p.name).includes(start)))
      .map((p) => p.name);
  }

  /** Soft-delete un point de vente (renseigne deletedAt). */
  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const pos = await this.findOne(id);
      // Sinon il suffirait de supprimer puis de recréer le point pour contourner la suspension.
      if (pos.status === PosStatus.SUSPENDED && !isAdmin(caller)) {
        throw new ForbiddenException('Ce point est suspendu : seul un admin peut le supprimer.');
      }
      await this.repo.softRemove(pos);
      await this.audit(caller, 'pos.delete', id, null, { name: pos.name });
      return { message: 'Point de vente supprimé avec succès.' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Erreur lors de la suppression du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce point de vente.');
    }
  }

  /** Restaure un point de vente supprimé (soft-delete). */
  async restore(id: string, caller: User): Promise<PointOfSale> {
    try {
      // Le nom d'un point supprimé redevient libre : il a pu être repris entre-temps.
      const deleted = await this.repo.findOne({ where: { id }, withDeleted: true });
      if (!deleted) throw new NotFoundException('Point de vente introuvable.');
      if (deleted.deletedAt) await this.assertNameRule(caller, deleted.name, deleted.vendorId, deleted.zoneId, id);
      await this.repo.restore(id);
      const pos = await this.repo.findOne({
        where: { id },
        relations: ['vendor', 'zone', 'zone.category', 'zone.city'],
      });
      if (!pos) throw new NotFoundException('Point de vente introuvable.');
      await this.audit(caller, 'pos.restore', id, null, { name: pos.name });
      return pos;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Erreur lors de la restauration du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de restaurer ce point de vente.');
    }
  }

  /**
   * Règle de nom (OKARE_SPEC.md 12.1) : un nom appartient à un seul vendeur ; ce vendeur peut le réutiliser,
   * mais une seule fois par zone. Les points supprimés ne comptent pas. Sans zone : vérifie seulement le vendeur.
   * Les messages disent « vous » au vendeur, « ce vendeur » à l'équipe.
   */
  async checkName(caller: User, name: string, vendorId?: string, zoneId?: string, excludeId?: string): Promise<NameCheck> {
    const free: NameCheck = { ok: true, field: null, message: null };
    const self = caller.role === Role.VENDOR;
    const key = nameKey(name);
    if (!key || !vendorId) return free;
    const rows = await this.repo.find({
      where: excludeId ? { id: Not(excludeId) } : {},
      select: { id: true, name: true, vendorId: true, zoneId: true, zone: { id: true, name: true } },
      relations: { zone: true },
    });
    const same = rows.filter((p) => nameKey(p.name) === key);
    if (same.some((p) => p.vendorId !== vendorId)) {
      return { ok: false, field: 'name', message: 'Ce nom est déjà utilisé par un autre vendeur. Choisissez un autre nom.' };
    }
    const inZone = same.find((p) => p.zoneId === zoneId);
    if (inZone) {
      return {
        ok: false, field: 'zoneId',
        message: `${self ? 'Vous avez' : 'Ce vendeur a'} déjà un point « ${inZone.name} » dans la zone ${inZone.zone?.name ?? ''}. Choisissez une autre zone ou un autre nom.`,
      };
    }
    if (same.length && !zoneId) {
      const zones = [...new Set(same.map((p) => p.zone?.name).filter(Boolean))].join(', ');
      return { ok: true, field: null, message: `${self ? 'Vous utilisez' : 'Ce vendeur utilise'} déjà ce nom (zone : ${zones}). Il faudra choisir une autre zone à l'étape suivante.` };
    }
    return free;
  }

  private async assertNameRule(caller: User, name: string, vendorId: string, zoneId: string, excludeId?: string): Promise<void> {
    const check = await this.checkName(caller, name, vendorId, zoneId, excludeId);
    if (!check.ok) {
      throw new ConflictException({ code: 'POS_NAME_TAKEN', message: check.message, details: { [check.field!]: check.message } });
    }
  }

  /** Vérifie que le slug est unique parmi les POS actifs. */
  private async checkSlugUnique(slug: string, excludeId?: string): Promise<void> {
    const where: Record<string, unknown> = { slug };
    if (excludeId) where.id = Not(excludeId);
    const existing = await this.repo.findOne({ where, select: { id: true } });
    if (existing) throw new ConflictException('Un point de vente avec ce slug existe déjà.');
  }

  /** Slug libre : « chez-afi », sinon « chez-afi-2 »… Les points supprimés comptent (contrainte unique en base). */
  private async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name).slice(0, 200) || 'point-de-vente';
    const rows = await this.repo.find({ where: { slug: Like(`${base}%`) }, select: { id: true, slug: true }, withDeleted: true });
    const taken = new Set(rows.map((r) => r.slug));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  /** Code court sans caractères ambigus (OKARE_SPEC.md 12.6). */
  private async uniqueQrCode(): Promise<string> {
    for (;;) {
      const code = Array.from({ length: 6 }, () => QR_ALPHABET[randomInt(QR_ALPHABET.length)]).join('');
      if (!(await this.repo.exists({ where: { qrCode: code }, withDeleted: true }))) return code;
    }
  }

  /** Un vendeur Particulier n'a qu'un seul point de vente (OKARE_SPEC.md 12.5). */
  private async assertParticulierRule(vendorId: string, type: PosType, excludeId?: string): Promise<void> {
    const others = await this.repo.find({
      where: { vendorId, status: Not(PosStatus.ARCHIVED), ...(excludeId ? { id: Not(excludeId) } : {}) },
      select: { id: true, type: true },
    });
    if (others.length && (type === PosType.PARTICULIER || others.some((p) => p.type === PosType.PARTICULIER))) {
      throw new ConflictException({
        code: 'PARTICULIER_SINGLE_POS',
        message: "Un vendeur Particulier n'a qu'un seul point de vente.",
      });
    }
  }

  private versionConflict(): ConflictException {
    return new ConflictException({
      code: 'VERSION_CONFLICT',
      message: "Cette fiche a été modifiée par quelqu'un d'autre. Recharge la page avant d'enregistrer.",
    });
  }

  private async audit(actor: User, action: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType: 'PointOfSale', entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}
