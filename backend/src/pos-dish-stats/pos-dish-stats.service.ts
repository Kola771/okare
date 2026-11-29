import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { PosDishDailyStats } from '@/entities/pos-dish-daily-stats.entity';
import { UpsertPosDishStatsDto } from './dto/upsert-pos-dish-stats.dto';

/**
 * Service CRUD pour la table "pos_dish_daily_stats" (stats journalières par plat).
 *
 * - Clé composite (posId, dishId, businessDate). Vues, contacts et confirmations par plat.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PosDishStatsService {
  private readonly logger = new Logger(PosDishStatsService.name);

  constructor(
    @InjectRepository(PosDishDailyStats)
    private readonly repo: Repository<PosDishDailyStats>,
  ) {}

  async findByPos(
    posId: string,
    from: string,
    to: string,
  ): Promise<PosDishDailyStats[]> {
    try {
      return await this.repo.find({
        where: { posId, businessDate: Between(from, to) },
        order: { businessDate: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup dish stats POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async findByDish(
    posId: string,
    dishId: string,
    from: string,
    to: string,
  ): Promise<PosDishDailyStats[]> {
    try {
      return await this.repo.find({
        where: { posId, dishId, businessDate: Between(from, to) },
        order: { businessDate: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup dish stats ${dishId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async upsert(dto: UpsertPosDishStatsDto): Promise<PosDishDailyStats> {
    try {
      const existing = await this.repo.findOne({
        where: {
          posId: dto.posId,
          dishId: dto.dishId,
          businessDate: dto.businessDate,
        },
      });
      if (existing) {
        Object.assign(existing, dto);
        return await this.repo.save(existing);
      }
      const row = this.repo.create(dto);
      return await this.repo.save(row);
    } catch (error) {
      this.logger.error('Erreur upsert dish stats', error);
      throw new InternalServerErrorException('Impossible de sauvegarder les stats.');
    }
  }
}
