/**
 * Utilisateurs (API NestJS), rôles, signalements, audit, paramètres (mock).
 *
 * Les fonctions utilisateurs (listUsers, createUser, updateUser, deleteUser, setUserBlocked, setUserRole)
 * appellent GET/POST/PATCH/DELETE /admin/users sur l'API NestJS.
 * Les autres fonctions (reports, audit, settings, roles) gardent les données fictives en attendant.
 */
import 'server-only';
import { db } from '@/mocks';
import { DEFAULT_PERMISSIONS, type Permission } from '@/shared/permissions';
import type { ReportReason, ReportStatus, Role } from '@/shared/enums';
import { ApiError, ERR } from '../errors';
import { api } from './http';
import { audit } from './mock/manage';
import { persist, simulate } from './mock/runtime';
import { requireTeam, rolePermissionTable } from './mock/team';

/* ------------------------------------------------------------------ */
/*  UTILISATEURS — branchés sur l'API NestJS /admin/users              */
/* ------------------------------------------------------------------ */

export interface AdminUserRow { id: string; name: string; phone: string; email: string; contact: string; role: Role; login: string; totp: string; scope: string; lastSeen: string | null; blocked: boolean }

export function listUsers(): Promise<AdminUserRow[]> {
  return api<AdminUserRow[]>('/admin/users');
}

export interface CreateUserInput { fullName: string; phone?: string; email?: string; role: Role }

export function createUser(input: CreateUserInput): Promise<{ id: string }> {
  return api<{ id: string }>('/admin/users', { method: 'POST', body: input });
}

export interface UpdateUserInput { fullName?: string; phone?: string; email?: string; role?: Role }

export function updateUser(userId: string, input: UpdateUserInput): Promise<{ ok: true }> {
  return api<{ ok: true }>(`/admin/users/${userId}`, { method: 'PATCH', body: input });
}

export function deleteUser(userId: string): Promise<{ ok: true }> {
  return api<{ ok: true }>(`/admin/users/${userId}`, { method: 'DELETE' });
}

export function setUserBlocked(userId: string, blocked: boolean, reason?: string): Promise<{ ok: true }> {
  return api<{ ok: true }>(`/admin/users/${userId}/block`, { method: 'PATCH', body: { blocked, reason } });
}

export function setUserRole(userId: string, role: Role): Promise<{ ok: true }> {
  return api<{ ok: true }>(`/admin/users/${userId}/role`, { method: 'PATCH', body: { role } });
}

/* ------------------------------------------------------------------ */
/*  RÔLES — encore sur données fictives                                */
/* ------------------------------------------------------------------ */

export function getRolePermissions(): Promise<Record<Permission, Role[]>> {
  return simulate(() => {
    requireTeam('audit.read');
    return (rolePermissionTable() as Record<Permission, Role[]> | undefined) ?? { ...DEFAULT_PERMISSIONS };
  });
}

export function setRolePermission(role: Role, perm: Permission, granted: boolean): Promise<{ ok: true }> {
  return simulate(() => {
    const { user } = requireTeam('permission.manage');
    const table = { ...((rolePermissionTable() as Record<Permission, Role[]> | undefined) ?? DEFAULT_PERMISSIONS) };
    const cur = new Set(table[perm]);
    if (granted) cur.add(role);
    else cur.delete(role);
    table[perm] = [...cur];
    db.settings['rolePermissions'] = table;
    audit(user, 'permission.update', 'RolePermission', user.id, null, { role, perm, granted });
    persist();
    return { ok: true as const };
  });
}

/* ------------------------------------------------------------------ */
/*  SIGNALEMENTS — encore sur données fictives                         */
/* ------------------------------------------------------------------ */

export interface AdminReportRow { id: string; posName: string; posType: string; zone: string; reason: ReportReason; comment: string | null; at: string; status: ReportStatus; effect: string; resolution: string | null }

const EFFECT: Partial<Record<ReportReason, string>> = {
  FRAUD: 'Masqué automatiquement', FOOD_SAFETY: 'Masqué automatiquement', INAPPROPRIATE: 'Masqué automatiquement',
  CLOSED_TODAY: 'Peut-être fermé', NO_ANSWER: 'Agent prévenu',
};

export function listReports(): Promise<AdminReportRow[]> {
  return simulate(() => {
    requireTeam('report.resolve');
    return [...db.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => {
      const pos = db.pointsOfSale.find((p) => p.id === r.posId);
      return { id: r.id, posName: pos?.name ?? '—', posType: pos?.type ?? '', zone: db.zones.find((z) => z.id === pos?.zoneId)?.name ?? '',
        reason: r.reason, comment: r.comment, at: r.createdAt, status: r.status, effect: EFFECT[r.reason] ?? 'À vérifier', resolution: r.resolution };
    });
  });
}

export function resolveReport(id: string, status: 'RESOLVED' | 'REJECTED', resolution: string): Promise<{ ok: true }> {
  return simulate(() => {
    const { user } = requireTeam('report.resolve');
    const r = db.reports.find((x) => x.id === id);
    if (!r) throw new ApiError(ERR.NOT_FOUND, 'Signalement introuvable.', 404);
    Object.assign(r, { status, resolution, resolvedById: user.id, resolvedAt: new Date().toISOString() });
    audit(user, `report.${status.toLowerCase()}`, 'Report', r.id, null, { resolution });
    persist();
    return { ok: true as const };
  });
}

/* ------------------------------------------------------------------ */
/*  AUDIT — encore sur données fictives                                */
/* ------------------------------------------------------------------ */

export function listAudit(): Promise<{ id: string; at: string; who: string; role: string; action: string; detail: string; object: string }[]> {
  return simulate(() => {
    requireTeam('audit.read');
    return db.auditLogs.slice(0, 200).map((a) => ({
      id: a.id, at: a.createdAt, action: a.action, object: a.entityType,
      who: a.actorId ? db.users.find((u) => u.id === a.actorId)?.fullName ?? 'Équipe' : 'FedaPay', role: a.actorRole ?? 'Automatique',
      detail: a.after ? Object.entries(a.after as Record<string, unknown>).map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ').slice(0, 160) : '',
    }));
  });
}

/* ------------------------------------------------------------------ */
/*  PARAMÈTRES — encore sur données fictives                           */
/* ------------------------------------------------------------------ */

export function getSettings(): Promise<Record<string, unknown>> {
  return simulate(() => {
    requireTeam('settings.manage');
    return {
      whatsappTemplate: "Bonjour {posName}, je vous ai trouvé sur OKARE. {dishLine}Qu'est-ce que vous avez aujourd'hui ?", reviewsMinToDisplay: 5,
      vendorSelfService: true, minVendorAgeDays: 30, noticeDays: 7, vendorChannel: 'API', allowComplimentary: true,
      announceTemplate: "Bonjour {prenom}, merci d'être sur OKARE depuis {anciennete}. À partir du {date}, la mise en avant de {point} coûte {prix_jour} par jour : {lien}",
      fedapayMode: 'production', holdMinutes: 30, prospectThreshold: 5, teamTotp: true,
      ...((db.settings['admin'] ?? {}) as object),
    };
  });
}

export function saveSettings(values: Record<string, unknown>): Promise<{ ok: true }> {
  return simulate(() => {
    const { user } = requireTeam('settings.manage');
    db.settings['admin'] = values;
    audit(user, 'settings.update', 'Setting', user.id, null, values);
    persist();
    return { ok: true as const };
  });
}
