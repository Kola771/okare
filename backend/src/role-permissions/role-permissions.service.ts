import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RolePermission } from '@/entities/role-permission.entity';
import { Role } from '@/entities/user.entity';
import { SetPermissionDto } from './dto/set-permission.dto';

/**
 * Service CRUD pour la table "role_permissions" (droits par rôle).
 *
 * - Clé composite (role, permission). Définit les permissions accordées à chaque rôle.
 * - Compatible PostgreSQL et MySQL via TypeORM.
 */
@Injectable()
export class RolePermissionsService {
  private readonly logger = new Logger(RolePermissionsService.name);

  constructor(
    @InjectRepository(RolePermission)
    private readonly repo: Repository<RolePermission>,
  ) {}

  async findAll(): Promise<RolePermission[]> {
    try {
      return await this.repo.find({ order: { role: 'ASC', permission: 'ASC' } });
    } catch (error) {
      this.logger.error('Erreur récupération permissions', error);
      throw new InternalServerErrorException('Impossible de récupérer les permissions.');
    }
  }

  async findByRole(role: Role): Promise<RolePermission[]> {
    try {
      return await this.repo.find({
        where: { role },
        order: { permission: 'ASC' },
      });
    } catch (error) {
      this.logger.error(`Erreur récup permissions rôle ${role}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les permissions.');
    }
  }

  async set(dto: SetPermissionDto, updatedById: string): Promise<RolePermission> {
    try {
      const existing = await this.repo.findOne({
        where: { role: dto.role, permission: dto.permission },
      });
      if (existing) {
        existing.granted = dto.granted;
        existing.updatedById = updatedById;
        return await this.repo.save(existing);
      }
      const perm = this.repo.create({ ...dto, updatedById });
      return await this.repo.save(perm);
    } catch (error) {
      this.logger.error('Erreur set permission', error);
      throw new InternalServerErrorException('Impossible de définir la permission.');
    }
  }

  async remove(role: Role, permission: string): Promise<{ message: string }> {
    try {
      const perm = await this.repo.findOne({ where: { role, permission } });
      if (!perm) throw new NotFoundException('Permission introuvable.');
      await this.repo.remove(perm);
      return { message: 'Permission supprimée.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Erreur suppression permission', error);
      throw new InternalServerErrorException('Impossible de supprimer la permission.');
    }
  }
}
