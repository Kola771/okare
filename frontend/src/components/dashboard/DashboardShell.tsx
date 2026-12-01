'use client';

/**
 * Coquille du dashboard (agent, admin, super-admin) : menu filtré par permissions (5.2) ; un agent ne voit que ses zones.
 * L'accès est contrôlé par app/dashboard/layout.tsx (équipe seulement) : ici le compte est toujours un compte d'équipe.
 * Mobile (DM1–DM5) : barre du bas Accueil / Points / Plus.
 */
import { BarChart3, FileClock, Flag, Globe2, Image, LayoutDashboard, Link2, Map, MoreHorizontal, Settings, ShieldCheck, Store, Users, UsersRound } from 'lucide-react';
import { AdminShell, type NavItem, type NavSection } from '@/components/admin/AdminShell';
import { useSession } from '@/components/providers/SessionProvider';
import { hasPermission, isTeam } from '@/shared/permissions';
import type { Role } from '@/shared/enums';
import { DASHBOARD_ROUTE_PERMS, ROLE_LABEL } from '@/shared/roles';

/** Permission de chaque entrée : DASHBOARD_ROUTE_PERMS (la même table protège les pages dans le layout). */
const SECTIONS: { title: string; items: NavItem[] }[] = [
  { title: 'PILOTAGE', items: [{ href: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard, exact: true }] },
  { title: 'TERRAIN', items: [
    { href: '/dashboard/points', label: 'Points de vente', icon: Store },
    { href: '/dashboard/vendors', label: 'Vendeurs', icon: UsersRound },
    { href: '/dashboard/claims', label: 'Rattachements', icon: Link2 },
    { href: '/dashboard/media', label: 'Médiathèque', icon: Image },
  ] },
  { title: 'ADMINISTRATION', items: [
    { href: '/dashboard/geography', label: 'Pays, villes, quartiers', icon: Globe2 },
    { href: '/dashboard/zones', label: 'Zones', icon: Map },
    { href: '/dashboard/users', label: 'Utilisateurs', icon: Users },
    { href: '/dashboard/roles', label: 'Rôles et permissions', icon: ShieldCheck },
    { href: '/dashboard/reports', label: 'Signalements', icon: Flag, badge: 4 },
    { href: '/dashboard/audit', label: 'Journal d’audit', icon: FileClock },
    { href: '/dashboard/settings', label: 'Paramètres', icon: Settings },
  ] },
];

export function visibleSections(role: Role | null): NavSection[] {
  if (!role) return [];
  return SECTIONS.map((s) => ({ title: s.title, items: s.items.filter((i) => hasPermission(role, DASHBOARD_ROUTE_PERMS[i.href])) })).filter((s) => s.items.length);
}

const MOBILE: NavItem[] = [
  { href: '/dashboard', label: 'Accueil', icon: BarChart3, exact: true },
  { href: '/dashboard/points', label: 'Points', icon: Store },
  { href: '/dashboard/more', label: 'Plus', icon: MoreHorizontal },
];

/** Rôle qui décide du menu : celui du compte d'équipe connecté (aucun menu sinon). */
export const dashboardRole = (me: { role: Role } | null): Role | null => (me && isTeam(me.role) ? me.role : null);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { me } = useSession();
  const role = dashboardRole(me);
  const name = me?.fullName ?? 'Équipe OKARE';
  return (
    <AdminShell tag="DASHBOARD" sections={visibleSections(role)} mobileNav={MOBILE}
      searchPlaceholder="Rechercher un point de vente, un vendeur, un numéro…"
      user={{ initials: name[0]?.toUpperCase() ?? 'O', name, role: role ? ROLE_LABEL[role] : '' }}
      aside={<>Les menus affichés dépendent du rôle : un agent ne voit que <b className="text-charbon">Terrain</b> et ses zones.</>}>
      {children}
    </AdminShell>
  );
}
