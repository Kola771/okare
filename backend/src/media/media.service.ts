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
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { UpdateMediaDto } from './dto/update-media.dto';
import { StorageService } from './storage.service';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    @InjectRepository(Media)
    private readonly repo: Repository<Media>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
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
    caller: User,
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
        uploadedById: caller.id,
      });

      const saved = await this.repo.save(media);
      await this.audit(caller, 'media.upload', saved.id, null, { ownerType, ownerId, key });
      return saved;
    } catch (error) {
      this.logger.error('Erreur lors de l\'upload du média', error);
      throw new InternalServerErrorException('Impossible d\'uploader ce média.');
    }
  }

  async update(id: string, dto: UpdateMediaDto, caller: User): Promise<Media> {
    try {
      const media = await this.findOne(id);
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto)) {
        if (v !== undefined && (media as any)[k] !== v) { before[k] = (media as any)[k]; after[k] = v; }
      }
      Object.assign(media, dto);
      const saved = await this.repo.save(media);
      if (Object.keys(after).length) await this.audit(caller, 'media.update', id, before, after);
      return saved;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification média ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce média.');
    }
  }

  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const media = await this.findOne(id);
      await this.storage.delete(media.originalKey);
      media.deletedAt = new Date();
      await this.repo.save(media);
      await this.audit(caller, 'media.delete', id, null, { ownerType: media.ownerType, ownerId: media.ownerId });
      return { message: 'Média supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression média ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce média.');
    }
  }

  private async audit(actor: User, action: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType: 'Media', entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}
