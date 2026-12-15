import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DailySpecial } from '@/entities/daily-special.entity';
import { Dish } from '@/entities/dish.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { User } from '@/entities/user.entity';
import { CreateDailySpecialDto } from './dto/create-daily-special.dto';
import { UpdateDailySpecialDto } from './dto/update-daily-special.dto';

/** Nombre de plats du jour par point et par jour (OKARE_SPEC.md 12.3). */
const MAX_SPECIALS = 3;

@Injectable()
export class DailySpecialsService {
  private readonly logger = new Logger(DailySpecialsService.name);

  constructor(
    @InjectRepository(DailySpecial)
    private readonly repo: Repository<DailySpecial>,
    @InjectRepository(Dish)
    private readonly dishRepo: Repository<Dish>,
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async findByPos(posId: string): Promise<DailySpecial[]> {
    try {
      return await this.repo.find({
        where: { posId },
        order: { businessDate: 'DESC' },
        relations: ['dish'],
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des plats du jour du POS ${posId}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les plats du jour.');
    }
  }

  async findByDate(posId: string, businessDate: string): Promise<DailySpecial[]> {
    try {
      return await this.repo.find({
        where: { posId, businessDate },
        relations: ['dish'],
      });
    } catch (error) {
      this.logger.error(`Erreur lors de la récupération des plats du jour pour ${businessDate}`, error);
      throw new InternalServerErrorException('Impossible de récupérer les plats du jour.');
    }
  }

  async findOne(id: string): Promise<DailySpecial> {
    try {
      const special = await this.repo.findOne({
        where: { id },
        relations: ['dish', 'pointOfSale'],
      });
      if (!special) throw new NotFoundException('Plat du jour introuvable.');
      return special;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la récupération du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de récupérer ce plat du jour.');
    }
  }

  async create(dto: CreateDailySpecialDto, caller: User): Promise<DailySpecial> {
    try {
      // Le plat doit être au menu de ce point : sinon on afficherait le plat d'un autre vendeur.
      if (!(await this.dishRepo.exists({ where: { id: dto.dishId, posId: dto.posId } }))) {
        throw new NotFoundException("Ce plat n'est pas au menu de ce point de vente.");
      }
      const existing = await this.repo.findOne({
        where: { posId: dto.posId, dishId: dto.dishId, businessDate: dto.businessDate },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('Ce plat est déjà programmé pour cette date.');
      }
      // Les plats du jour dont le plat a été supprimé ne comptent pas.
      const current = await this.findByDate(dto.posId, dto.businessDate);
      if (current.filter((s) => s.dish).length >= MAX_SPECIALS) {
        throw new ConflictException(`${MAX_SPECIALS} plats du jour au plus. Retires-en un d'abord.`);
      }

      const special = this.repo.create({ ...dto, createdById: caller.id });
      const saved = await this.repo.save(special);
      await this.audit(caller, 'daily-special.create', saved.id, null, { posId: dto.posId, dishId: dto.dishId, businessDate: dto.businessDate });
      return saved;
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) throw error;
      this.logger.error('Erreur lors de la création du plat du jour', error);
      throw new InternalServerErrorException('Impossible de créer ce plat du jour.');
    }
  }

  async update(id: string, dto: UpdateDailySpecialDto, caller: User): Promise<DailySpecial> {
    try {
      const special = await this.findOne(id);
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(dto)) {
        if (v !== undefined && (special as any)[k] !== v) { before[k] = (special as any)[k]; after[k] = v; }
      }
      Object.assign(special, dto);
      const saved = await this.repo.save(special);
      if (Object.keys(after).length) await this.audit(caller, 'daily-special.update', id, before, after);
      return saved;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la modification du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier ce plat du jour.');
    }
  }

  async remove(id: string, caller: User): Promise<{ message: string }> {
    try {
      const special = await this.findOne(id);
      await this.repo.remove(special);
      await this.audit(caller, 'daily-special.delete', id, null, { posId: special.posId, dishId: special.dishId, businessDate: special.businessDate });
      return { message: 'Plat du jour supprimé avec succès.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur lors de la suppression du plat du jour ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer ce plat du jour.');
    }
  }

  private async audit(actor: User, action: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType: 'DailySpecial', entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}
