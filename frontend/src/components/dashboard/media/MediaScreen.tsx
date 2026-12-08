'use client';

/**
 * Médiathèque — DB11 : toutes les photos uploadées sur la plateforme.
 * Affiche les photos depuis l'API NestJS GET /media.
 */
import { Image as ImageIcon, AlertTriangle, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import { getMediaLibrary, listTeamPos, type MediaRow } from '@/lib/api';
import { PageHead, StatCard } from '@/components/admin/AdminParts';
import { Card, Crumbs } from '@/components/admin/Card';
import { FilterChips } from '@/components/admin/DataTable';
import { Pager, usePaged } from '@/components/admin/Pager';
import { useApi } from '@/components/admin/useApi';
import { ErrorState, LoadingList } from '@/components/ui/States';
import { MediaSheet } from './MediaSheet';
import { MediaTile } from './MediaTile';
import { UploadPhotos } from './UploadPhotos';

type F = 'all' | 'POS' | 'DISH' | 'REJECTED';
const keep: Record<F, (m: MediaRow) => boolean> = {
  all: () => true, POS: (m) => m.ownerType === 'POS', DISH: (m) => m.ownerType === 'DISH', REJECTED: (m) => m.status === 'REJECTED',
};

export function MediaScreen() {
  const lib = useApi(getMediaLibrary, []);
  const pos = useApi(() => listTeamPos('all'), []);
  const [f, setF] = useState<F>('all');
  const [open, setOpen] = useState<MediaRow | null>(null);
  const rows = (lib.data?.items ?? []).filter(keep[f]);
  const { items, pager } = usePaged(rows);
  if (lib.error) return <ErrorState message={lib.error} onRetry={lib.reload} />;
  if (!lib.data) return <LoadingList count={3} className="h-40" />;
  const s = lib.data.stats;
  const reload = () => void lib.reload();

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Terrain', 'Médiathèque']} />
        <PageHead title="Médiathèque" sub="Toutes les photos uploadées : points de vente, plats."
          actions={<UploadPhotos points={pos.data ?? []} onDone={reload} />} />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <StatCard icon={ImageIcon} label="Total" value={s.total.toLocaleString('fr-FR')} delta={`${s.ready} prête${s.ready > 1 ? 's' : ''}`} />
        <StatCard icon={CheckCircle} label="Prêtes" value={s.ready.toLocaleString('fr-FR')} delta="publiées" />
        <StatCard icon={AlertTriangle} label="Refusées" value={s.rejected} delta="photos refusées" tone={s.rejected > 0 ? 'bad' : undefined} />
      </div>
      <Card title="Toutes les photos" flush>
        <div className="px-5 pb-4">
          <FilterChips value={f} onChange={setF} options={[['all', 'Toutes'], ['POS', 'Points de vente'], ['DISH', 'Plats'],
            ['REJECTED', `Refusées (${s.rejected})`]]} />
        </div>
        {items.length ? (
          <div className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
            {items.map((m) => <MediaTile key={m.id} m={m} onOpen={() => setOpen(m)} />)}
          </div>
        ) : <p className="m-0 px-5 pb-6 text-sm text-ardoise">Aucune photo pour ce filtre.</p>}
        <Pager {...pager} />
      </Card>
      <MediaSheet key={open?.id ?? 'none'} m={open} points={pos.data ?? []} onClose={() => setOpen(null)} onDone={reload} />
    </>
  );
}
