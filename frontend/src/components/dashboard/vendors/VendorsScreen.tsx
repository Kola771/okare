'use client';

/** Vendeurs — DB8 (liste) et écran 9 « Un vendeur et ses points » (détail, vue mobile terrain). */
import { Phone, SquareCheck, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClaimCode, createShareLink, deleteVendor, errorMessage, type AdminVendorRow, type VendorPosRow } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { btn, PageHead, Panel, Pill, StatCard } from '@/components/admin/AdminParts';
import { Avatar, Card, Crumbs } from '@/components/admin/Card';
import { ActionMenu, ActionItem, ActionDivider } from '@/components/dashboard/people/UsersScreen';
import { FiltersBar } from '../filters/FiltersBar';
import { ClaimCodeButton } from './ClaimCodeButton';
import { AddVendorButton } from './AddVendorSheet';
import { ImportVendorsButton } from './ImportVendorsSheet';
import { DataTable, FilterChips, type Column } from '@/components/admin/DataTable';
import { Pager, usePaged } from '@/components/admin/Pager';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/providers/ToastProvider';
import { displayPhone, maskPhone } from '@/shared/format';

type F = 'all' | 'account' | 'noAccount' | 'new' | 'multi';

function VendorActions({ v, onClaim, onDelete }: { v: AdminVendorRow; onClaim: () => void; onDelete: () => void }) {
  return (
    <ActionMenu>
      <ActionItem label="Ouvrir" onClick={() => { window.location.href = `/dashboard/vendors/${v.id}`; }} />
      {!v.hasAccount && <ActionItem label="Rattachement" onClick={onClaim} />}
      <ActionDivider />
      <ActionItem label="Supprimer" onClick={onDelete} danger />
    </ActionMenu>
  );
}

