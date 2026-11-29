import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import { StatsShareLink } from '@/entities/stats-share-link.entity';
import { CreateStatsShareLinkDto } from './dto/create-stats-share-link.dto';

/**
 * Service CRUD pour la table "stats_share_links" (liens de partage de statistiques).
 *
 * - Chaque lien est identifié par un token aléatoire de 64 caractères (hex).
 * - Un lien peut être révoqué (revokedAt) mais jamais supprimé physiquement.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class StatsShareLinksService {
  private readonly logger = new Logger(StatsShareLinksService.name);

  constructor(
    @InjectRepository(StatsShareLink)
    private readonly repo: Repository<StatsShareLink>,
  ) {}

  /** Retourne les liens actifs (non révoqués) d'un point de vente, les plus récents en premier. */
  async findByPos(posId: string): Promise<StatsShareLink[]> {
    try {
      return await this.repo.find({
        where: { posId, revokedAt: IsNull() },
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup liens stats POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les liens.');
    }
  }

  /** Récupère un lien de partage par son token unique. */
  async findByToken(token: string): Promise<StatsShareLink> {
    try {
      const link = await this.repo.findOne({ where: { token } });
      if (!link) throw new NotFoundException('Lien introuvable.');
      return link;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup lien ${token}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce lien.');
    }
  }

  /** Crée un nouveau lien de partage avec un token aléatoire de 64 hex. */
  async create(
    dto: CreateStatsShareLinkDto,
    createdById: string,
  ): Promise<StatsShareLink> {
    try {
      const token = randomBytes(32).toString('hex');
      const link = this.repo.create({
        token,
        posId: dto.posId,
        createdById,
        expiresAt: new Date(dto.expiresAt),
      });
      return await this.repo.save(link);
    } catch (error) {
      this.logger.error('Erreur création lien stats', error);
      throw new InternalServerErrorException('Impossible de créer ce lien.');
    }
  }

  /** Révoque un lien existant en renseignant revokedAt. */
  async revoke(token: string): Promise<StatsShareLink> {
    try {
      const link = await this.findByToken(token);
      link.revokedAt = new Date();
      return await this.repo.save(link);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur révocation lien ${token}`, error);
      throw new InternalServerErrorException('Impossible de révoquer ce lien.');
    }
  }
}
