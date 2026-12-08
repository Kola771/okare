import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { relative, join } from 'path';
import { Media, MediaOwner, MediaStatus } from '@/entities/media.entity';
import { UpdateMediaDto } from './dto/update-media.dto';
import { StorageService } from './storage.service';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @InjectRepository(Media)
    private readonly repo: Repository<Media>,
    private readonly storage: StorageService,
  ) {}

  async findAll(): Promise<Media[]> {
    try {
      return await this.repo.find({ where: { deletedAt: IsNull() }, order: { createdAt: 'DESC' } });
    } catch (error) {
      this.logger.error('Erreur lors de la récupération des médias', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des médias.');
    }
  }

  async findByOwner(ownerType: MediaOwner, ownerId: string): Promise<Media[]> {
    try {
      return await this.repo.find({
        where: { ownerType, ownerId, deletedAt: IsNull() },
        order: { sortOrder: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération médias ${ownerType}/${ownerId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les médias.');
    }
  }

  async findOne(id: string): Promise<Media> {
    try {
      const media = await this.repo.findOne({ where: { id, deletedAt: IsNull() } });
      if (!media) throw new NotFoundException('Média introuvable.');
      return media;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur récupération média ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce média.');
    }
  }

  async upload(
    file: Express.Multer.File,
    ownerType: MediaOwner,
    ownerId: string,
    uploadedById: string,
  ): Promise<Media> {
    try {
      const key = relative(this.storage.uploadDir, file.path).replace(/\\/g, '/');
      const folder = key.substring(0, key.lastIndexOf('/'));

      const media = this.repo.create({
        ownerType,
        ownerId,
        originalKey: key,
        variants: {
          original: key,
          large: key,
          medium: key,
          thumb: key,
        } as unknown as Record<string, unknown>,
        width: null,
        height: null,
        status: MediaStatus.READY,
        uploadedById,
      });

      return await this.repo.save(media);
    } catch (error) {
      this.logger.error('Erreur lors de l\'upload du média', error);
      throw new InternalServerErrorException('Impossible d\'uploader ce média.');
    }
  }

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
