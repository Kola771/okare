'use client';

/**
 * Navigation basse mobile à 4 onglets (< 1024 px) : Accueil, Carte, Favoris, puis un onglet qui dépend du compte
 * (rôle venu du backend) : visiteur → Connexion, client → Compte, vendeur → Espace vendeur, équipe → Dashboard.
 */
import { CircleUserRound, Heart, Home, LayoutDashboard, Map, Store, User, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from '@/components/providers/SessionProvider';
import { isTeam } from '@/shared/permissions';
import type { Me } from '@/lib/api';

interface Tab { href: string; label: string; Icon: LucideIcon; match?: string }

const TABS: Tab[] = [
  { href: '/', label: 'Accueil', Icon: Home },
  { href: '/map', label: 'Carte', Icon: Map },
  { href: '/favorites', label: 'Favoris', Icon: Heart },
];

function accountTab(me: Me | null): Tab {
  if (!me) return { href: '/login', label: 'Connexion', Icon: CircleUserRound };
  if (me.role === 'VENDOR') return { href: '/seller', label: 'Mon espace', Icon: Store };
  if (isTeam(me.role)) return { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard };
  return { href: '/account', label: 'Compte', Icon: User };
}

export function BottomNav() {
  const path = usePathname();
  const { me } = useSession();
  return (
    <nav aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-[500] flex justify-around border-t border-trait bg-surface pb-[max(14px,env(safe-area-inset-bottom))] pt-2 lg:hidden">
      {[...TABS, accountTab(me)].map(({ href, label, Icon }) => {
        const active = href === '/' ? path === '/' : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 min-w-16 flex-col items-center justify-center gap-[3px] text-xs font-semibold no-underline ${
              active ? 'text-piment' : 'text-ardoise hover:text-charbon'}`}>
            <Icon size={22} strokeWidth={2} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
