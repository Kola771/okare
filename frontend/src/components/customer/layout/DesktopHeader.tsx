'use client';

/**
 * En-tête desktop (≥ 1024 px, coquille D1 à D8) : logo, zone, recherche « Chercher », liens,
 * puis l'icône de connexion (visiteur) ou l'avatar. Le 3e lien dépend du rôle du compte (venu du backend) :
 * vendeur → espace vendeur, équipe → dashboard, client ou visiteur → « Tu vends à manger ? ».
 */
import { CircleUserRound, LayoutDashboard, Search, Store } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '@/components/providers/SessionProvider';
import { Logo } from '@/components/ui/Logo';
import { isTeam } from '@/shared/permissions';
import { ROLE_LABEL } from '@/shared/roles';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { ZoneButton } from './ZonePicker';

function initials(name: string | null): string {
  if (!name) return '?';
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
}

export function DesktopHeader() {
  const path = usePathname();
  const router = useRouter();
  const { me } = useSession();
  const [q, setQ] = useState('');
  useEffect(() => {
    setQ(new URLSearchParams(window.location.search).get('q') ?? '');
  }, [path]);

  const link = (href: string, label: string, active: boolean, muted = false) => (
    <Link href={href} className={`flex min-h-11 items-center px-3 text-sm no-underline ${
      active ? 'font-bold text-piment shadow-[inset_0_-2px_0_var(--color-piment)]' : `font-semibold ${muted ? 'text-ardoise' : 'text-charbon'}`}`}>
      {label}
    </Link>
  );

  return (
    <header className="relative z-[600] hidden flex-wrap items-center gap-3.5 border-b border-trait bg-surface/95 px-8 py-3 lg:flex">
      <span className="mr-1.5"><Logo size={30} pin /></span>
      <ZoneButton variant="desktop" />
      <form role="search" className="flex min-h-[46px] max-w-[520px] flex-[1_1_300px] items-center gap-2.5 rounded-[14px] border border-bordure-douce bg-surface pl-3.5 pr-1.5"
        onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/'); }}>
        <Search size={18} className="text-ardoise" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un plat, un maquis, un quartier…" aria-label="Rechercher"
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none" />
        <button type="submit" className="rounded-[10px] bg-piment px-3.5 py-2 text-[13px] font-bold text-white">Chercher</button>
      </form>
      <nav aria-label="Principal" className="ml-auto flex items-center gap-0.5">
        {link('/', 'Accueil et carte', path === '/' || path.startsWith('/search'))}
        {link('/favorites', 'Favoris', path.startsWith('/favorites'))}
        {me?.role === 'VENDOR' ? (
          <Link href="/seller" className="ml-1 flex min-h-11 items-center gap-2 rounded-[14px] bg-feuille-soft px-3.5 text-sm font-bold text-feuille-ink no-underline">
            <Store size={18} />Mon espace vendeur
          </Link>
        ) : me && isTeam(me.role) ? (
          <Link href="/dashboard" className="ml-1 flex min-h-11 items-center gap-2 rounded-[14px] bg-piment-soft px-3.5 text-sm font-bold text-piment no-underline">
            <LayoutDashboard size={18} />Dashboard
          </Link>
        ) : (
          link('/account/claim', 'Tu vends à manger ?', path.startsWith('/account/claim'), true)
        )}
      </nav>
      <ThemeToggle />
      {me ? (
        <Link href="/account" aria-label={`Mon compte (${ROLE_LABEL[me.role]})`} title={`${me.fullName ?? 'Mon compte'} · ${ROLE_LABEL[me.role]}`}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-piment-pale text-sm font-extrabold text-piment-ink no-underline">
          {initials(me.fullName)}
        </Link>
      ) : (
        <Link href="/login" aria-label="Se connecter" title="Se connecter"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-inverse text-on-inverse no-underline hover:text-on-inverse">
          <CircleUserRound size={22} />
        </Link>
      )}
    </header>
  );
}
