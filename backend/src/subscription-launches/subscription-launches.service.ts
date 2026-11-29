import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SubscriptionLaunch } from '@/entities/subscription-launch.entity';
import { CreateSubscriptionLaunchDto } from './dto/create-subscription-launch.dto';
import { DeactivateLaunchDto } from './dto/deactivate-launch.dto';

/**
 * Service CRUD pour la table "subscription_launches" (campagnes de lancement d'abonnements).
 *
 * - Une campagne notifie les vendeurs éligibles qu'ils doivent souscrire.
 * - Peut être désactivée (deactivatedAt) avec motif.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class SubscriptionLaunchesService {
  private readonly logger = new Logger(SubscriptionLaunchesService.name);

  constructor(
    @InjectRepository(SubscriptionLaunch)
    private readonly repo: Repository<SubscriptionLaunch>,
  ) {}

  /** Retourne toutes les campagnes, les plus récentes en premier. */
  async findAll(): Promise<SubscriptionLaunch[]> {
    try {
      return await this.repo.find({ order: { activatedAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur récupération lancements', error);
      throw new InternalServerErrorException('Impossible de récupérer les lancements.');
    }
  }

  /** Récupère une campagne par son UUID. */
  async findOne(id: string): Promise<SubscriptionLaunch> {
    try {
      const launch = await this.repo.findOne({ where: { id } });
      if (!launch) throw new NotFoundException('Lancement introuvable.');
      return launch;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup lancement ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer le lancement.');
    }
  }

  /** Crée une nouvelle campagne de lancement. Enregistre l'activateur. */
  async create(
    dto: CreateSubscriptionLaunchDto,
    activatedById: string,
  ): Promise<SubscriptionLaunch> {
    try {
      const launch = this.repo.create({ ...dto, activatedById });
      return await this.repo.save(launch);
    } catch (error) {
      this.logger.error('Erreur création lancement', error);
      throw new InternalServerErrorException('Impossible de créer le lancement.');
    }
  }

  /** Désactive une campagne (renseigne deactivatedAt, motif et auteur). */
  async deactivate(
    id: string,
    dto: DeactivateLaunchDto,
    deactivatedById: string,
  ): Promise<SubscriptionLaunch> {
    try {
      const launch = await this.findOne(id);
      launch.deactivatedAt = new Date();
      launch.deactivatedById = deactivatedById;
      launch.deactivationReason = dto.deactivationReason ?? null;
      return await this.repo.save(launch);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur désactivation lancement ${id}`, error);
      throw new InternalServerErrorException('Impossible de désactiver le lancement.');
    }
  }
}
