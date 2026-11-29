import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from '@/entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';

/**
 * Service CRUD pour la table "payments" (paiements FedaPay).
 *
 * - Un paiement est lié à une commande d'abonnement (subscription_orders).
 * - Statuts : PENDING, APPROVED, DECLINED, CANCELED, EXPIRED, REFUNDED.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly repo: Repository<Payment>,
  ) {}

  /** Retourne tous les paiements, les plus récents en premier. */
  async findAll(): Promise<Payment[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur récupération paiements', error);
      throw new InternalServerErrorException('Impossible de récupérer les paiements.');
    }
  }

  /** Retourne les paiements associés à une commande. */
  async findByOrder(orderId: string): Promise<Payment[]> {
    try {
      return await this.repo.find({
        where: { orderId },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup paiements commande ${orderId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les paiements.');
    }
  }

  /** Récupère un paiement par son UUID. */
  async findOne(id: string): Promise<Payment> {
    try {
      const payment = await this.repo.findOne({ where: { id } });
      if (!payment) throw new NotFoundException('Paiement introuvable.');
      return payment;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup paiement ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer le paiement.');
    }
  }

  /** Crée un nouveau paiement. Enregistre l'initiateur dans initiatedById. */
  async create(
    dto: CreatePaymentDto,
    initiatedById: string,
  ): Promise<Payment> {
    try {
      const payment = this.repo.create({ ...dto, initiatedById });
      return await this.repo.save(payment);
    } catch (error) {
      this.logger.error('Erreur création paiement', error);
      throw new InternalServerErrorException('Impossible de créer le paiement.');
    }
  }

  /** Met à jour un paiement (statut, providerTransactionId, remboursement…). */
  async update(id: string, dto: UpdatePaymentDto): Promise<Payment> {
    try {
      const payment = await this.findOne(id);
      Object.assign(payment, dto);
      return await this.repo.save(payment);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur mise à jour paiement ${id}`, error);
      throw new InternalServerErrorException('Impossible de mettre à jour le paiement.');
    }
  }
}
