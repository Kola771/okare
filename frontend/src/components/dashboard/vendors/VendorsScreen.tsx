'use client';

/** Vendeurs — DB8 (liste) et écran 9 « Un vendeur et ses points » (détail, vue mobile terrain). */
import { Phone, SquareCheck, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { createShareLink, errorMessage, type AdminVendorRow, type VendorPosRow } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { btn, PageHead, Panel, Pill, StatCard } from '@/components/admin/AdminParts';
import { Avatar, Card, Crumbs } from '@/components/admin/Card';
import { FiltersBar } from '../filters/FiltersBar';
import { ClaimCodeButton } from './ClaimCodeButton';
import { ImportVendorsButton } from './ImportVendorsSheet';
import { DataTable, FilterChips, type Column } from '@/components/admin/DataTable';
import { Pager, usePaged } from '@/components/admin/Pager';
import { useToast } from '@/components/providers/ToastProvider';
import { displayPhone, maskPhone } from '@/shared/format';

type F = 'all' | 'account' | 'noAccount' | 'new' | 'multi';
const COLS: Column<AdminVendorRow>[] = [
  { key: 'n', label: 'Vendeur', render: (v) => <span className="flex items-center gap-3"><Avatar name={v.contactName ?? v.name} round />
    <span><b className="block">{v.contactName ?? v.name}</b><span className="whitespace-nowrap text-xs text-ardoise">{maskPhone(v.phone)}</span></span></span> },
  { key: 'p', label: 'Points', render: (v) => v.points.length },
  { key: 'c', label: 'Compte', render: (v) => <Pill tone={v.hasAccount ? 'ok' : 'neutral'}>{v.hasAccount ? 'a un compte' : 'sans compte'}</Pill> },
  { key: 'a', label: 'Agent référent', render: (v) => <span className="whitespace-nowrap">{v.agentName ?? '—'}</span> },
  { key: 'g', label: 'Ancienneté', render: (v) => <Pill tone={v.ageDays >= 30 ? 'ok' : 'warn'}>{v.ageDays >= 30 ? 'Ancien' : 'Nouveau'} · {v.ageDays} j</Pill> },
  { key: 'm', label: 'Mise en avant', render: (v) => v.adLabel },
  { key: 'k', label: 'Contacts 30 j', render: (v) => v.contacts30 },
  { key: 'o', label: '', render: (v) => <Link href={`/dashboard/vendors/${v.id}`} className="text-sm font-semibold text-piment underline">Ouvrir</Link> },
];

/** `initial` lu par la page serveur, déjà filtré (période) : pas de chargement au premier affichage. */
export function VendorsScreen({ initial }: { initial: AdminVendorRow[] }) {
  const toast = useToast();
  const [f, setF] = useState<F>('all');
  const v = initial;
  const rows = v.filter((x) => (f === 'account' ? x.hasAccount : f === 'noAccount' ? !x.hasAccount : f === 'new' ? x.ageDays < 30 : f === 'multi' ? x.points.length > 1 : true));
  const withAccount = v.filter((x) => x.hasAccount).length;
  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Terrain', 'Vendeurs']} />
        <PageHead title="Vendeurs" sub="Un vendeur peut avoir plusieurs points de vente. L'ancienneté décide s'il peut payer une mise en avant."
          actions={<>
            <button type="button" className={btn.secondary} onClick={() => {
              const hdrs = ['Vendeur', 'Téléphone', 'Points', 'Compte', 'Agent référent', 'Ancienneté (j)', 'Mise en avant', 'Contacts 30 j'];
              const data = rows.map((x) => [x.contactName ?? x.name, x.phone, String(x.points.length), x.hasAccount ? 'Oui' : 'Non', x.agentName ?? '', String(x.ageDays), x.adLabel, String(x.contacts30)]);
              downloadCsv(`vendeurs-${new Date().toISOString().slice(0, 10)}.csv`, hdrs, data);
            }}>Exporter</button>
            <ImportVendorsButton />
          </>} />
      </div>
      <FiltersBar places={false} dateHint="Dates : vendeurs arrivés (premier point publié) entre ces deux jours." />
      <div className="grid gap-5 sm:grid-cols-3">
        <StatCard icon={Users} label="Vendeurs" value={v.length} delta={`+${v.filter((x) => x.ageDays < 30).length} ce mois`} />
        <StatCard icon={SquareCheck} label="Avec un compte OKARE" value={withAccount} delta={`${Math.round((withAccount / (v.length || 1)) * 100)} %`} />
        <StatCard icon={Star} label="Éligibles à la mise en avant" value={v.filter((x) => x.ageDays >= 30).length} delta="ancienneté ≥ 30 j" />
      </div>
      <FilterChips value={f} onChange={setF} options={[['all', 'Tous'], ['account', 'Avec compte'], ['noAccount', 'Sans compte'], ['new', 'Nouveaux (< 30 j)'], ['multi', 'Plusieurs points']]} />
      <div className="hidden lg:block">
        <Card title="Liste" flush right={<span className="text-[13px] text-ardoise">{rows.length} vendeur{rows.length > 1 ? 's' : ''}</span>}>
          <DataTable bare columns={COLS} rows={rows} />
        </Card>
      </div>
      <VendorCards rows={rows} />
    </>
  );
}

