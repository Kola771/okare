import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { PlatformDailyStats } from '@/entities/platform-daily-stats.entity';
import { UpsertPlatformStatsDto } from './dto/upsert-platform-stats.dto';

/**
 * Service CRUD pour la table "platform_daily_stats" (stats journalières plateforme).
 *
 * - Compteurs agrégés par jour : visiteurs, inscriptions, contacts, commandes.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PlatformStatsService {
  private readonly logger = new Logger(PlatformStatsService.name);

  constructor(
    @InjectRepository(PlatformDailyStats)
    private readonly repo: Repository<PlatformDailyStats>,
  ) {}

  async findRange(from: string, to: string): Promise<PlatformDailyStats[]> {
    try {
      return await this.repo.find({
        where: { businessDate: Between(from, to) },
        order: { businessDate: 'ASC' },
      });
    } catch (error) {
      this.logger.error('Erreur récupération stats plateforme', error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async findOne(date: string): Promise<PlatformDailyStats> {
    try {
      const row = await this.repo.findOne({ where: { businessDate: date } });
      if (!row) throw new NotFoundException('Stats introuvables pour cette date.');
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération stats ${date}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les stats.');
    }
  }

  async upsert(dto: UpsertPlatformStatsDto): Promise<PlatformDailyStats> {
    try {
      const existing = await this.repo.findOne({
        where: { businessDate: dto.businessDate },
      });
      if (existing) {
        Object.assign(existing, dto);
        return await this.repo.save(existing);
      }
      const row = this.repo.create(dto);
      return await this.repo.save(row);
    } catch (error) {
      this.logger.error('Erreur upsert stats plateforme', error);
      throw new InternalServerErrorException('Impossible de sauvegarder les stats.');
    }
  }
}
