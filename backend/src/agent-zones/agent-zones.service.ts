import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentZone } from '@/entities/agent-zone.entity';
import { CreateAgentZoneDto } from './dto/create-agent-zone.dto';

/**
 * Service CRUD pour la table "agent_zones" (affectation agents–zones).
 *
 * - Clé composite (userId, zoneId). Lie un agent terrain à ses zones de couverture.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class AgentZonesService {
  private readonly logger = new Logger(AgentZonesService.name);

  constructor(
    @InjectRepository(AgentZone)
    private readonly repo: Repository<AgentZone>,
  ) {}

  async findAll(): Promise<AgentZone[]> {
    try {
      return await this.repo.find({ relations: ['user', 'zone'] });
    } catch (error) {
      this.logger.error('Erreur récupération agent_zones', error);
      throw new InternalServerErrorException('Impossible de récupérer les zones des agents.');
    }
  }

  async findByAgent(userId: string): Promise<AgentZone[]> {
    try {
      return await this.repo.find({
        where: { userId },
        relations: ['zone'],
      });
    } catch (error) {
      this.logger.error(`Erreur récupération zones agent ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les zones.');
    }
  }

  async findByZone(zoneId: string): Promise<AgentZone[]> {
    try {
      return await this.repo.find({
        where: { zoneId },
        relations: ['user'],
      });
    } catch (error) {
      this.logger.error(`Erreur récupération agents zone ${zoneId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les agents.');
    }
  }

  async create(dto: CreateAgentZoneDto, assignedById: string): Promise<AgentZone> {
    try {
      const existing = await this.repo.findOne({
        where: { userId: dto.userId, zoneId: dto.zoneId },
      });
      if (existing) {
        throw new ConflictException('Cet agent est déjà assigné à cette zone.');
      }

      const az = this.repo.create({ ...dto, assignedById });
      return await this.repo.save(az);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur création agent_zone', error);
      throw new InternalServerErrorException('Impossible d\'assigner cette zone.');
    }
  }

  async remove(userId: string, zoneId: string): Promise<{ message: string }> {
    try {
      const az = await this.repo.findOne({ where: { userId, zoneId } });
      if (!az) throw new NotFoundException('Assignation introuvable.');
      await this.repo.remove(az);
      return { message: 'Assignation supprimée avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression agent_zone ${userId}/${zoneId}`, error);
      throw new InternalServerErrorException('Impossible de supprimer cette assignation.');
    }
  }
}
