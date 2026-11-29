import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DailySpecial } from '@/entities/daily-special.entity';
import { CreateDailySpecialDto } from './dto/create-daily-special.dto';
import { UpdateDailySpecialDto } from './dto/update-daily-special.dto';

/**
 * Service CRUD pour la table "daily_specials" (plats du jour).
 *
 * - Un plat du jour lie un plat à une date pour un POS ; unicité (posId, dishId, businessDate).
 * - Pas de soft delete : les plats du jour sont supprimés physiquement.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class DailySpecialsService {
  private readonly logger = new Logger(DailySpecialsService.name);

  constructor(
    @InjectRepository(DailySpecial)
    private readonly repo: Repository<DailySpecial>,
  ) {}

  /** Retourne tous les plats du jour d'un POS, les plus récents en premier. */
  async findByPos(posId: string): Promise<DailySpecial[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { businessDate: 'DESC' },
        relations: ['dish'],
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des plats du jour du POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les plats du jour.');
    }
  }

  /** Retourne les plats du jour d'un POS pour une date donnée. */
  async findByDate(posId: string, businessDate: string): Promise<DailySpecial[]> {
    try {
      return await this.repo.find({
        where: { posId, businessDate },
        relations: ['dish'],
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des plats du jour pour ${businessDate}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les plats du jour.');
    }
  }

  /** Retourne un plat du jour par son UUID. */
  async findOne(id: string): Promise<DailySpecial> {
    try {
      const special = await this.repo.findOne({
        where: { id },
        relations: ['dish', 'pointOfSale'],
      });
      if (!special) throw new NotFoundException('Plat du jour introuvable.');
      return special;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce plat du jour.');
    }
  }

  /** Crée un plat du jour. Vérifie qu'il n'est pas déjà programmé pour cette date. */
  async create(dto: CreateDailySpecialDto, userId: string): Promise<DailySpecial> {
    try {
      const existing = await this.repo.findOne({
        where: { posId: dto.posId, dishId: dto.dishId, businessDate: dto.businessDate },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('Ce plat est déjà programmé pour cette date.');
      }

      const special = this.repo.create({ ...dto, createdById: userId });
      return await this.repo.save(special);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur lors de la création du plat du jour', error);
      throw new InternalServerErrorException('Impossible de créer ce plat du jour.');
    }
  }

  /** Met à jour un plat du jour (prix spécial, quantité…). */
  async update(id: string, dto: UpdateDailySpecialDto): Promise<DailySpecial> {
    try {
      const special = await this.findOne(id);
      Object.assign(special, dto);
      return await this.repo.save(special);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la modification du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce plat du jour.');
    }
  }

  /** Supprime physiquement un plat du jour. */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const special = await this.findOne(id);
      await this.repo.remove(special);
      return { message: 'Plat du jour supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce plat du jour.');
    }
  }
}
