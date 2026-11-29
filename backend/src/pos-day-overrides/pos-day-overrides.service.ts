import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PosDayOverride } from '@/entities/pos-day-override.entity';
import { CreatePosDayOverrideDto } from './dto/create-pos-day-override.dto';
import { UpdatePosDayOverrideDto } from './dto/update-pos-day-override.dto';

/**
 * Service CRUD pour la table "pos_day_overrides" (exceptions horaires).
 *
 * - Permet de modifier les horaires d'un point de vente pour un jour donné.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PosDayOverridesService {
  private readonly logger = new Logger(PosDayOverridesService.name);

  constructor(
    @InjectRepository(PosDayOverride)
    private readonly repo: Repository<PosDayOverride>,
  ) {}

  async findByPos(posId: string): Promise<PosDayOverride[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { businessDate: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération overrides POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les exceptions.');
    }
  }

  async findOne(id: string): Promise<PosDayOverride> {
    try {
      const ov = await this.repo.findOne({ where: { id }, relations: ['pointOfSale'] });
      if (!ov) throw new NotFoundException('Exception introuvable.');
      return ov;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération override ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cette exception.');
    }
  }

  async create(dto: CreatePosDayOverrideDto, userId: string): Promise<PosDayOverride> {
    try {
      const existing = await this.repo.findOne({
        where: { posId: dto.posId, businessDate: dto.businessDate },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('Une exception existe déjà pour ce jour.');
      }

      const ov = this.repo.create({ ...dto, createdById: userId });
      return await this.repo.save(ov);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur création override', error);
      throw new InternalServerErrorException('Impossible de créer cette exception.');
    }
  }

  async update(id: string, dto: UpdatePosDayOverrideDto): Promise<PosDayOverride> {
    try {
      const ov = await this.findOne(id);
      Object.assign(ov, dto);
      return await this.repo.save(ov);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification override ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier cette exception.');
    }
  }

  async remove(id: string): Promise<{ message: string }> {
    try {
      const ov = await this.findOne(id);
      await this.repo.remove(ov);
      return { message: 'Exception supprimée avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression override ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer cette exception.');
    }
  }
}
