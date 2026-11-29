import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubscriptionOrder } from '@/entities/subscription-order.entity';
import { CreateSubscriptionOrderDto } from './dto/create-subscription-order.dto';
import { UpdateSubscriptionOrderDto } from './dto/update-subscription-order.dto';

/**
 * Service CRUD pour la table "subscription_orders" (commandes d'abonnement).
 *
 * - Une commande regroupe un ou plusieurs abonnements et porte le montant total.
 * - Statuts possibles : PENDING_PAYMENT, PAID, EXPIRED, CANCELLED, REFUNDED.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class SubscriptionOrdersService {
  private readonly logger = new Logger(SubscriptionOrdersService.name);

  constructor(
    @InjectRepository(SubscriptionOrder)
    private readonly repo: Repository<SubscriptionOrder>,
  ) {}

  /** Retourne toutes les commandes, les plus récentes en premier. */
  async findAll(): Promise<SubscriptionOrder[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur récupération commandes', error);
      throw new InternalServerErrorException('Impossible de récupérer les commandes.');
    }
  }

  /** Retourne les commandes d'un vendeur donné. */
  async findByVendor(vendorId: string): Promise<SubscriptionOrder[]> {
    try {
      return await this.repo.find({
        where: { vendorId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup commandes vendeur ${vendorId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les commandes.');
    }
  }

  /** Récupère une commande par son UUID. */
  async findOne(id: string): Promise<SubscriptionOrder> {
    try {
      const order = await this.repo.findOne({ where: { id } });
      if (!order) throw new NotFoundException('Commande introuvable.');
      return order;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup commande ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer la commande.');
    }
  }

  /** Crée une nouvelle commande d'abonnement. Enregistre le créateur dans createdById. */
  async create(
    dto: CreateSubscriptionOrderDto,
    createdById: string,
  ): Promise<SubscriptionOrder> {
    try {
      const order = this.repo.create({ ...dto, createdById });
      return await this.repo.save(order);
    } catch (error) {
      this.logger.error('Erreur création commande', error);
      throw new InternalServerErrorException('Impossible de créer la commande.');
    }
  }

  /** Met à jour une commande existante (statut, paidAt, etc.). */
  async update(
    id: string,
    dto: UpdateSubscriptionOrderDto,
  ): Promise<SubscriptionOrder> {
    try {
      const order = await this.findOne(id);
      Object.assign(order, dto);
      return await this.repo.save(order);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur mise à jour commande ${id}`, error);
      throw new InternalServerErrorException('Impossible de mettre à jour la commande.');
    }
  }
}
