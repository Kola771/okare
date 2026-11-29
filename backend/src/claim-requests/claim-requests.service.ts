import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClaimRequest } from '@/entities/claim-request.entity';
import { CreateClaimRequestDto } from './dto/create-claim-request.dto';
import { ReviewClaimDto } from './dto/review-claim.dto';

/** Durée de validité d'un code de rattachement en heures. */
const CLAIM_EXPIRY_HOURS = 72;

/**
 * Service CRUD pour la table "claim_requests" (demandes de rattachement vendeur).
 *
 * - Un vendeur ou un admin envoie un code de rattachement (6 chiffres, valable 72 h).
 * - Le vendeur saisit le code ou fait une demande ; l'admin accepte/refuse.
 * - Workflow : PENDING → APPROVED / REJECTED.
 */
@Injectable()
export class ClaimRequestsService {
  private readonly logger = new Logger(ClaimRequestsService.name);

  constructor(
    @InjectRepository(ClaimRequest)
    private readonly repo: Repository<ClaimRequest>,
  ) {}

  /** Retourne toutes les demandes de rattachement, les plus récentes en premier. */
  async findAll(): Promise<ClaimRequest[]> {
    try {
      return await this.repo.find({
        order: { createdAt: 'DESC' },
        relations: ['vendor'],
      });
    } catch (error) {
      this.logger.error('Erreur récupération demandes', error);
      throw new InternalServerErrorException('Impossible de récupérer les demandes.');
    }
  }

  /** Retourne uniquement les demandes en attente de traitement. */
  async findPending(): Promise<ClaimRequest[]> {
    try {
      return await this.repo.find({
        where: { status: 'PENDING' as any },
        order: { createdAt: 'DESC' },
        relations: ['vendor'],
      });
    } catch (error) {
      this.logger.error('Erreur récupération demandes en attente', error);
      throw new InternalServerErrorException('Impossible de récupérer les demandes.');
    }
  }

  /** Récupère une demande par son UUID. */
  async findOne(id: string): Promise<ClaimRequest> {
    try {
      const claim = await this.repo.findOne({ where: { id }, relations: ['vendor'] });
      if (!claim) throw new NotFoundException('Demande introuvable.');
      return claim;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération demande ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer cette demande.');
    }
  }

  /** Crée une demande avec une date d'expiration automatique (72 h). */
  async create(dto: CreateClaimRequestDto, userId: string): Promise<ClaimRequest> {
    try {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + CLAIM_EXPIRY_HOURS);

      const claim = this.repo.create({ ...dto, userId, expiresAt });
      return await this.repo.save(claim);
    } catch (error) {
      this.logger.error('Erreur création demande', error);
      throw new InternalServerErrorException('Impossible de créer cette demande.');
    }
  }

  /** Accepte ou refuse une demande de rattachement (APPROVED / REJECTED). */
  async review(id: string, dto: ReviewClaimDto, reviewerId: string): Promise<ClaimRequest> {
    try {
      const claim = await this.findOne(id);
      claim.status = dto.status;
      claim.reviewedById = reviewerId;
      return await this.repo.save(claim);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur traitement demande ${id}`, error);
      throw new InternalServerErrorException('Impossible de traiter cette demande.');
    }
  }
}
