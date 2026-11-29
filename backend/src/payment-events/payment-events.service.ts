import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentEvent } from '@/entities/payment-event.entity';
import { CreatePaymentEventDto } from './dto/create-payment-event.dto';

/**
 * Service CRUD pour la table "payment_events" (webhooks / événements FedaPay).
 *
 * - Chaque événement correspond à un callback reçu du prestataire de paiement.
 * - Stocke le payload brut et la validité de la signature.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class PaymentEventsService {
  private readonly logger = new Logger(PaymentEventsService.name);

  constructor(
    @InjectRepository(PaymentEvent)
    private readonly repo: Repository<PaymentEvent>,
  ) {}

  /** Retourne les 200 événements les plus récents. */
  async findAll(): Promise<PaymentEvent[]> {
    try {
      return await this.repo.find({ order: { receivedAt: 'DESC' }, take: 200 });
    } catch (error) {
      this.logger.error('Erreur récupération événements paiement', error);
      throw new InternalServerErrorException('Impossible de récupérer les événements.');
    }
  }

  /** Retourne les événements liés à un paiement donné. */
  async findByPayment(paymentId: string): Promise<PaymentEvent[]> {
    try {
      return await this.repo.find({
        where: { paymentId },
        order: { receivedAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup événements paiement ${paymentId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les événements.');
    }
  }

  /** Récupère un événement par son UUID. */
  async findOne(id: string): Promise<PaymentEvent> {
    try {
      const event = await this.repo.findOne({ where: { id } });
      if (!event) throw new NotFoundException('Événement introuvable.');
      return event;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup événement ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer l\'événement.');
    }
  }

  /** Enregistre un nouvel événement reçu du prestataire. */
  async create(dto: CreatePaymentEventDto): Promise<PaymentEvent> {
    try {
      const event = this.repo.create(dto);
      return await this.repo.save(event);
    } catch (error) {
      this.logger.error('Erreur création événement paiement', error);
      throw new InternalServerErrorException('Impossible de créer l\'événement.');
    }
  }

  /** Marque un événement comme traité (processedAt) ; stocke l'erreur éventuelle. */
  async markProcessed(id: string, err?: string): Promise<PaymentEvent> {
    try {
      const event = await this.findOne(id);
      event.processedAt = new Date();
      if (err) event.error = err;
      return await this.repo.save(event);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur traitement événement ${id}`, error);
      throw new InternalServerErrorException('Impossible de traiter l\'événement.');
    }
  }
}
