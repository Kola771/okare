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
import { PointOfSale } from '@/entities/point-of-sale.entity';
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
    @InjectRepository(PointOfSale)
    private readonly posRepo: Repository<PointOfSale>,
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

  /** Photos d'un propriétaire ; `isCover` désigne la photo de l'entrée d'un point. */
  async findByOwner(ownerType: MediaOwner, ownerId: string): Promise<(Media & { isCover: boolean })[]> {
    try {
      const [rows, pos] = await Promise.all([
        this.repo.find({ where: { ownerType, ownerId, deletedAt: IsNull() }, order: { sortOrder: 'ASC', createdAt: 'ASC' } }),
        ownerType === MediaOwner.POS ? this.posRepo.findOne({ where: { id: ownerId }, select: { id: true, coverMediaId: true } }) : null,
      ]);
      return rows.map((m) => Object.assign(m, { isCover: m.id === pos?.coverMediaId }));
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
    cover = false,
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
      if (cover && ownerType === MediaOwner.POS) await this.replaceCover(ownerId, saved.id, caller);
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
      await this.posRepo.update({ coverMediaId: id }, { coverMediaId: null });
      await this.audit(caller, 'media.delete', id, null, { ownerType: media.ownerType, ownerId: media.ownerId });
      return { message: 'Média supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression média ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce média.');
    }
  }

  /** La nouvelle photo de l'entrée est enregistrée avant de retirer l'ancienne : un échec ne laisse jamais le point sans photo. */
  private async replaceCover(posId: string, mediaId: string, caller: User): Promise<void> {
    const pos = await this.posRepo.findOne({ where: { id: posId }, select: { id: true, coverMediaId: true } });
    await this.posRepo.update(posId, { coverMediaId: mediaId });
    if (pos?.coverMediaId) {
      await this.remove(pos.coverMediaId, caller).catch((e) => this.logger.warn(`Ancienne couverture non retirée (${posId})`, e));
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
