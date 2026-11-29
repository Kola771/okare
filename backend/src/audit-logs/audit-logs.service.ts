import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '@/entities/audit-log.entity';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';

/**
 * Service CRUD pour la table "audit_logs" (journal d'audit).
 *
 * - Enregistre les actions des utilisateurs (création, modification, suppression).
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  async findAll(): Promise<AuditLog[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' }, take: 200 });
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des logs', error);
      throw new InternalServerErrorException('Impossible de récupérer les logs.');
    }
  }

  async findByEntity(entityType: string, entityId: string): Promise<AuditLog[]> {
    try {
      return await this.repo.find({
        where: { entityType, entityId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération logs pour ${entityType}/${entityId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les logs.');
    }
  }

  async findByActor(actorId: string): Promise<AuditLog[]> {
    try {
      return await this.repo.find({
        where: { actorId },
        order: { createdAt: 'DESC' },
        take: 200,
      });
    } catch (error) {
      this.logger.error(`Erreur récupération logs acteur ${actorId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les logs.');
    }
  }

  async findOne(id: string): Promise<AuditLog> {
    try {
      const log = await this.repo.findOne({ where: { id } });
      if (!log) throw new NotFoundException('Log introuvable.');
      return log;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération log ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce log.');
    }
  }

  async create(dto: CreateAuditLogDto): Promise<AuditLog> {
    try {
      const log = this.repo.create(dto);
      return await this.repo.save(log);
    } catch (error) {
      this.logger.error('Erreur lors de la création du log', error);
      throw new InternalServerErrorException('Impossible de créer ce log.');
    }
  }
}
