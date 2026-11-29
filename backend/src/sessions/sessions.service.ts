import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Session } from '@/entities/session.entity';

/**
 * Service CRUD pour la table "sessions" (sessions utilisateurs).
 *
 * - Gère les sessions JWT : liste, révocation unitaire ou en masse.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(
    @InjectRepository(Session)
    private readonly repo: Repository<Session>,
  ) {}

  async findByUser(userId: string): Promise<Session[]> {
    try {
      return await this.repo.find({
        where: { userId, revokedAt: IsNull() },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup sessions user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les sessions.');
    }
  }

  async findOne(id: string): Promise<Session> {
    try {
      const session = await this.repo.findOne({ where: { id } });
      if (!session) throw new NotFoundException('Session introuvable.');
      return session;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup session ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer la session.');
    }
  }

  async revoke(id: string): Promise<Session> {
    try {
      const session = await this.findOne(id);
      session.revokedAt = new Date();
      return await this.repo.save(session);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur révocation session ${id}`, error);
      throw new InternalServerErrorException('Impossible de révoquer la session.');
    }
  }

  async revokeAllForUser(userId: string): Promise<{ message: string }> {
    try {
      await this.repo.update(
        { userId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      return { message: 'Toutes les sessions ont été révoquées.' };
    } catch (error) {
      this.logger.error(`Erreur révocation sessions user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de révoquer les sessions.');
    }
  }
}
