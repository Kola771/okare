'use client';

import { X, ImagePlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { addPosPhoto, errorMessage, getPosPhotos, removePosPhoto, type PosPhoto } from '@/lib/api';
import { Card } from '@/components/admin/Card';
import { useApi } from '@/components/admin/useApi';
import { useToast } from '@/components/providers/ToastProvider';
import { compressImage } from '@/lib/image/compress';

const MAX = 5;

export function OtherPhotosCard({ posId, byTeam = false, coverId }: { posId: string; byTeam?: boolean; coverId?: string }) {
  const toast = useToast();
  const photos = useApi(() => getPosPhotos(posId), [posId]);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const others = (photos.data ?? []).filter((p) => !p.isCover);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of [...files].slice(0, MAX - others.length)) {
        const { dataUrl, name } = await compressImage(f);
        await addPosPhoto(posId, 'OTHER', dataUrl, name || 'photo.jpg', byTeam);
      }
      await photos.reload();
      toast('Photos ajoutées', 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(photo: PosPhoto) {
    try {
      await removePosPhoto(photo.id);
      await photos.reload();
      toast('Photo retirée', 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <Card title="Autres photos">
      <p className="m-0 text-xs text-ardoise">Intérieur, plats, ambiance... ({others.length}/{MAX})</p>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        {others.map((p) => (
          <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="Retirer" onClick={() => remove(p)}
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white">
              <X size={15} />
            </button>
          </div>
        ))}
        {others.length < MAX && (
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-bordure bg-surface-inset text-xs font-bold text-ardoise hover:border-piment hover:text-piment">
            <ImagePlus size={22} />{busy ? 'Envoi...' : 'Ajouter'}
          </button>
        )}
      </div>
    </Card>
  );
}