/** `initial` lu par la page serveur, déjà filtré (période) : pas de chargement au premier affichage. */
export function VendorsScreen({ initial }: { initial: AdminVendorRow[] }) {
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<F>('all');
  const [delTarget, setDelTarget] = useState<AdminVendorRow | null>(null);
  const [claimRes, setClaimRes] = useState<{ vendor: AdminVendorRow; code: string; expiresAt: string; whatsappUrl: string } | null>(null);
  const triggerClaim = (vendor: AdminVendorRow) => createClaimCode(vendor.id).then((r) => setClaimRes({ vendor, ...r })).catch((e) => toast(errorMessage(e), 'error'));
  const v = initial;
  const rows = v.filter((x) => (f === 'account' ? x.hasAccount : f === 'noAccount' ? !x.hasAccount : f === 'new' ? x.ageDays < 30 : f === 'multi' ? x.points.length > 1 : true));
  const withAccount = v.filter((x) => x.hasAccount).length;

  const cols: Column<AdminVendorRow>[] = [
    { key: 'n', label: 'Vendeur', render: (r) => <span className="flex items-center gap-3"><Avatar name={r.contactName ?? r.name} round />
      <span><b className="block">{r.contactName ?? r.name}</b><span className="whitespace-nowrap text-xs text-ardoise">{maskPhone(r.phone)}</span></span></span> },
    { key: 'p', label: 'Points', render: (r) => r.points.length },
    { key: 'c', label: 'Compte', render: (r) => <Pill tone={r.hasAccount ? 'ok' : 'neutral'}>{r.hasAccount ? 'a un compte' : 'sans compte'}</Pill> },
    { key: 'a', label: 'Agent référent', render: (r) => <span className="whitespace-nowrap">{r.agentName ?? '—'}</span> },
    { key: 'g', label: 'Ancienneté', render: (r) => <Pill tone={r.ageDays >= 30 ? 'ok' : 'warn'}>{r.ageDays >= 30 ? 'Ancien' : 'Nouveau'} · {r.ageDays} j</Pill> },
    { key: 'm', label: 'Mise en avant', render: (r) => r.adLabel },
    { key: 'k', label: 'Contacts 30 j', render: (r) => r.contacts30 },
    { key: 'o', label: '', render: (r) => <VendorActions v={r} onClaim={() => triggerClaim(r)} onDelete={() => setDelTarget(r)} /> },
  ];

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
            <AddVendorButton onCreated={() => router.refresh()} />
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
          <DataTable bare columns={cols} rows={rows} />
        </Card>
      </div>
      <VendorCards rows={rows} onClaim={triggerClaim} onDelete={setDelTarget} />

      <Sheet open={!!delTarget} onClose={() => setDelTarget(null)} labelledBy="del-vendor-title" maxWidth="lg:max-w-[420px]">
        <h2 id="del-vendor-title" className="m-0 text-xl font-bold">Supprimer le vendeur</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Tu es sur le point de supprimer la fiche de <b>{delTarget?.contactName ?? delTarget?.name}</b> et tous ses points de vente associés.
        </p>
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setDelTarget(null)}>Annuler</button>
          <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-erreur px-4 text-sm font-bold text-white"
            onClick={() => delTarget && deleteVendor(delTarget.id).then(() => { toast('Vendeur supprimé'); setDelTarget(null); router.refresh(); }).catch((e) => toast(errorMessage(e), 'error'))}>
            Supprimer
          </button>
        </div>
      </Sheet>

      <Sheet open={!!claimRes} onClose={() => setClaimRes(null)} labelledBy="claim-code-title">
        <h2 id="claim-code-title" className="m-0 font-bold">Code de rattachement</h2>
        <p className="m-0 text-sm text-ardoise">
          Avec ce code, {claimRes?.vendor.contactName ?? claimRes?.vendor.name} relie sa fiche à son compte OKARE et gère lui-même ses points (gestion partagée avec les agents de la zone).
        </p>
        <div className="rounded-2xl bg-argile py-5 text-center">
          <div className="font-mono text-[40px] font-extrabold tracking-[10px] text-charbon">{claimRes?.code}</div>
          <div className="mt-1 text-[13px] text-ardoise">Valable 72 h, jusqu&apos;au {claimRes && new Date(claimRes.expiresAt).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
        </div>
        <ol className="m-0 flex flex-col gap-1.5 text-sm">
          <li>Le vendeur crée son compte OKARE avec son téléphone.</li>
          <li>Dans son profil : « Je suis vendeur sur OKARE », puis il saisit le code.</li>
          <li>Sa fiche passe « a un compte » ; il voit ses stats, ses avis et son menu.</li>
        </ol>
        <a href={claimRes?.whatsappUrl} target="_blank" rel="noopener noreferrer" className={btn.primary}>Envoyer par WhatsApp</a>
        <button type="button" className={btn.secondary} onClick={() => claimRes && navigator.clipboard?.writeText(claimRes.code).then(() => toast('Code copié', 'success'))}>
          Copier le code</button>
      </Sheet>
    </>
  );
}

function VendorCards({ rows, onClaim, onDelete }: { rows: AdminVendorRow[]; onClaim: (v: AdminVendorRow) => void; onDelete: (v: AdminVendorRow) => void }) {
  const { items, pager } = usePaged(rows);
  return (
    <div className="flex flex-col gap-2.5 lg:hidden">
      {items.map((x) => (
        <div key={x.id} className="flex flex-col gap-1.5 rounded-2xl border border-trait bg-surface p-3.5 text-charbon">
          <Link href={`/dashboard/vendors/${x.id}`} className="flex items-center gap-3 no-underline text-charbon">
            <Avatar name={x.contactName ?? x.name} round />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2"><b className="truncate">{x.contactName ?? x.name}</b><Pill tone={x.hasAccount ? 'ok' : 'neutral'}>{x.hasAccount ? 'Compte' : 'Sans compte'}</Pill></div>
              <div className="text-xs text-ardoise">{maskPhone(x.phone)}</div>
            </div>
          </Link>
          <div className="flex items-center justify-between gap-2 border-t border-trait pt-2">
            <div className="flex flex-wrap gap-3 text-xs">
              <span>Points : <b>{x.points.length}</b></span>
              <span><Pill tone={x.ageDays >= 30 ? 'ok' : 'warn'}>{x.ageDays >= 30 ? 'Ancien' : 'Nouveau'} · {x.ageDays} j</Pill></span>
            </div>
            <VendorActions v={x} onClaim={() => onClaim(x)} onDelete={() => onDelete(x)} />
          </div>
        </div>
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
