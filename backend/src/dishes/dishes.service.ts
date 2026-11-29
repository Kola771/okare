import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Dish } from '@/entities/dish.entity';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';

/**
 * Service CRUD pour la table "dishes" (plats).
 *
 * - Chaque plat appartient à un point de vente ; le slug est unique par POS.
 * - Soft delete : les plats ne sont jamais supprimés physiquement.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class DishesService {
  private readonly logger = new Logger(DishesService.name);

  constructor(
    @InjectRepository(Dish)
    private readonly repo: Repository<Dish>,
  ) {}

  /** Retourne tous les plats triés par ordre puis par nom. */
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

  /** Retourne les plats d'un point de vente donné. */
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

  /** Retourne un plat par son UUID. */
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

  /** Crée un nouveau plat après vérification de l'unicité du slug dans le POS. */
  async create(dto: CreateDishDto, userId: string): Promise<Dish> {
    try {
      await this.checkSlugUniqueInPos(dto.posId, dto.slug);
      const dish = this.repo.create({ ...dto, createdById: userId });
      return await this.repo.save(dish);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur lors de la création du plat', error);
      throw new InternalServerErrorException('Impossible de créer ce plat.');
    }
  }

  /** Met à jour un plat. Vérifie l'unicité du slug si modifié. */
  async update(id: string, dto: UpdateDishDto, userId: string): Promise<Dish> {
    try {
      const dish = await this.findOne(id);

      if (dto.slug && dto.slug !== dish.slug) {
        await this.checkSlugUniqueInPos(dish.posId, dto.slug, id);
      }

      Object.assign(dish, dto);
      dish.updatedById = userId;
      return await this.repo.save(dish);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur lors de la modification du plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce plat.');
    }
  }

  /** Soft-delete un plat (renseigne deletedAt). */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const dish = await this.findOne(id);
      await this.repo.softRemove(dish);
      return { message: 'Plat supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du plat ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce plat.');
    }
  }

  /** Vérifie que le slug est unique pour ce point de vente. */
  private async checkSlugUniqueInPos(posId: string, slug: string, excludeId?: string): Promise<void> {
    const where: Record<string, unknown> = { posId, slug };
    if (excludeId) where.id = Not(excludeId);
    const existing = await this.repo.findOne({ where, select: { id: true } });
    if (existing) throw new ConflictException('Un plat avec ce slug existe déjà pour ce point de vente.');
  }
}
