import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { UpsertPosStatsDto } from './dto/upsert-pos-stats.dto';

/**
 * Service CRUD pour la table "pos_daily_stats" (stats journalières par point de vente).
 *
 * - Clé composite (posId, businessDate). Compteurs d'impressions, vues, contacts, commandes.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PosStatsService {
  private readonly logger = new Logger(PosStatsService.name);

  constructor(
    @InjectRepository(PosDailyStats)
    private readonly repo: Repository<PosDailyStats>,
  ) {}

  async findByPos(
    posId: string,
    from: string,
    to: string,
  ): Promise<PosDailyStats[]> {
    try {
      return await this.repo.find({
        where: { posId, businessDate: Between(from, to) },
        order: { businessDate: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup stats POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async findOne(posId: string, date: string): Promise<PosDailyStats> {
    try {
      const row = await this.repo.findOne({
        where: { posId, businessDate: date },
      });
      if (!row) throw new NotFoundException('Stats introuvables.');
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup stats POS ${posId} ${date}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async upsert(dto: UpsertPosStatsDto): Promise<PosDailyStats> {
    try {
      const existing = await this.repo.findOne({
        where: { posId: dto.posId, businessDate: dto.businessDate },
      });
      if (existing) {
        Object.assign(existing, dto);
        return await this.repo.save(existing);
      }
      const row = this.repo.create(dto);
      return await this.repo.save(row);
    } catch (error) {
      this.logger.error('Erreur upsert stats POS', error);
      throw new InternalServerErrorException('Impossible de sauvegarder les stats.');
    }
  }
}
