import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import * as argon2 from 'argon2';
import { User, Role } from '@/entities/user.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { AgentZone } from '@/entities/agent-zone.entity';
import { Vendor } from '@/entities/vendor.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { Zone } from '@/entities/zone.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const TEAM_ROLES = new Set<string>([Role.ADMIN, Role.SUPER_ADMIN, Role.FIELD_AGENT]);

export interface UserRow {
  id: string;
  name: string;
  phone: string;
  email: string;
  contact: string;
  role: Role;
  login: string;
  totp: string;
  scope: string;
  lastSeen: string | null;
  blocked: boolean;
  blockedAt: string | null;
  blockedReason: string | null;
  deleted: boolean;
  deletedAt: string | null;
}

@Injectable()
export class UsersAdminService {
  private readonly logger = new Logger(UsersAdminService.name);

  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(AuditLog) private readonly auditRepo: Repository<AuditLog>,
    @InjectRepository(AgentZone) private readonly agentZoneRepo: Repository<AgentZone>,
    @InjectRepository(Vendor) private readonly vendorRepo: Repository<Vendor>,
    @InjectRepository(PointOfSale) private readonly posRepo: Repository<PointOfSale>,
    @InjectRepository(Zone) private readonly zoneRepo: Repository<Zone>,
  ) {}

  async findAll(caller: User, q?: string): Promise<UserRow[]> {
    try {
      const isSuperAdmin = caller.role === Role.SUPER_ADMIN;
      const qb = this.userRepo.createQueryBuilder('u')
        .withDeleted()
        .orderBy('u.createdAt', 'DESC');
      if (q?.trim()) {
        const like = `%${q.trim().toLowerCase()}%`;
        qb.where('(LOWER(u.fullName) LIKE :q OR u.phone LIKE :q OR LOWER(u.email) LIKE :q)', { q: like });
      }
      const users = await qb.getMany();

      const rows: UserRow[] = [];
      for (const u of users) {
        const team = TEAM_ROLES.has(u.role);
        const showPhone = team || u.role === Role.VENDOR || isSuperAdmin;
        const phone = showPhone ? (u.phone ?? '') : maskPhone(u.phone);
        const scope = u.deletedAt ? '—' : await this.computeScope(u);
        rows.push({
          id: u.id,
          name: u.fullName ?? 'Client',
          role: u.role,
          blocked: u.isBlocked,
          blockedAt: u.blockedAt?.toISOString() ?? null,
          blockedReason: u.blockedReason ?? null,
          deleted: !!u.deletedAt,
          deletedAt: u.deletedAt?.toISOString() ?? null,
          lastSeen: u.lastSeenAt?.toISOString() ?? u.updatedAt?.toISOString() ?? null,
          phone,
          email: u.email ?? '',
          contact: u.email ?? phone,
          login: u.googleSub ? 'Google' : 'Téléphone',
          totp: team ? (u.totpEnabledAt ? 'Activée' : 'À activer') : '—',
          scope,
        });
      }
      return rows;
    } catch (error) {
      this.logger.error('Erreur listUsers', error);
      throw new InternalServerErrorException('Impossible de récupérer la liste des utilisateurs.');
    }
  }

  async create(dto: CreateUserDto, caller: User): Promise<{ id: string }> {
    try {
      if (dto.phone) {
        const dup = await this.userRepo.findOne({ where: { phone: dto.phone, deletedAt: IsNull() }, select: { id: true } });
        if (dup) throw new ConflictException('Ce numéro de téléphone est déjà utilisé.');
      }
      if (dto.email) {
        const dup = await this.userRepo.findOne({ where: { email: dto.email, deletedAt: IsNull() }, select: { id: true } });
        if (dup) throw new ConflictException('Cet e-mail est déjà utilisé.');
      }
      const passwordHash = dto.password ? await argon2.hash(dto.password, { type: argon2.argon2id }) : null;
      const user = this.userRepo.create({ fullName: dto.fullName, phone: dto.phone ?? null, email: dto.email ?? null, role: dto.role, passwordHash });
      const saved = await this.userRepo.save(user);
      if (dto.role === Role.VENDOR) await this.ensureVendor(saved, caller.id);
      await this.audit(caller, 'user.create', 'User', saved.id, null, { fullName: dto.fullName, role: dto.role });
      return { id: saved.id };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error('Erreur createUser', error);
      throw new InternalServerErrorException('Impossible de créer cet utilisateur.');
    }
  }

  async update(id: string, dto: UpdateUserDto, caller: User): Promise<{ ok: true }> {
    try {
      const user = await this.findUser(id);
      if (dto.phone && dto.phone !== user.phone) {
        const dup = await this.userRepo.findOne({ where: { phone: dto.phone, deletedAt: IsNull(), id: Not(id) }, select: { id: true } });
        if (dup) throw new ConflictException('Ce numéro de téléphone est déjà utilisé.');
      }
      if (dto.email && dto.email !== user.email) {
        const dup = await this.userRepo.findOne({ where: { email: dto.email, deletedAt: IsNull(), id: Not(id) }, select: { id: true } });
        if (dup) throw new ConflictException('Cet e-mail est déjà utilisé.');
      }
      const before = { fullName: user.fullName, phone: user.phone, email: user.email, role: user.role };
      if (dto.fullName !== undefined) user.fullName = dto.fullName;
      if (dto.phone !== undefined) user.phone = dto.phone || null;
      if (dto.email !== undefined) user.email = dto.email || null;
      if (dto.role !== undefined) user.role = dto.role;
      await this.userRepo.save(user);
      if (dto.role === Role.VENDOR) await this.ensureVendor(user, caller.id);
      await this.audit(caller, 'user.update', 'User', id, before, { fullName: user.fullName, phone: user.phone, email: user.email, role: user.role });
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur updateUser ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier cet utilisateur.');
    }
  }

  async remove(id: string, caller: User): Promise<{ ok: true }> {
    try {
      if (id === caller.id) throw new ForbiddenException('Tu ne peux pas supprimer ton propre compte.');
      const user = await this.findUser(id);
      if (user.role === Role.SUPER_ADMIN && caller.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Seul un super-admin peut supprimer un autre super-admin.');
      }
      await this.userRepo.softRemove(user);
      await this.audit(caller, 'user.delete', 'User', id, null, null);
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ForbiddenException) throw error;
      this.logger.error(`Erreur deleteUser ${id}`, error);
      throw new InternalServerErrorException('Impossible de supprimer cet utilisateur.');
    }
  }

  async restore(id: string, caller: User): Promise<{ ok: true }> {
    try {
      const user = await this.userRepo.findOne({ where: { id }, withDeleted: true });
      if (!user) throw new NotFoundException('Utilisateur introuvable.');
      if (!user.deletedAt) throw new ConflictException('Cet utilisateur n\'est pas supprimé.');
      await this.userRepo.recover(user);
      await this.audit(caller, 'user.restore', 'User', id, null, null);
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(`Erreur restoreUser ${id}`, error);
      throw new InternalServerErrorException('Impossible de restaurer cet utilisateur.');
    }
  }

  async setBlocked(id: string, blocked: boolean, reason: string | undefined, caller: User): Promise<{ ok: true }> {
    try {
      if (id === caller.id) throw new ForbiddenException('Tu ne peux pas te bloquer toi-même.');
      const user = await this.findUser(id);
      user.isBlocked = blocked;
      user.blockedReason = blocked ? (reason ?? null) : null;
      user.blockedAt = blocked ? new Date() : null;
      await this.userRepo.save(user);
      await this.audit(caller, blocked ? 'user.block' : 'user.unblock', 'User', id, null, { reason });
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ForbiddenException) throw error;
      this.logger.error(`Erreur setBlocked ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier le blocage.');
    }
  }

  async setRole(id: string, role: Role, caller: User): Promise<{ ok: true }> {
    try {
      const user = await this.findUser(id);
      const before = user.role;
      user.role = role;
      await this.userRepo.save(user);
      if (role === Role.VENDOR) await this.ensureVendor(user, caller.id);
      await this.audit(caller, 'role.assign', 'User', id, { role: before }, { role });
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Erreur setRole ${id}`, error);
      throw new InternalServerErrorException('Impossible de modifier le rôle.');
    }
  }

  private async ensureVendor(user: User, createdById: string): Promise<void> {
    const byUser = await this.vendorRepo.findOne({ where: { userId: user.id } });
    if (byUser) return;

    if (user.phone) {
      const byPhone = await this.vendorRepo.findOne({ where: { contactPhone: user.phone, userId: IsNull() } });
      if (byPhone) {
        byPhone.userId = user.id;
        if (user.fullName) byPhone.displayName = user.fullName;
        if (user.email && !byPhone.email) byPhone.email = user.email;
        await this.vendorRepo.save(byPhone);
        return;
      }
    }

    await this.vendorRepo.save(this.vendorRepo.create({
      displayName: user.fullName ?? 'Vendeur',
      contactPhone: user.phone ?? '',
      email: user.email ?? null,
      userId: user.id,
      createdById,
    }));
  }

  private async findUser(id: string): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    return user;
  }

  private async computeScope(u: User): Promise<string> {
    if (u.role === Role.ADMIN || u.role === Role.SUPER_ADMIN) return 'Toutes';
    if (u.role === Role.FIELD_AGENT) {
      const azs = await this.agentZoneRepo.find({ where: { userId: u.id } });
      if (!azs.length) return '—';
      const zones = await this.zoneRepo.findByIds(azs.map((a) => a.zoneId));
      return zones.map((z) => z.name).join(', ') || '—';
    }
    if (u.role === Role.VENDOR) {
      const vendor = await this.vendorRepo.findOne({ where: { userId: u.id } });
      if (!vendor) return '—';
      const count = await this.posRepo.count({ where: { vendorId: vendor.id, deletedAt: IsNull() } });
      return count ? `${count} point${count > 1 ? 's' : ''} de vente` : '—';
    }
    return '—';
  }

  private async audit(actor: User, action: string, entityType: string, entityId: string, before: unknown, after: unknown): Promise<void> {
    try {
      await this.auditRepo.save(this.auditRepo.create({
        actorId: actor.id, actorRole: actor.role, action, entityType, entityId,
        before: before as Record<string, unknown> | null,
        after: after as Record<string, unknown> | null,
      }));
    } catch (e) {
      this.logger.warn('Audit log failed', e);
    }
  }
}

function maskPhone(phone: string | null): string {
  if (!phone || phone.length < 6) return '** ** ** **';
  return phone.slice(0, 4) + ' ** ** ' + phone.slice(-2);
}
