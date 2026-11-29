import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WaitlistEntry } from '@/entities/waitlist-entry.entity';
import { CreateWaitlistEntryDto } from './dto/create-waitlist-entry.dto';
import { UpdateWaitlistEntryDto } from './dto/update-waitlist-entry.dto';

/**
 * Service CRUD pour la table "waitlist_entries" (liste d'attente publicitaire).
 *
 * - Un vendeur peut s'inscrire en attente d'un créneau libre dans une zone.
 * - Statuts : WAITING, OFFERED, CONVERTED, EXPIRED, LEFT.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class WaitlistService {
  private readonly logger = new Logger(WaitlistService.name);

  constructor(
    @InjectRepository(WaitlistEntry)
    private readonly repo: Repository<WaitlistEntry>,
  ) {}

  /** Retourne toutes les entrées de la liste d'attente, les plus récentes en premier. */
  async findAll(): Promise<WaitlistEntry[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur récupération liste d\'attente', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste.');
    }
  }

  /** Retourne les entrées d'une zone donnée, dans l'ordre d'inscription. */
  async findByZone(zoneId: string): Promise<WaitlistEntry[]> {
    try {
      return await this.repo.find({
        where: { zoneId },
        order: { createdAt: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup waitlist zone ${zoneId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer la liste.');
    }
  }

  /** Récupère une entrée par son UUID. */
  async findOne(id: string): Promise<WaitlistEntry> {
    try {
      const entry = await this.repo.findOne({ where: { id } });
      if (!entry) throw new NotFoundException('Entrée introuvable.');
      return entry;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récup waitlist ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer l\'entrée.');
    }
  }

  /** Inscrit un point de vente en liste d'attente pour une zone. */
  async create(dto: CreateWaitlistEntryDto): Promise<WaitlistEntry> {
    try {
      const entry = this.repo.create(dto);
      return await this.repo.save(entry);
    } catch (error) {
      this.logger.error('Erreur création waitlist', error);
      throw new InternalServerErrorException('Impossible de créer l\'entrée.');
    }
  }

  /** Met à jour une entrée (statut, offre, expiration…). */
  async update(id: string, dto: UpdateWaitlistEntryDto): Promise<WaitlistEntry> {
    try {
      const entry = await this.findOne(id);
      Object.assign(entry, dto);
      return await this.repo.save(entry);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur mise à jour waitlist ${id}`, error);
      throw new InternalServerErrorException('Impossible de mettre à jour l\'entrée.');
    }
  }

  /** Supprime physiquement une entrée de la liste d'attente. */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const entry = await this.findOne(id);
      await this.repo.remove(entry);
      return { message: 'Entrée supprimée.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression waitlist ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer l\'entrée.');
    }
  }
}
