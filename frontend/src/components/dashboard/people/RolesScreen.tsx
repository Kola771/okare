'use client';

/**
 * Rôles et permissions — DB7 : les rôles sont fixes (définis dans l'enum backend),
 * seules les permissions de chaque rôle d'équipe sont modifiables par le super-admin.
 */
import { useCallback, useEffect, useState } from 'react';
import { errorMessage, getRolePermissions, listUsers, setRolePermission } from '@/lib/api';
import { btn, PageHead, Pill } from '@/components/admin/AdminParts';
import { Crumbs } from '@/components/admin/Card';
import { useApi } from '@/components/admin/useApi';
import { useToast } from '@/components/providers/ToastProvider';
import { ErrorState, LoadingList } from '@/components/ui/States';
import type { Role } from '@/shared/enums';
import type { Permission } from '@/shared/permissions';
import { PERM_GROUPS, ROLE_INFO } from './roles-data';
import { ROLE_FR } from './UsersScreen';

export function RolesScreen() {
  const toast = useToast();
  const table = useApi(getRolePermissions, []);
  const users = useApi(listUsers, []);
  const [selected, setSelected] = useState<Role>('FIELD_AGENT');
  const [draft, setDraft] = useState<Set<Permission>>(new Set());
  const [busy, setBusy] = useState(false);

  const systemGranted = useCallback((r: Role) =>
    new Set((Object.entries(table.data ?? {}) as [Permission, Role[]][]).filter(([, rs]) => rs.includes(r)).map(([p]) => p)),
  [table.data]);

  const isTeam = ROLE_INFO[selected].team;

  useEffect(() => {
    if (table.data) setDraft(systemGranted(selected));
  }, [selected, table.data, systemGranted]);

  if (table.error) return <ErrorState message={table.error} onRetry={table.reload} />;
  if (!table.data) return <LoadingList count={4} className="h-14" />;

  const count = users.data?.filter((u) => u.role === selected).length ?? 0;

  async function save() {
    const before = systemGranted(selected);
    const changes = PERM_GROUPS.flatMap((g) => g.items.map(([p]) => p)).filter((p) => before.has(p) !== draft.has(p));
    setBusy(true);
    try {
      for (const p of changes) await setRolePermission(selected, p, draft.has(p));
      toast(changes.length ? 'Permissions enregistrées' : 'Aucun changement', 'success');
      await table.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Administration', 'Rôles et permissions']} />
        <PageHead title="Rôles et permissions" sub="Chaque rôle est un ensemble de permissions. Seul le super-admin modifie les rôles d'équipe." />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)]">
        <section className="overflow-hidden rounded-2xl border border-trait bg-surface">
          <h2 className="m-0 px-5 pb-3.5 pt-5 text-[17px] font-bold">Rôles</h2>
          {(Object.keys(ROLE_INFO) as Role[]).map((r) => {
            const ri = ROLE_INFO[r];
            return (
              <div key={r}
                className={`flex items-center gap-2 border-t border-trait px-4 py-3 ${selected === r ? 'bg-piment-soft' : 'hover:bg-surface-inset'}`}>
                <button type="button" onClick={() => setSelected(r)} className="flex min-w-0 flex-1 flex-col text-left">
                  <b className="text-[15px]">{ROLE_FR[r]}</b>
                  <span className="text-xs text-ardoise">{ri.desc}</span>
                </button>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${ri.team ? 'bg-piment-soft text-piment-dark' : 'bg-argile text-encre'}`}>
                  {ri.team ? 'équipe' : 'public'}
                </span>
              </div>
            );
          })}
        </section>

        <section className="overflow-hidden rounded-2xl border border-trait bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-trait px-5 py-4">
            <div className="flex items-center gap-3">
              <h2 className="m-0 text-[17px] font-bold">{ROLE_FR[selected]}{count ? ` · ${count} personne${count > 1 ? 's' : ''}` : ''}</h2>
              <Pill tone="ok">Actif</Pill>
            </div>
            <span className="rounded-full bg-piment-soft px-2.5 py-1 text-xs font-bold text-piment-dark">périmètre : {ROLE_INFO[selected].scope}</span>
          </div>
          {PERM_GROUPS.map((g) => (
            <div key={g.title} className="border-b border-trait px-5 py-4">
              <div className="mb-1 text-xs font-bold tracking-[1px] text-ardoise">{g.title}</div>
              {g.items.map(([perm, label]) => (
                <div key={perm} className="flex min-h-[42px] items-center gap-3">
                  <label className="flex flex-1 items-center justify-between gap-3 text-[15px]">{label}
                    <input type="checkbox" className="h-5 w-5 accent-piment" disabled={!isTeam} checked={draft.has(perm)}
                      onChange={(e) => { const next = new Set(draft); if (e.target.checked) next.add(perm); else next.delete(perm); setDraft(next); }} />
                  </label>
                </div>))}
            </div>))}
          <div className="flex flex-col gap-3 px-5 py-4">
            <p className="m-0 text-[13px] text-ardoise">
              {isTeam
                ? 'Coche les permissions à accorder à ce rôle, puis enregistre.'
                : 'Les permissions des rôles publics (client, vendeur) sont fixes.'}
            </p>
            {isTeam && (
              <button type="button" className={btn.primary} disabled={busy} onClick={save}>
                Enregistrer les permissions
              </button>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
