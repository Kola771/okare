/** Contrôles d'accès de l'équipe (agent, admin, super-admin) : permission + périmètre de zones (5.2, 5.3). */
import 'server-only';
import { db } from '@/mocks';
import { DEFAULT_PERMISSIONS, hasPermission, isTeam, type Permission, type PermissionTable } from '@/shared/permissions';
import type { User } from '@/shared/types';
import { ApiError, ERR } from '../../errors';
import { requireUser } from './runtime';

/** Compte d'équipe connecté ayant la permission `perm` (403 sinon), avec ses zones (null = toutes). */
export function requireTeam(perm: Permission): { user: User; zoneIds: string[] | null } {
  const user = requireUser();
  if (!isTeam(user.role) || !hasPermission(user.role, perm, rolePermissionTable() ?? DEFAULT_PERMISSIONS)) {
    throw new ApiError(ERR.FORBIDDEN, 'Accès refusé.', 403);
  }
  const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';
  return { user, zoneIds: isAdmin ? null : db.agentZones.filter((a) => a.userId === user.id).map((a) => a.zoneId) };
}

/** Table des permissions effective : défauts + modifications du super-admin (DB7), gardées dans `settings`. */
export function rolePermissionTable(): PermissionTable | undefined {
  const overrides = (db.settings['rolePermissions'] ?? null) as PermissionTable | null;
  return overrides ?? undefined;
}

export const inScope = (zoneIds: string[] | null, zoneId: string) => zoneIds === null || zoneIds.includes(zoneId);
