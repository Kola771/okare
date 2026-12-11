import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { DishCategory } from '@/entities/dish-category.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreateDishCategoryDto } from './dto/create-dish-category.dto';
import { UpdateDishCategoryDto } from './dto/update-dish-category.dto';

@Injectable()
export class DishCategoriesService {
  private readonly logger = new Logger(DishCategoriesService.name);

  constructor(
    @InjectRepository(DishCategory)
    private readonly repo: Repository<DishCategory>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  /**
   * Retourne les catégories de plats triées par sortOrder puis nom.
   * Par défaut seulement les actives (filtres de l'accueil client, formulaire de plat).
   */
  async findAll(activeOnly = true): Promise<DishCategory[]> {
    try {
      return await this.repo.find({
        where: activeOnly ? { isActive: true } : {},
        order: { sortOrder: 'ASC', name: 'ASC' },
      });
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des catégories de plats', error);
      throw new InternalServerErrorException('Impossible de récupérer les catégories de plats.');
    }
  }

  async findOne(id: string): Promise<DishCategory> {
    try {
      const category = await this.repo.findOne({ where: { id } });

      if (!category) {
        throw new NotFoundException('Catégorie de plat introuvable.');
      }

      return category;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération de la catégorie de plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cette catégorie.');
    }
  }

  async create(dto: CreateDishCategoryDto, caller: User): Promise<DishCategory> {
    try {
      await this.checkNameUnique(dto.name);
      await this.checkSlugUnique(dto.slug);

      const category = this.repo.create(dto);
      const saved = await this.repo.save(category);
      await this.audit(caller, 'dish-category.create', saved.id, null, { name: saved.name, slug: saved.slug });
      return saved;
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur lors de la création de la catégorie de plat', error);
      throw new InternalServerErrorException('Impossible de créer cette catégorie.');
    }
  }

  async update(id: string, dto: UpdateDishCategoryDto, caller: User): Promise<DishCategory> {
    try {
      const category = await this.findOne(id);
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto)) {
        if (v !== undefined && (category as any)[k] !== v) { before[k] = (category as any)[k]; after[k] = v; }
      }

      if (dto.name) {
        await this.checkNameUnique(dto.name, id);
      }
      if (dto.slug) {
        await this.checkSlugUnique(dto.slug, id);
      }

      Object.assign(category, dto);
      const saved = await this.repo.save(category);
      if (Object.keys(after).length) await this.audit(caller, 'dish-category.update', id, before, after);
      return saved;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur lors de la modification de la catégorie de plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier cette catégorie.');
    }
  }

  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const category = await this.findOne(id);
      await this.repo.remove(category);
      await this.audit(caller, 'dish-category.delete', id, null, { name: category.name });
      return { message: 'Catégorie de plat supprimée avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression de la catégorie de plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer cette catégorie.');
    }
  }

  private async checkNameUnique(name: string, excludeId?: string): Promise<void> {
    const existing = await this.repo.findOne({
      where: excludeId ? { name, id: Not(excludeId) } : { name },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('Une catégorie avec ce nom existe déjà.');
    }
  }

  private async checkSlugUnique(slug: string, excludeId?: string): Promise<void> {
    const existing = await this.repo.findOne({
      where: excludeId ? { slug, id: Not(excludeId) } : { slug },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('Une catégorie avec ce slug existe déjà.');
    }
  }

  private async audit(actor: User, action: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType: 'DishCategory', entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}
