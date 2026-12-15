import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Not, Repository } from 'typeorm';
import { Dish } from '@/entities/dish.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';

/** Champs d'un plat dont la modification vaut vérification des prix (OKARE_SPEC.md 12.3). */
const MENU_FIELDS = ['name', 'priceXof', 'description', 'categoryId', 'moment'];

@Injectable()
export class DishesService {
  private readonly logger = new Logger(DishesService.name);

  constructor(
    @InjectRepository(Dish)
    private readonly repo: Repository<Dish>,
    @InjectRepository(PointOfSale)
    private readonly posRepo: Repository<PointOfSale>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async findAll(): Promise<Dish[]> {
    try {
      return await this.repo.find({
        order: { sortOrder: 'ASC', name: 'ASC' },
        relations: ['pointOfSale'],
      });
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des plats', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des plats.');
    }
  }

  async findByPos(posId: string): Promise<Dish[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { sortOrder: 'ASC', name: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des plats du POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les plats.');
    }
  }

  async findOne(id: string): Promise<Dish> {
    try {
      const dish = await this.repo.findOne({
        where: { id },
        relations: ['pointOfSale'],
      });
      if (!dish) throw new NotFoundException('Plat introuvable.');
      return dish;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération du plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce plat.');
    }
  }

  async create(dto: CreateDishDto, caller: User): Promise<Dish> {
    try {
      const slug = await this.freeSlugInPos(dto.posId, dto.slug);
      const dish = this.repo.create({ ...dto, slug, createdById: caller.id });
      const saved = await this.repo.save(dish);
      await this.markPricesChecked(dto.posId);
      await this.audit(caller, 'dish.create', saved.id, null, { name: saved.name, posId: saved.posId, slug: saved.slug });
      return saved;
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur lors de la création du plat', error);
      throw new InternalServerErrorException('Impossible de créer ce plat.');
    }
  }

  async update(id: string, dto: UpdateDishDto, caller: User): Promise<Dish> {
    try {
      const dish = await this.findOne(id);
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto)) {
        if (v !== undefined && (dish as any)[k] !== v) { before[k] = (dish as any)[k]; after[k] = v; }
      }

      const slug = dto.slug && dto.slug !== dish.slug ? await this.freeSlugInPos(dish.posId, dto.slug, id) : dish.slug;

      Object.assign(dish, dto, { slug });
      dish.updatedById = caller.id;
      const saved = await this.repo.save(dish);
      if (MENU_FIELDS.some((k) => k in after)) await this.markPricesChecked(dish.posId);
      if (Object.keys(after).length) await this.audit(caller, 'dish.update', id, before, after);
      return saved;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur lors de la modification du plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce plat.');
    }
  }

  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const dish = await this.findOne(id);
      await this.repo.softRemove(dish);
      await this.audit(caller, 'dish.delete', id, null, { name: dish.name, posId: dish.posId });
      return { message: 'Plat supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce plat.');
    }
  }

  /**
   * Slug libre dans le point. Un plat au menu avec le même nom → 409. Un plat supprimé garde son slug
   * (contrainte unique en base) : on ajoute alors un suffixe pour pouvoir recréer le plat.
   */
  private async freeSlugInPos(posId: string, base: string, excludeId?: string): Promise<string> {
    const rows = await this.repo.find({
      where: { posId, slug: Like(`${base}%`), ...(excludeId ? { id: Not(excludeId) } : {}) },
      select: { id: true, slug: true, deletedAt: true },
      withDeleted: true,
    });
    if (rows.some((r) => !r.deletedAt && r.slug === base)) {
      throw new ConflictException('Un plat avec ce nom est déjà au menu de ce point de vente.');
    }
    const taken = new Set(rows.map((r) => r.slug));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  private async markPricesChecked(posId: string): Promise<void> {
    await this.posRepo.update(posId, { pricesCheckedAt: new Date() });
  }

  private async audit(actor: User, action: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType: 'Dish', entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}
