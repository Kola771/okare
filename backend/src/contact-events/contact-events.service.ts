import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ContactEvent } from '@/entities/contact-event.entity';
import { CreateContactEventDto } from './dto/create-contact-event.dto';

/**
 * Service CRUD pour la table "contact_events" (prises de contact).
 *
 * - Chaque contact (WhatsApp, appel) entre un client et un point de vente.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class ContactEventsService {
  private readonly logger = new Logger(ContactEventsService.name);

  constructor(
    @InjectRepository(ContactEvent)
    private readonly repo: Repository<ContactEvent>,
  ) {}

  async findByPos(posId: string): Promise<ContactEvent[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { createdAt: 'DESC' },
        take: 200,
      });
    } catch (error) {
      this.logger.error(`Erreur récupération contacts POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les contacts.');
    }
  }

  async findByUser(userId: string): Promise<ContactEvent[]> {
    try {
      return await this.repo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        relations: ['pointOfSale'],
        take: 200,
      });
    } catch (error) {
      this.logger.error(`Erreur récupération contacts user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les contacts.');
    }
  }

  async findOne(id: string): Promise<ContactEvent> {
    try {
      const event = await this.repo.findOne({
        where: { id },
        relations: ['pointOfSale', 'user'],
      });
      if (!event) throw new NotFoundException('Contact introuvable.');
      return event;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération contact ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce contact.');
    }
  }

  async create(dto: CreateContactEventDto, userId: string): Promise<ContactEvent> {
    try {
      const event = this.repo.create({ ...dto, userId });
      return await this.repo.save(event);
    } catch (error) {
      this.logger.error('Erreur création contact event', error);
      throw new InternalServerErrorException('Impossible de créer ce contact.');
    }
  }
}
