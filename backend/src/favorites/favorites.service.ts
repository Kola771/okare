import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Favorite } from '@/entities/favorite.entity';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateFavoriteDto } from './dto/update-favorite.dto';

/**
 * Service CRUD pour la table "favorites" (favoris clients).
 *
 * - Clé composite (userId, posId). Un client peut mettre un point de vente en favori.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class FavoritesService {
  private readonly logger = new Logger(FavoritesService.name);

  constructor(
    @InjectRepository(Favorite)
    private readonly repo: Repository<Favorite>,
  ) {}

  async findByUser(userId: string): Promise<Favorite[]> {
    try {
      return await this.repo.find({
        where: { userId },
        relations: ['pointOfSale'],
        order: { createdAt: 'DESC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récupération favoris user ${userId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les favoris.');
    }
  }

  async create(dto: CreateFavoriteDto, userId: string): Promise<Favorite> {
    try {
      const existing = await this.repo.findOne({
        where: { userId, posId: dto.posId },
      });
      if (existing) {
        throw new ConflictException('Ce point de vente est déjà en favori.');
      }

      const fav = this.repo.create({
        userId,
        posId: dto.posId,
        notifyDaily: dto.notifyDaily ?? true,
      });
      return await this.repo.save(fav);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur création favori', error);
      throw new InternalServerErrorException('Impossible d\'ajouter ce favori.');
    }
  }

  async update(userId: string, posId: string, dto: UpdateFavoriteDto): Promise<Favorite> {
    try {
      const fav = await this.repo.findOne({ where: { userId, posId } });
      if (!fav) throw new NotFoundException('Favori introuvable.');
      Object.assign(fav, dto);
      return await this.repo.save(fav);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur modification favori ${userId}/${posId}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce favori.');
    }
  }

  async remove(userId: string, posId: string): Promise<{ message: string }> {
    try {
      const fav = await this.repo.findOne({ where: { userId, posId } });
      if (!fav) throw new NotFoundException('Favori introuvable.');
      await this.repo.remove(fav);
      return { message: 'Favori supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur suppression favori ${userId}/${posId}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce favori.');
    }
  }
}
