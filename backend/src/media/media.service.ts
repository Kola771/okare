import 'multer';
import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Media, MediaOwner, MediaStatus } from '@/entities/media.entity';
import { UpdateMediaDto } from './dto/update-media.dto';
import { StorageService } from './storage.service';

/**
 * Service CRUD pour la table "media" (photos et images).
 *
 * - Upload via StorageService (compression Sharp, 3 variantes WebP).
 * - Soft delete : renseigne deletedAt et supprime les fichiers du disque.
 * - Fonctionne sur PostgreSQL et MySQL.
 */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @InjectRepository(Media)
    private readonly repo: Repository<Media>,
    private readonly storage: StorageService,
  ) {}

  /** Retourne tous les médias triés par date de création décroissante. */
  async findAll(): Promise<Media[]> {
    try {
      return await this.repo.find({ order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des médias', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des médias.');
    }
  }

  /** Retourne les médias d'un propriétaire (POS, plat, vendeur…) triés par ordre. */
  async findByOwner(ownerType: MediaOwner, ownerId: string): Promise<Media[]> {
    try {
      return await this.repo.find({
        where: { ownerType, ownerId },
        order: { sortOrder: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération médias ${ownerType}/${ownerId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les médias.');
    }
  }

  /** Retourne un média par son UUID. */
  async findOne(id: string): Promise<Media> {
    try {
      const media = await this.repo.findOne({ where: { id } });
      if (!media) throw new NotFoundException('Média introuvable.');
      return media;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération média ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce média.');
    }
  }

  /** Upload un fichier image : compression WebP, 3 variantes, stockage local. */
  async upload(
    file: Express.Multer.File,
    ownerType: MediaOwner,
    ownerId: string,
    uploadedById: string,
  ): Promise<Media> {
    try {
      const folder = ownerType.toLowerCase();
      const result = await this.storage.processAndStore(file, folder);

      const media = this.repo.create({
        ownerType,
        ownerId,
        originalKey: result.key,
        variants: result.variants as unknown as Record<string, unknown>,
        width: result.width,
        height: result.height,
        status: MediaStatus.READY,
        uploadedById,
      });

      return await this.repo.save(media);
    } catch (error) {
      this.logger.error('Erreur lors de l\'upload du média', error);
      throw new InternalServerErrorException('Impossible d\'uploader ce média.');
    }
  }

  /** Met à jour les métadonnées d'un média (statut, ordre, légende…). */
  async update(id: string, dto: UpdateMediaDto): Promise<Media> {
    try {
      const media = await this.findOne(id);
      Object.assign(media, dto);
      return await this.repo.save(media);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification média ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce média.');
    }
  }

  /** Supprime un média : efface les fichiers du disque et renseigne deletedAt. */
  async remove(id: string): Promise<{ message: string }> {
    try {
      const media = await this.findOne(id);
      await this.storage.delete(media.originalKey);
      media.deletedAt = new Date();
      await this.repo.save(media);
      return { message: 'Média supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression média ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce média.');
    }
  }
}
