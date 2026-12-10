import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';

export interface AuditLogRow {
  id: string;
  at: string;
  who: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: string;
}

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
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async findAll(): Promise<AuditLogRow[]> {
    try {
      const logs = await this.repo.find({ order: { createdAt: 'DESC' }, take: 200 });
      const actorIds = [...new Set(logs.filter((a) => a.actorId).map((a) => a.actorId!))];
      const users = actorIds.length ? await this.userRepo.find({ where: { id: In(actorIds) }, withDeleted: true }) : [];
      const nameOf = (id: string | null) => (id ? users.find((u) => u.id === id)?.fullName ?? 'Équipe' : 'Système');
      return logs.map((a) => ({
        id: a.id,
        at: a.createdAt.toISOString(),
        who: nameOf(a.actorId),
        role: a.actorRole ?? 'Automatique',
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        detail: a.after
          ? Object.entries(a.after).map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ').slice(0, 160)
          : '',
      }));
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des logs', error);
      throw new InternalServerErrorException('Impossible de récupérer les logs.');
    }
  }

  async findByEntity(entityType: string, entityId: string): Promise<AuditLogRow[]> {
    try {
      const logs = await this.repo.find({
        where: { entityType, entityId },
        order: { createdAt: 'DESC' },
      });
      const actorIds = [...new Set(logs.filter((a) => a.actorId).map((a) => a.actorId!))];
      const users = actorIds.length ? await this.userRepo.find({ where: { id: In(actorIds) }, withDeleted: true }) : [];
      const nameOf = (id: string | null) => (id ? users.find((u) => u.id === id)?.fullName ?? 'Équipe' : 'Système');
      return logs.map((a) => ({
        id: a.id,
        at: a.createdAt.toISOString(),
        who: nameOf(a.actorId),
        role: a.actorRole ?? 'Automatique',
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        detail: a.after
          ? Object.entries(a.after).map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ').slice(0, 160)
          : '',
      }));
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
