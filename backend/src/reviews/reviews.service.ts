import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from '@/entities/review.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

/**
 * Service CRUD pour la table "reviews" (avis clients sur un point de vente).
 *
 * - Un seul avis par contact (unicité sur contactId).
 * - Le vendeur peut répondre (vendorReply) ; un admin peut masquer un avis (status + hiddenReason).
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    @InjectRepository(Review)
    private readonly repo: Repository<Review>,
  ) {}

  /** Retourne tous les avis d'un point de vente, les plus récents en premier. */
  async findByPos(posId: string): Promise<Review[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { createdAt: 'DESC' },
        relations: ['user'],
      });
    } catch (error) {
      this.logger.error(`Erreur récupération avis POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les avis.');
    }
  }

  /** Récupère un avis par son UUID avec ses relations. */
  async findOne(id: string): Promise<Review> {
    try {
      const review = await this.repo.findOne({
        where: { id },
        relations: ['pointOfSale', 'user'],
      });
      if (!review) throw new NotFoundException('Avis introuvable.');
      return review;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération avis ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cet avis.');
    }
  }

  /** Crée un avis. Refuse si un avis existe déjà pour le même contactId. */
  async create(dto: CreateReviewDto, userId: string): Promise<Review> {
    try {
      const existing = await this.repo.findOne({
        where: { contactId: dto.contactId },
        select: { id: true },
      });
      if (existing) throw new ConflictException('Un avis existe déjà pour ce contact.');

      const review = this.repo.create({ ...dto, userId });
      return await this.repo.save(review);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur création avis', error);
      throw new InternalServerErrorException('Impossible de créer cet avis.');
    }
  }

  /** Met à jour un avis : réponse du vendeur, changement de statut (masqué/visible). */
  async update(id: string, dto: UpdateReviewDto, userId: string): Promise<Review> {
    try {
      const review = await this.findOne(id);

      if (dto.vendorReply !== undefined) {
        review.vendorReply = dto.vendorReply;
        review.vendorRepliedAt = new Date();
        review.vendorRepliedById = userId;
      }
      if (dto.status !== undefined) {
        review.status = dto.status;
        if (dto.hiddenReason) review.hiddenReason = dto.hiddenReason;
        if (dto.status !== review.status) review.hiddenById = userId;
      }

      return await this.repo.save(review);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification avis ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier cet avis.');
    }
  }
}
