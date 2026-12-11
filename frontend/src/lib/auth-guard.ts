/**
 * Gardes d'accès des espaces réservés, côté serveur (layouts). Le rôle vient du backend via `getMe`.
 * - pas connecté → /login?next=<page demandée>
 * - rôle non autorisé → l'espace de son rôle (client sur /seller → /account/claim pour relier sa fiche vendeur)
 */
import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMe, type Me } from '@/lib/api';
import { canOpenDashboardPath, canUseDashboard, canUseSeller, homeFor } from '@/shared/roles';
import type { Role } from '@/shared/enums';

const PATH_HEADER = 'x-okare-path';

async function requireRole(fallbackPath: string, allowed: (role: Role, path: string) => boolean, denied: (role: Role) => string): Promise<Me> {
  // getMe renvoie null seulement si le jeton est absent ou refusé (401) ; une panne de l'API remonte en erreur
  // (page d'erreur) au lieu d'envoyer un utilisateur connecté vers /login.
  const [me, hdrs] = await Promise.all([getMe(), headers()]);
  const path = hdrs.get(PATH_HEADER) || fallbackPath;
  if (!me) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!allowed(me.role, path)) redirect(denied(me.role));
  return me;
}

/** Espace vendeur : vendeur, ou équipe (agent, admin, super-admin) qui gère des points. */
export const requireSellerAccess = () =>
  requireRole('/seller', canUseSeller, (role) => (role === 'CLIENT' ? '/account/claim' : homeFor(role)));

/**
 * Dashboard : équipe seulement, et la page doit être permise au rôle (ex. un agent n'ouvre pas /dashboard/users).
 * Une page refusée à un membre de l'équipe renvoie vers l'accueil du dashboard.
 */
export const requireDashboardAccess = () =>
  requireRole('/dashboard', canOpenDashboardPath, (role) => (canUseDashboard(role) ? '/dashboard/points' : homeFor(role)));
