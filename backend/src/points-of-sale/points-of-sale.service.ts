import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreatePointOfSaleDto } from './dto/create-point-of-sale.dto';
import { UpdatePointOfSaleDto } from './dto/update-point-of-sale.dto';

/**
 * Service CRUD pour la table "points_of_sale" (points de vente).
 *
 * - Vérifie l'unicité du slug et du QR code avant création/modification.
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
  ) {}

  /** Retourne les points de vente triés par nom, avec vendeur et zone. ?q filtre par nom. includeDeleted inclut les supprimés. */
  async findAll(q?: string, includeDeleted = false): Promise<PointOfSale[]> {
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
  async findByVendor(vendorId: string): Promise<PointOfSale[]> {
    try {
      return await this.repo.find({
        where: { vendorId },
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

  /** Crée un nouveau point de vente après vérification de l'unicité slug + QR. */
  async create(dto: CreatePointOfSaleDto, caller: User): Promise<PointOfSale> {
    try {
      await this.checkSlugUnique(dto.slug);
      await this.checkQrCodeUnique(dto.qrCode);

      const pos = this.repo.create({ ...dto, deliveryZoneIds: dto.deliveryZoneIds ?? [], createdById: caller.id });
      const saved = await this.repo.save(pos);
      await this.audit(caller, 'pos.create', saved.id, null, { name: saved.name, type: saved.type, slug: saved.slug });
      return saved;
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur lors de la création du point de vente', error);
      throw new InternalServerErrorException('Impossible de créer ce point de vente.');
    }
  }

  /** Met à jour un point de vente. Vérifie l'unicité du slug si modifié. */
  async update(id: string, dto: UpdatePointOfSaleDto, caller: User): Promise<PointOfSale> {
    try {
      const pos = await this.findOne(id);
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto)) {
        if (v !== undefined && (pos as any)[k] !== v) { before[k] = (pos as any)[k]; after[k] = v; }
      }

      if (dto.slug && dto.slug !== pos.slug) {
        await this.checkSlugUnique(dto.slug, id);
      }

      await this.repo.update(id, { ...dto, updatedById: caller.id, version: pos.version + 1 } as any);
      const updated = await this.findOne(id);
      if (Object.keys(after).length) await this.audit(caller, 'pos.update', id, before, after);
      return updated;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur lors de la modification du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce point de vente.');
    }
  }

  /** Soft-delete un point de vente (renseigne deletedAt). */
  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const pos = await this.findOne(id);
      await this.repo.softRemove(pos);
      await this.audit(caller, 'pos.delete', id, null, { name: pos.name });
      return { message: 'Point de vente supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce point de vente.');
    }
  }

  /** Restaure un point de vente supprimé (soft-delete). */
  async restore(id: string, caller: User): Promise<PointOfSale> {
    try {
      await this.repo.restore(id);
      const pos = await this.repo.findOne({
        where: { id },
        relations: ['vendor', 'zone', 'zone.category', 'zone.city'],
      });
      if (!pos) throw new NotFoundException('Point de vente introuvable.');
      await this.audit(caller, 'pos.restore', id, null, { name: pos.name });
      return pos;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la restauration du point de vente ${id}`, error);
      throw new InternalServerErrorException('Impossible de restaurer ce point de vente.');
    }
  }

  /** Vérifie que le slug est unique parmi les POS actifs. */
  private async checkSlugUnique(slug: string, excludeId?: string): Promise<void> {
    const where: Record<string, unknown> = { slug };
    if (excludeId) where.id = Not(excludeId);
    const existing = await this.repo.findOne({ where, select: { id: true } });
    if (existing) throw new ConflictException('Un point de vente avec ce slug existe déjà.');
  }

  /** Vérifie que le QR code est unique. */
  private async checkQrCodeUnique(qrCode: string): Promise<void> {
    const existing = await this.repo.findOne({ where: { qrCode }, select: { id: true } });
    if (existing) throw new ConflictException('Un point de vente avec ce QR code existe déjà.');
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