function VendorCards({ rows }: { rows: AdminVendorRow[] }) {
  const { items, pager } = usePaged(rows);
  return (
    <div className="flex flex-col gap-2.5 lg:hidden">
      {items.map((x) => (
        <Link key={x.id} href={`/dashboard/vendors/${x.id}`} className="flex flex-col gap-1.5 rounded-2xl border border-trait bg-surface p-3.5 text-charbon no-underline">
          <div className="flex items-center gap-3">
            <Avatar name={x.contactName ?? x.name} round />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2"><b className="truncate">{x.contactName ?? x.name}</b><Pill tone={x.hasAccount ? 'ok' : 'neutral'}>{x.hasAccount ? 'Compte' : 'Sans compte'}</Pill></div>
              <div className="text-xs text-ardoise">{maskPhone(x.phone)}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <span>Points : <b>{x.points.length}</b></span>
            <span><Pill tone={x.ageDays >= 30 ? 'ok' : 'warn'}>{x.ageDays >= 30 ? 'Ancien' : 'Nouveau'} · {x.ageDays} j</Pill></span>
          </div>
        </Link>
      ))}
      {!rows.length && <p className="text-sm text-ardoise">Aucun vendeur pour ce filtre.</p>}
      <div className="rounded-2xl border border-trait bg-surface"><Pager {...pager} bordered={false} /></div>
    </div>
  );
}

export function VendorDetail({ vendor, points }: { vendor: AdminVendorRow; points: VendorPosRow[] }) {
  const toast = useToast();
  const v = vendor;
  return (
    <>
      <PageHead kicker={<Link href="/dashboard/vendors">← Vendeurs</Link>} title={v.contactName ?? v.name} sub={`${v.name} · ${displayPhone(v.phone)} · agent : ${v.agentName ?? '—'}`}
        actions={<><a href={`tel:${v.phone}`} className={btn.secondary}><Phone size={16} /> Appeler</a>
          {!v.hasAccount && <ClaimCodeButton vendorId={v.id} vendorName={v.contactName ?? v.name} />}
          <button type="button" className={btn.primary} onClick={() => v.points[0] && createShareLink(v.points[0].id).then((r) =>
            window.open(`https://wa.me/${v.phone.replace('+', '')}?text=${encodeURIComponent(`Tes chiffres OKARE : ${window.location.origin}${r.url}`)}`, '_blank', 'noopener')).catch((e) => toast(errorMessage(e), 'error'))}>
            Envoyer le rapport</button></>} />
      {points.map((p) => (
        <Panel key={p.id} title={p.name} sub={`${p.zoneName} (${p.zoneCategory})`}
          actions={<Pill tone={p.status === 'PUBLISHED' ? 'ok' : 'warn'}>{p.status === 'PUBLISHED' ? 'Publié' : p.status}</Pill>}>
          <div className="flex flex-wrap gap-2"><Link href={`/dashboard/points/${p.id}?tab=info`} className={btn.secondary}>Infos</Link>
            <Link href={`/dashboard/points/${p.id}?tab=menu`} className={btn.secondary}>Menu</Link>
            <Link href={`/dashboard/points/${p.id}?tab=stats`} className={btn.secondary}>Stats</Link></div>
        </Panel>
      ))}
      <Link href={`/dashboard/vendors/${v.id}/point/new`} className="flex min-h-[50px] items-center justify-center rounded-btn border-2 border-dashed border-[#A8A29E] font-bold text-charbon no-underline">+ Ajouter un point de vente</Link>
    </>
  );
}
