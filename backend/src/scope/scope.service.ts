import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityTarget, ObjectLiteral } from 'typeorm';
import { AgentZone } from '@/entities/agent-zone.entity';
import { Dish } from '@/entities/dish.entity';
import { MediaOwner } from '@/entities/media.entity';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { RolePermission } from '@/entities/role-permission.entity';
import { Role, User } from '@/entities/user.entity';
import { Vendor } from '@/entities/vendor.entity';

/** Permissions liées à un point de vente (table role_permissions, OKARE_SPEC.md 5.2). */
export type PosPermission =
  | 'pos.create' | 'pos.update' | 'pos.moderate' | 'dish.manage' | 'special.manage' | 'hours.manage'
  | 'pos.stats.read' | 'stats.share' | 'review.reply' | 'review.moderate';

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Admin et super-admin : toutes les zones, tous les vendeurs. */
export const isAdmin = (user: Pick<User, 'role'>): boolean =>
  user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN;

/**
 * Périmètre de chacun (OKARE_SPEC.md 5.3) : VENDOR → ses points ; FIELD_AGENT → les points de ses zones ;
 * ADMIN / SUPER_ADMIN → tout.
 *
 * `RolesGuard` dit QUI peut appeler une route, ce service dit SUR QUOI. Toute route ouverte à VENDOR ou
 * FIELD_AGENT qui vise un point de vente doit passer par ici.
 */
@Injectable()
export class ScopeService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Le rôle a-t-il cette permission ? SUPER_ADMIN les a toutes. */
  async assertPermission(user: User, perm: PosPermission): Promise<void> {
    if (user.role === Role.SUPER_ADMIN) return;
    const granted = await this.ds
      .getRepository(RolePermission)
      .exists({ where: { role: user.role, permission: perm, granted: true } });
    if (!granted) throw new ForbiddenException('Accès refusé.');
  }

  /** 403 si le point est hors du périmètre, 404 s'il n'existe pas. */
  async assertPos(user: User, posId: string, perm: PosPermission): Promise<void> {
    await this.assertPermission(user, perm);
    if (isAdmin(user)) return;
    this.assertUuid(posId, 'Point de vente introuvable.');
    const pos = await this.ds
      .getRepository(PointOfSale)
      .findOne({ where: { id: posId }, relations: { vendor: true } });
    if (!pos) throw new NotFoundException('Point de vente introuvable.');

    if (user.role === Role.VENDOR && pos.vendor?.userId === user.id) return;
    if (user.role === Role.FIELD_AGENT && (await this.agentZoneIds(user)).includes(pos.zoneId)) return;
    throw new ForbiddenException('Tu ne peux pas gérer ce point de vente.');
  }

  /** Même contrôle pour une ligne (`id`) qui porte un `posId` : plat, plat du jour, exception, avis… */
  async assertPosOf<T extends ObjectLiteral & { id: string; posId: string }>(
    user: User,
    entity: EntityTarget<T>,
    id: string,
    perm: PosPermission,
    notFound: string,
  ): Promise<void> {
    if (isAdmin(user)) return this.assertPermission(user, perm);
    this.assertUuid(id, notFound);
    const row = await this.ds.getRepository(entity).findOne({ where: { id } as never });
    if (!row) throw new NotFoundException(notFound);
    await this.assertPos(user, row.posId, perm);
  }

  /** Un vendeur n'agit que sur sa propre fiche ; l'équipe sur toutes. */
  async assertVendor(user: User, vendorId: string): Promise<void> {
    if (user.role === Role.VENDOR && (await this.ownVendorId(user)) !== vendorId) {
      throw new ForbiddenException("Cette fiche vendeur ne t'appartient pas.");
    }
  }

  /** Fiche vendeur du compte connecté (créée avec le rôle, voir UsersAdminService.ensureVendor). */
  async ownVendorId(user: User): Promise<string> {
    const vendor = await this.ds.getRepository(Vendor).findOne({ where: { userId: user.id }, select: { id: true } });
    if (!vendor) throw new ForbiddenException("Ton compte n'est relié à aucune fiche vendeur. Contacte ton agent OKARE.");
    return vendor.id;
  }

  /** Un agent ne place un point que dans ses zones. */
  async assertZone(user: User, zoneId: string): Promise<void> {
    if (user.role !== Role.FIELD_AGENT) return;
    if (!(await this.agentZoneIds(user)).includes(zoneId)) {
      throw new ForbiddenException('Cette zone ne fait pas partie de tes zones.');
    }
  }

  /** Photos : d'un point, d'un plat de ce point, ou de son propre compte. Le reste est réservé aux admins. */
  async assertMediaOwner(user: User, ownerType: MediaOwner, ownerId: string): Promise<void> {
    if (!Object.values(MediaOwner).includes(ownerType)) throw new BadRequestException('Type de propriétaire invalide.');
    if (!UUID_RE.test(ownerId ?? '')) throw new BadRequestException('Identifiant invalide.');
    if (isAdmin(user)) return;
    if (ownerType === MediaOwner.POS) return this.assertPos(user, ownerId, 'pos.update');
    if (ownerType === MediaOwner.DISH) return this.assertPosOf(user, Dish, ownerId, 'dish.manage', 'Plat introuvable.');
    if (ownerType === MediaOwner.USER && ownerId === user.id) return;
    throw new ForbiddenException('Accès refusé.');
  }

  /** Zones visibles dans les listes : celles de l'agent, ou null (pas de filtre) pour les autres rôles. */
  async visibleZoneIds(user: User): Promise<string[] | null> {
    return user.role === Role.FIELD_AGENT ? this.agentZoneIds(user) : null;
  }

  private async agentZoneIds(user: User): Promise<string[]> {
    const rows = await this.ds.getRepository(AgentZone).find({ where: { userId: user.id } });
    return rows.map((r) => r.zoneId);
  }

  private assertUuid(id: unknown, notFound: string): void {
    if (typeof id !== 'string' || !UUID_RE.test(id)) throw new NotFoundException(notFound);
  }
}
