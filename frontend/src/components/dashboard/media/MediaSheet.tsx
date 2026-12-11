'use client';

/** Détail d'une photo (DB11) : aperçu, informations, supprimer. */
import { useState } from 'react';
import { deleteMedia, errorMessage, type AdminPosRow, type MediaRow } from '@/lib/api';
import { btn, Pill } from '@/components/admin/AdminParts';
import { useToast } from '@/components/providers/ToastProvider';
import { Sheet } from '@/components/ui/Sheet';
import { MediaThumb, ownerLabel, STATE } from './MediaTile';

export function MediaSheet({ m, points, onClose, onDone }: { m: MediaRow | null; points: AdminPosRow[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [showDel, setShowDel] = useState(false);
  if (!m) return null;

  const posName = m.ownerName ?? (m.ownerType === 'POS' ? points.find((p) => p.id === m.ownerId)?.name ?? null : null);
  const run = (p: Promise<unknown>, ok: string) => p.then(() => { toast(ok, 'success'); setShowDel(false); onClose(); onDone(); }).catch((e) => toast(errorMessage(e), 'error'));
  const line = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-3 border-t border-trait py-2 text-sm first:border-0"><span className="text-ardoise">{k}</span><b className="text-right">{v}</b></div>;

  return (
    <>
      <Sheet open onClose={onClose} labelledBy="media-title" maxWidth="lg:max-w-[560px]">
        <h2 id="media-title" className="m-0 break-all font-bold">{ownerLabel(m.ownerType)}</h2>
        <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl">
          {m.srcLarge ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.srcLarge} alt={`Photo ${m.ownerType}`} className="h-full w-full object-cover" />
          ) : (
            <MediaThumb m={m} />
          )}
        </div>
        <div>
          {line('Statut', <Pill tone={STATE[m.status][1]}>{STATE[m.status][0]}</Pill>)}
          {line('Type', ownerLabel(m.ownerType))}
          {posName && line('Point de vente', posName)}
          {line('Date', new Date(m.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}
          {m.rejectionReason && line('Motif du refus', m.rejectionReason)}
        </div>
        <button type="button" className="self-center text-[13px] font-semibold text-erreur underline" onClick={() => setShowDel(true)}>
          Supprimer la photo</button>
      </Sheet>

      <Sheet open={showDel} onClose={() => setShowDel(false)} labelledBy="del-media" maxWidth="lg:max-w-[420px]">
        <h2 id="del-media" className="m-0 text-xl font-bold">Supprimer la photo</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Cette action est irréversible. La photo sera définitivement supprimée.
        </p>
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setShowDel(false)}>Annuler</button>
          <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-erreur px-4 text-sm font-bold text-white"
            onClick={() => run(deleteMedia(m.id), 'Photo supprimée')}>
            Supprimer définitivement
          </button>
        </div>
      </Sheet>
    </>
  );
}
