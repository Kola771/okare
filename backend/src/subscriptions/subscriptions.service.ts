import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Subscription } from '@/entities/subscription.entity';
import { SubscriptionZone } from '@/entities/subscription-zone.entity';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';

/**
 * Service CRUD pour la table "subscriptions" (abonnements pub) et "subscription_zones".
 *
 * - Un abonnement lie un point de vente à une ou plusieurs zones pendant une période.
 * - La création est transactionnelle : abonnement + zones insérés ensemble.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectRepository(Subscription)
    private readonly repo: Repository<Subscription>,
    @InjectRepository(SubscriptionZone)
    private readonly zoneRepo: Repository<SubscriptionZone>,
    private readonly ds: DataSource,
  ) {}

  /** Retourne tous les abonnements, les plus récents en premier. */
  async findAll(): Promise<Subscription[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur récupération abonnements', error);
      throw new InternalServerErrorException('Impossible de récupérer les abonnements.');
    }
  }

  /** Retourne les abonnements d'un point de vente donné. */
  async findByPos(posId: string): Promise<Subscription[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup abonnements POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les abonnements.');
    }
  }

  /** Récupère un abonnement par son UUID. */
  async findOne(id: string): Promise<Subscription> {
    try {
      const sub = await this.repo.findOne({ where: { id } });
      if (!sub) throw new NotFoundException('Abonnement introuvable.');
      return sub;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup abonnement ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer l\'abonnement.');
    }
  }

  /** Retourne les zones associées à un abonnement. */
  async findZones(subscriptionId: string): Promise<SubscriptionZone[]> {
    try {
      return await this.zoneRepo.find({ where: { subscriptionId } });
    } catch (error) {
      this.logger.error(`Erreur récup zones abo ${subscriptionId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les zones.');
    }
  }

  /** Crée un abonnement et ses zones dans une transaction atomique. */
  async create(
    dto: CreateSubscriptionDto,
    createdById: string,
  ): Promise<Subscription> {
    const qr = this.ds.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      const { zones, ...data } = dto;
      const sub = qr.manager.create(Subscription, { ...data, createdById });
      const saved = await qr.manager.save(sub);
      if (zones?.length) {
        const rows = zones.map((z) =>
          qr.manager.create(SubscriptionZone, {
            subscriptionId: saved.id,
            ...z,
          }),
        );
        await qr.manager.save(rows);
      }
      await qr.commitTransaction();
      return saved;
    } catch (error) {
      await qr.rollbackTransaction();
      this.logger.error('Erreur création abonnement', error);
      throw new InternalServerErrorException('Impossible de créer l\'abonnement.');
    } finally {
      await qr.release();
    }
  }

  /** Met à jour un abonnement (statut, annulation, paiement…). */
  async update(id: string, dto: UpdateSubscriptionDto): Promise<Subscription> {
    try {
      const sub = await this.findOne(id);
      Object.assign(sub, dto);
      return await this.repo.save(sub);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur mise à jour abo ${id}`, error);
      throw new InternalServerErrorException('Impossible de mettre à jour l\'abonnement.');
    }
  }
}
