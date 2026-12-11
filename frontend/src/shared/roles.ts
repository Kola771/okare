/**
 * Rôle unique d'un compte (une personne = un rôle, fourni par le backend) : espace d'accueil, libellés,
 * et accès aux espaces /seller et /dashboard. Utilisé par la navigation et les gardes des layouts.
 */
import type { Role } from './enums';
import { hasPermission, isTeam, type Permission } from './permissions';

export const ROLE_LABEL: Record<Role, string> = {
  CLIENT: 'Client',
  VENDOR: 'Vendeur',
  FIELD_AGENT: 'Agent terrain',
  ADMIN: 'Admin',
  SUPER_ADMIN: 'Super-admin',
};

/** Page d'accueil après connexion : client → accueil, vendeur → espace vendeur, équipe → dashboard. */
export function homeFor(role: Role): string {
  if (role === 'VENDOR') return '/seller';
  if (isTeam(role)) return '/dashboard';
  return '/';
}

/** Espace vendeur : le vendeur, et l'équipe qui gère les points pour lui (agent, admin, super-admin). */
export const canUseSeller = (role: Role): boolean => role === 'VENDOR' || isTeam(role);

/** Dashboard : équipe OKARE seulement. */
export const canUseDashboard = (role: Role): boolean => isTeam(role);

/**
 * Permission demandée par chaque page du dashboard (même table pour le menu et pour la garde du layout).
 * Le préfixe le plus long l'emporte ; /dashboard/more n'a pas d'entrée (accessible à toute l'équipe).
 */
export const DASHBOARD_ROUTE_PERMS: Record<string, Permission> = {
  '/dashboard': 'pos.update',
  '/dashboard/points': 'pos.update',
  '/dashboard/vendors': 'pos.update',
  '/dashboard/claims': 'pos.moderate',
  '/dashboard/media': 'media.read',
  '/dashboard/geography': 'geo.read',
  '/dashboard/zones': 'geo.read',
  '/dashboard/users': 'user.manage',
  '/dashboard/roles': 'audit.read',
  '/dashboard/reports': 'report.resolve',
  '/dashboard/audit': 'audit.read',
  '/dashboard/settings': 'settings.manage',
};

/** Le rôle peut-il ouvrir cette page du dashboard ? */
export function canOpenDashboardPath(role: Role, path: string): boolean {
  if (!canUseDashboard(role)) return false;
  const pathname = path.split('?')[0].replace(/\/+$/, '') || '/';
  if (pathname === '/dashboard') return hasPermission(role, DASHBOARD_ROUTE_PERMS['/dashboard']);
  const prefix = Object.keys(DASHBOARD_ROUTE_PERMS)
    .filter((p) => p !== '/dashboard' && (pathname === p || pathname.startsWith(`${p}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? hasPermission(role, DASHBOARD_ROUTE_PERMS[prefix]) : true;
}

/** Adresse de retour sûre (chemin interne uniquement : pas de redirection ouverte vers un autre site). */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}
