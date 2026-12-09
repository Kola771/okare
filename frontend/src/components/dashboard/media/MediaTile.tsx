'use client';

/** Vignette de la médiathèque (DB11) : image, type de propriétaire, statut. */
import { ImageIcon, Store, UtensilsCrossed } from 'lucide-react';
import type { MediaRow, MediaState } from '@/lib/api';
import { Pill } from '@/components/admin/AdminParts';

export const STATE: Record<MediaState, [string, 'ok' | 'warn' | 'neutral' | 'bad']> = {
  READY: ['Prête', 'ok'], PROCESSING: ['En traitement', 'neutral'], REJECTED: ['Refusée', 'bad'],
};

const OWNER_LABEL: Record<string, string> = { POS: 'Point de vente', DISH: 'Plat', USER: 'Utilisateur', REVIEW: 'Avis', REPORT: 'Signalement' };
export function ownerLabel(t: string) { return OWNER_LABEL[t] ?? t; }

export function MediaThumb({ m, className = '' }: { m: MediaRow; className?: string }) {
  if (m.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={m.src} alt={`Photo ${m.ownerType}`} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  const Icon = m.ownerType === 'POS' ? Store : m.ownerType === 'DISH' ? UtensilsCrossed : ImageIcon;
  return (
    <span className={`flex h-full w-full flex-col items-center justify-center gap-1 bg-[#F1E4D6] text-piment-ink/70 ${className}`}>
      <Icon size={24} strokeWidth={1.5} />
      <span className="text-[11px] font-semibold">{ownerLabel(m.ownerType)}</span>
    </span>
  );
}

export function MediaTile({ m, onOpen }: { m: MediaRow; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-trait bg-surface text-left hover:shadow-[0_8px_24px_-12px_rgba(28,25,23,0.35)]">
      <span className="block aspect-[4/3] w-full overflow-hidden"><MediaThumb m={m} /></span>
      <span className="flex min-w-0 flex-col gap-0.5 p-2.5">
        <b className="truncate text-[13px]">{m.ownerName ?? ownerLabel(m.ownerType)}</b>
        <span className="truncate text-xs text-ardoise">{ownerLabel(m.ownerType)} · {new Date(m.createdAt).toLocaleDateString('fr-FR')}</span>
        <span className="mt-0.5 flex flex-wrap gap-1"><Pill tone={STATE[m.status][1]}>{STATE[m.status][0]}</Pill></span>
      </span>
    </button>
  );
}
