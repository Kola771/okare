import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PushSubscription } from '@/entities/push-subscription.entity';
import { CreatePushSubscriptionDto } from './dto/create-push-subscription.dto';

/**
 * Service CRUD pour la table "push_subscriptions" (abonnements push navigateur).
 *
 * - Chaque abonnement est lié à un utilisateur et identifié par un endpoint unique.
 * - Logique d'upsert : si l'endpoint existe déjà, les clés et l'utilisateur sont mis à jour.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PushSubscriptionsService {
  private readonly logger = new Logger(PushSubscriptionsService.name);

  constructor(
    @InjectRepository(PushSubscription)
    private readonly repo: Repository<PushSubscription>,
  ) {}

  /** Retourne les abonnements push d'un utilisateur. */
  async findByUser(userId: string): Promise<PushSubscription[]> {
    try {
      return await this.repo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération push subs user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les abonnements.');
    }
  }

  /** Crée ou met à jour un abonnement push (upsert sur l'endpoint). */
  async create(dto: CreatePushSubscriptionDto, userId: string): Promise<PushSubscription> {
    try {
      const existing = await this.repo.findOne({ where: { endpoint: dto.endpoint } });
      if (existing) {
        existing.keys = dto.keys as any;
        existing.userId = userId;
        existing.lastUsedAt = new Date();
        return await this.repo.save(existing);
      }

      const sub = this.repo.create({ ...dto, userId });
      return await this.repo.save(sub);
    } catch (error) {
      this.logger.error('Erreur création push subscription', error);
      throw new InternalServerErrorException('Impossible de créer cet abonnement.');
    }
  }

  /** Supprime un abonnement push appartenant à l'utilisateur. */
  async remove(id: string, userId: string): Promise<{ message: string }> {
    try {
      const sub = await this.repo.findOne({ where: { id, userId } });
      if (!sub) throw new NotFoundException('Abonnement introuvable.');
      await this.repo.remove(sub);
      return { message: 'Abonnement supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression push sub ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer cet abonnement.');
    }
  }
}
