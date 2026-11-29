import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Notification } from '@/entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';

/**
 * Service CRUD pour la table "notifications" (notifications in-app).
 *
 * - 9 types : FAVORITE_SPECIAL, FOLLOW_UP, PAYMENT_*, SUBSCRIPTION_*, REVIEW_RECEIVED, REPORT_RESOLVED, SYSTEM.
 * - Les notifications peuvent être marquées comme lues individuellement ou en masse.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  /** Retourne les 100 dernières notifications d'un utilisateur. */
  async findByUser(userId: string): Promise<Notification[]> {
    try {
      return await this.repo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        take: 100,
      });
    } catch (error) {
      this.logger.error(`Erreur récupération notifs user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les notifications.');
    }
  }

  /** Compte les notifications non lues d'un utilisateur. */
  async countUnread(userId: string): Promise<number> {
    try {
      return await this.repo.count({ where: { userId, readAt: IsNull() } });
    } catch (error) {
      this.logger.error(`Erreur comptage notifs non lues ${userId}`, error);
      throw new InternalServerErrorException('Impossible de compter les notifications.');
    }
  }

  /** Récupère une notification par son UUID. */
  async findOne(id: string): Promise<Notification> {
    try {
      const notif = await this.repo.findOne({ where: { id } });
      if (!notif) throw new NotFoundException('Notification introuvable.');
      return notif;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération notif ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cette notification.');
    }
  }

  /** Crée une nouvelle notification (réservé aux admins). */
  async create(dto: CreateNotificationDto): Promise<Notification> {
    try {
      const notif = this.repo.create(dto);
      return await this.repo.save(notif);
    } catch (error) {
      this.logger.error('Erreur création notification', error);
      throw new InternalServerErrorException('Impossible de créer cette notification.');
    }
  }

  /** Marque une notification comme lue (renseigne readAt). */
  async markRead(id: string): Promise<Notification> {
    try {
      const notif = await this.findOne(id);
      notif.readAt = new Date();
      return await this.repo.save(notif);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lecture notif ${id}`, error);
      throw new InternalServerErrorException('Impossible de marquer comme lue.');
    }
  }

  /** Marque toutes les notifications non lues d'un utilisateur comme lues. */
  async markAllRead(userId: string): Promise<{ message: string }> {
    try {
      await this.repo.update(
        { userId, readAt: IsNull() },
        { readAt: new Date() },
      );
      return { message: 'Toutes les notifications ont été lues.' };
    } catch (error) {
      this.logger.error(`Erreur lecture toutes notifs ${userId}`, error);
      throw new InternalServerErrorException('Impossible de marquer comme lues.');
    }
  }
}
