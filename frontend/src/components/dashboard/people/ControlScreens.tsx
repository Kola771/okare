'use client';

/** Journal d'audit (DB10). Mediatheque (DB11) : media/MediaScreen. Menu Plus : more/MoreScreen. Parametres (DB12) : settings/SettingsScreen. */
import { listAudit } from '@/lib/api';
import { btn, PageHead } from '@/components/admin/AdminParts';
import { DataTable } from '@/components/admin/DataTable';
import { Pager, usePaged } from '@/components/admin/Pager';
import { useApi } from '@/components/admin/useApi';
import { ErrorState, LoadingList } from '@/components/ui/States';

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

type AuditEntry = { id: string; at: string; who: string; role: string; action: string; detail: string; object: string };

function toCsvRow(r: AuditEntry) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return [esc(fmtDate(r.at)), esc(r.who), esc(r.role), esc(r.action), esc(r.object), esc(r.detail)].join(';');
}

function exportCsv(rows: AuditEntry[]) {
  const header = 'Date;Auteur;Rôle;Action;Objet;Détail';
  const csv = '﻿' + header + '\n' + rows.map(toCsvRow).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function AuditScreen() {
  const list = useApi(listAudit, []);
  const { items, pager } = usePaged(list.data ?? []);
  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  return (
    <>
      <PageHead title="Journal d'audit" sub="Toutes les actions de l'équipe et des vendeurs sur les données sensibles. Lecture seule, impossible à modifier."
        actions={<button type="button" className={btn.secondary} disabled={!list.data?.length} onClick={() => list.data && exportCsv(list.data)}>Exporter CSV</button>} />
      {!list.data ? <LoadingList count={4} className="h-12" /> : !list.data.length ? <p className="text-sm text-ardoise">Aucune entrée dans le journal.</p> : <>
        {/* Mobile : cartes */}
        <div className="flex flex-col gap-2.5 md:hidden">
          {items.map((r) => (
            <div key={r.id} className="rounded-xl border border-trait bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="m-0 text-sm font-semibold text-charbon">{r.who}</p>
                  <p className="m-0 text-xs text-ardoise">{r.role}</p>
                </div>
                <span className="shrink-0 text-xs text-pierre">{fmtDate(r.at)}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <code className="rounded bg-surface-inset px-1.5 py-0.5 text-xs text-charbon">{r.action}</code>
                <span className="text-xs font-medium text-ardoise">{r.object}</span>
              </div>
              {r.detail && <p className="m-0 mt-2 line-clamp-2 text-xs text-ardoise">{r.detail}</p>}
            </div>
          ))}
          <div className="rounded-2xl border border-trait bg-surface"><Pager {...pager} bordered={false} /></div>
        </div>
        {/* Desktop : tableau avec pagination intégrée */}
        <div className="hidden md:block">
          <DataTable rows={list.data} columns={[
            { key: 'd', label: 'Date', render: (r) => fmtDate(r.at) },
            { key: 'w', label: 'Auteur', render: (r) => <><b>{r.who}</b><span className="block text-xs text-ardoise">{r.role}</span></> },
            { key: 'a', label: 'Action', render: (r) => <code className="text-xs">{r.action}</code> },
            { key: 'o', label: 'Objet', render: (r) => r.object },
            { key: 'x', label: 'Détail', render: (r) => <span className="line-clamp-2 text-ardoise">{r.detail}</span> },
          ]} />
        </div>
      </>}
    </>
  );
}
