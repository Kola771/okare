import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ContactFollowUp } from '@/entities/contact-follow-up.entity';
import { ContactOrderItem } from '@/entities/contact-order-item.entity';
import { CreateContactFollowUpDto } from './dto/create-contact-follow-up.dto';
import { AnswerFollowUpDto } from './dto/answer-follow-up.dto';
import { CreateOrderItemDto } from './dto/create-order-item.dto';

/**
 * Service CRUD pour les tables "contact_follow_ups" et "contact_order_items".
 *
 * - Gère les relances envoyées aux clients après un contact (suivi de commande).
 * - Gère aussi les articles commandés rattachés à un contact.
 * - Une seule relance par contact (unicité sur contactId).
 */
@Injectable()
export class ContactFollowUpsService {
  private readonly logger = new Logger(ContactFollowUpsService.name);

  constructor(
    @InjectRepository(ContactFollowUp)
    private readonly fuRepo: Repository<ContactFollowUp>,
    @InjectRepository(ContactOrderItem)
    private readonly oiRepo: Repository<ContactOrderItem>,
  ) {}

  /** Retourne toutes les relances d'un utilisateur, triées par date décroissante. */
  async findByUser(userId: string): Promise<ContactFollowUp[]> {
    try {
      return await this.fuRepo.find({
        where: { userId },
        relations: ['contact'],
        order: { askedAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération follow-ups user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les relances.');
    }
  }

  /** Retourne une relance par son contactId. */
  async findOne(contactId: string): Promise<ContactFollowUp> {
    try {
      const fu = await this.fuRepo.findOne({ where: { contactId }, relations: ['contact'] });
      if (!fu) throw new NotFoundException('Relance introuvable.');
      return fu;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération follow-up ${contactId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cette relance.');
    }
  }

  /** Crée une relance pour un contact. Refuse si une relance existe déjà (ConflictException). */
  async create(dto: CreateContactFollowUpDto, userId: string): Promise<ContactFollowUp> {
    try {
      const existing = await this.fuRepo.findOne({ where: { contactId: dto.contactId } });
      if (existing) throw new ConflictException('Une relance existe déjà pour ce contact.');

      const fu = this.fuRepo.create({ ...dto, userId });
      return await this.fuRepo.save(fu);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur création follow-up', error);
      throw new InternalServerErrorException('Impossible de créer cette relance.');
    }
  }

  /** Enregistre la réponse du client à une relance (answer + answeredAt). */
  async answer(contactId: string, dto: AnswerFollowUpDto): Promise<ContactFollowUp> {
    try {
      const fu = await this.findOne(contactId);
      fu.answer = dto.answer;
      fu.answeredAt = new Date();
      return await this.fuRepo.save(fu);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur réponse follow-up ${contactId}`, error);
      throw new InternalServerErrorException('Impossible de répondre.');
    }
  }

  /** Retourne les articles commandés rattachés à un contact. */
  async findOrderItems(contactId: string): Promise<ContactOrderItem[]> {
    try {
      return await this.oiRepo.find({ where: { contactId }, order: { createdAt: 'ASC' } });
    } catch (error) {
      this.logger.error(`Erreur récupération order items ${contactId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les articles.');
    }
  }

  /** Crée un article commandé pour un contact. */
  async createOrderItem(dto: CreateOrderItemDto): Promise<ContactOrderItem> {
    try {
      const item = this.oiRepo.create(dto);
      return await this.oiRepo.save(item);
    } catch (error) {
      this.logger.error('Erreur création order item', error);
      throw new InternalServerErrorException('Impossible de créer cet article.');
    }
  }
}
