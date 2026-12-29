'use client';

/** Utilisateurs et rôles — CRUD complet : liste, création, édition, suppression, affectation de rôles, blocage. */
import { ChevronDown, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createUser, deleteUser, errorMessage, listUsers, restoreUser, setUserBlocked, setUserRole, updateUser, type AdminUserRow } from '@/lib/api';
import { btn, PageHead, Pill } from '@/components/admin/AdminParts';
import { Avatar, Card, Crumbs } from '@/components/admin/Card';
import { DataTable, FilterChips, type Column } from '@/components/admin/DataTable';
import { Pager, usePaged } from '@/components/admin/Pager';
import { useApi } from '@/components/admin/useApi';
import { useToast } from '@/components/providers/ToastProvider';
import { Sheet } from '@/components/ui/Sheet';
import { fmtPhone } from '@/components/ui/Fields';
import { ErrorState, LoadingList } from '@/components/ui/States';
import { ROLES, type Role } from '@/shared/enums';
import { RoleRightsCard } from './RoleRightsCard';

export const ROLE_FR: Record<Role, string> = { CLIENT: 'Client', VENDOR: 'Vendeur', FIELD_AGENT: 'Agent terrain', ADMIN: 'Admin', SUPER_ADMIN: 'Super-admin' };
const ROLE_TONE: Record<Role, 'neutral' | 'ok' | 'piment' | 'warn'> = { CLIENT: 'neutral', VENDOR: 'ok', FIELD_AGENT: 'warn', ADMIN: 'warn', SUPER_ADMIN: 'piment' };
type F = 'all' | Role | 'blocked' | 'deleted';

export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return '—';
  const min = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  if (min < 6 * 60) return `il y a ${Math.round(min / 60)} h`;
  if (min < 24 * 60) return 'aujourd\'hui';
  const d = Math.round(min / 1440);
  return d === 1 ? 'hier' : `il y a ${d} j`;
}

function statusOf(u: AdminUserRow): { label: string; tone: 'ok' | 'bad' | 'warn' | 'neutral'; date: string | null } {
  if (u.deleted) return { label: 'Supprimé', tone: 'bad', date: u.deletedAt };
  if (u.blocked) return { label: 'Bloqué', tone: 'warn', date: u.blockedAt };
  return { label: 'Actif', tone: 'ok', date: null };
}

function fmtDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!show || !triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    setPos({ top: r.top - 8 + window.scrollY, left: r.right + 8 + window.scrollX });
  }, [show]);

  return (
    <span ref={triggerRef} className="inline-flex cursor-default" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && pos && createPortal(
        <div ref={tipRef} style={{ position: 'absolute', top: pos.top, left: pos.left, transform: 'translateY(-50%)', zIndex: 9999, maxWidth: 280 }}
          className="pointer-events-none rounded-xl bg-[#1c1917] px-4 py-2.5 text-[13px] leading-relaxed text-white shadow-xl">
          {text}
        </div>,
        document.body,
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Dropdown d'actions (portail pour éviter le clipping overflow)       */
/* ------------------------------------------------------------------ */
export function ActionMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const reposition = useCallback(() => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const menuH = menuRef.current?.offsetHeight ?? 0;
    const spaceBelow = window.innerHeight - r.bottom;
    const top = spaceBelow < menuH + 8 ? r.top - menuH - 4 + window.scrollY : r.bottom + 4 + window.scrollY;
    setPos({ top, left: Math.max(8, r.right - 180 + window.scrollX) });
  }, []);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(reposition);
    function close(e: MouseEvent) {
      if (menuRef.current?.contains(e.target as Node) || btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', reposition, true);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('scroll', reposition, true); };
  }, [open, reposition]);

  return (
    <>
      <button ref={btnRef} type="button" onClick={() => { setOpen(!open); reposition(); }}
        className="inline-flex items-center gap-1 rounded-lg border border-trait px-3 py-1.5 text-[13px] font-semibold text-piment-ink hover:bg-sable/60">
        Actions <ChevronDown size={14} />
      </button>
      {open && createPortal(
        <div ref={menuRef} style={{ position: 'absolute', top: pos.top, left: pos.left, zIndex: 9999 }}
          className="min-w-[180px] overflow-hidden rounded-xl border border-trait bg-surface shadow-lg"
          onClick={() => setOpen(false)}>
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

export function ActionItem({ label, onClick, danger, tooltip }: { label: string; onClick: () => void; danger?: boolean; tooltip?: string }) {
  return (
    <button type="button" onClick={onClick} title={tooltip}
      className={`block w-full px-4 py-2.5 text-left text-[13px] font-medium hover:bg-sable/60 ${danger ? 'text-erreur' : 'text-piment-ink'}`}>
      {label}
    </button>
  );
}

export function ActionDivider() {
  return <div className="border-t border-trait" />;
}

/* ------------------------------------------------------------------ */
/*  Actions partagées entre desktop et mobile                          */
/* ------------------------------------------------------------------ */
interface UserActionsProps {
  u: AdminUserRow;
  onEdit: () => void;
  onRole: () => void;
  onBlock: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onUnblock: () => void;
}

function UserActions({ u, onEdit, onRole, onBlock, onDelete, onRestore, onUnblock }: UserActionsProps) {
  if (u.deleted) {
    return (
      <ActionMenu>
        <ActionItem label="Restaurer" onClick={onRestore} />
      </ActionMenu>
    );
  }
  return (
    <ActionMenu>
      <ActionItem label="Modifier" onClick={onEdit} />
      <ActionItem label="Changer le rôle" onClick={onRole} />
      <ActionDivider />
      {u.blocked ? (
        <ActionItem label="Débloquer" onClick={onUnblock}
          tooltip={u.blockedReason ? `Motif : ${u.blockedReason}` : undefined} />
      ) : (
        <ActionItem label="Bloquer" onClick={onBlock} />
      )}
      <ActionItem label="Supprimer" onClick={onDelete} danger />
    </ActionMenu>
  );
}

export function UsersScreen() {
  const toast = useToast();
  const list = useApi(listUsers, []);
  const [f, setF] = useState<F>('all');
  const [manage, setManage] = useState<AdminUserRow | null>(null);
  const [role, setRole] = useState<Role>('CLIENT');
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUserRow | null>(null);
  const [blockReason, setBlockReason] = useState('');

  if (list.error) return <ErrorState message={list.error} onRetry={list.reload} />;
  if (list.loading || !list.data) return <LoadingList count={4} className="h-14" />;
  const rows = list.data.filter((u) => {
    if (f === 'all') return true;
    if (f === 'deleted') return u.deleted;
    if (f === 'blocked') return u.blocked;
    if (f === 'ADMIN') return u.role === 'ADMIN' || u.role === 'SUPER_ADMIN';
    return u.role === f;
  });
  const done = (msg: string) => { toast(msg, 'success'); setManage(null); setFormOpen(false); setEditTarget(null); setDeleteTarget(null); setBlockTarget(null); void list.reload(); };

  function actionsFor(u: AdminUserRow): UserActionsProps {
    return {
      u,
      onEdit: () => { setEditTarget(u); setFormOpen(true); },
      onRole: () => { setManage(u); setRole(u.role); },
      onBlock: () => { setBlockTarget(u); setBlockReason(''); },
      onDelete: () => setDeleteTarget(u),
      onRestore: () => restoreUser(u.id).then(() => done('Utilisateur restauré')).catch((e) => toast(errorMessage(e), 'error')),
      onUnblock: () => setUserBlocked(u.id, false).then(() => done('Compte débloqué')).catch((e) => toast(errorMessage(e), 'error')),
    };
  }

  const cols: Column<AdminUserRow>[] = [
    { key: 'n', label: 'Utilisateur', render: (u) => <span className="flex items-center gap-3"><Avatar name={u.name} />
      <span><b className="block">{u.name}</b><span className="text-xs text-ardoise">{u.phone}</span></span></span> },
    { key: 'e', label: 'E-mail', render: (u) => <span className="text-sm text-ardoise">{u.email || '—'}</span> },
    { key: 'r', label: 'Rôle', render: (u) => <Pill tone={ROLE_TONE[u.role]}>{ROLE_FR[u.role]}</Pill> },
    { key: 'st', label: 'Statut', render: (u) => { const s = statusOf(u); const pill = <Pill tone={s.tone}>{s.label}</Pill>; return u.blocked && u.blockedReason ? <Tooltip text={u.blockedReason}>{pill}</Tooltip> : pill; } },
    { key: 'sd', label: 'Date statut', render: (u) => { const s = statusOf(u); return <span className="text-sm text-ardoise">{fmtDate(s.date)}</span>; } },
    { key: 'l', label: 'Connexion', render: (u) => u.login },
    { key: 's', label: 'Périmètre', render: (u) => u.scope },
    { key: 'd', label: 'Activité', render: (u) => ago(u.lastSeen) },
    { key: 'a', label: '', render: (u) => <UserActions {...actionsFor(u)} /> },
  ];

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Administration', 'Utilisateurs et rôles']} />
        <PageHead title="Utilisateurs et rôles" sub="Tout le monde a un compte. Chaque personne a un seul rôle."
          actions={<button type="button" className={btn.primary} onClick={() => { setEditTarget(null); setFormOpen(true); }}><Plus size={16} /> Créer un utilisateur</button>} />
      </div>

      {/* Desktop : tableau */}
      <div className="hidden lg:block">
        <Card title="Comptes" flush right={<span className="text-[13px] text-ardoise">{list.data.length} utilisateur{list.data.length > 1 ? 's' : ''}</span>}>
          <div className="px-5 pb-4">
            <FilterChips value={f} onChange={setF} options={[['all', 'Tous'], ['CLIENT', 'Clients'], ['VENDOR', 'Vendeurs'], ['FIELD_AGENT', 'Agents'], ['ADMIN', 'Admins'], ['blocked', 'Bloqués'], ['deleted', 'Supprimés']]} />
          </div>
          <DataTable bare columns={cols} rows={rows} />
        </Card>
      </div>

      {/* Mobile : cartes */}
      <div className="flex flex-col gap-3 lg:hidden">
        <div className="overflow-x-auto pb-1">
          <FilterChips value={f} onChange={setF} options={[['all', 'Tous'], ['CLIENT', 'Clients'], ['VENDOR', 'Vendeurs'], ['FIELD_AGENT', 'Agents'], ['ADMIN', 'Admins'], ['blocked', 'Bloqués'], ['deleted', 'Supprimés']]} />
        </div>
        <UserCards rows={rows} actionsFor={actionsFor} />
      </div>

      <RoleRightsCard />

      {/* Sheet affectation de rôle */}
      <Sheet open={!!manage} onClose={() => setManage(null)} labelledBy="roles-title">
        <h2 id="roles-title" className="m-0 text-xl font-bold">{manage?.name}</h2>
        <p className="m-0 text-sm text-ardoise">Chaque utilisateur a un seul rôle. Réservé au super-admin.</p>
        {ROLES.map((r) => (
          <label key={r} className="flex items-center gap-3 text-[15px]"><input type="radio" name="user-role" checked={role === r} className="h-5 w-5 accent-piment"
            onChange={() => setRole(r)} />{ROLE_FR[r]}</label>))}
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setManage(null)}>Annuler</button>
          <button type="button" className={btn.primary} onClick={() => manage && setUserRole(manage.id, role).then(() => done('Rôle mis à jour')).catch((e) => toast(errorMessage(e), 'error'))}>
            Enregistrer le rôle</button>
        </div>
      </Sheet>

      {/* Sheet blocage */}
      <Sheet open={!!blockTarget} onClose={() => setBlockTarget(null)} labelledBy="block-user-title" maxWidth="lg:max-w-[420px]">
        <h2 id="block-user-title" className="m-0 text-xl font-bold">Bloquer le compte</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Tu es sur le point de bloquer le compte de <b>{blockTarget?.name}</b>. L&apos;utilisateur ne pourra plus se connecter.
        </p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="block-reason" className="text-[13px] font-semibold text-encre">Motif (optionnel)</label>
          <textarea id="block-reason" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Raison du blocage..."
            className="h-24 resize-none rounded-field border border-bordure-douce px-4 py-3 text-[15px]" />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setBlockTarget(null)}>Annuler</button>
          <button type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-erreur px-4 text-sm font-bold text-white"
            onClick={() => blockTarget && setUserBlocked(blockTarget.id, true, blockReason.trim() || undefined).then(() => done('Compte bloqué')).catch((e) => toast(errorMessage(e), 'error'))}>
            Bloquer le compte
          </button>
        </div>
      </Sheet>

      {/* Sheet création / édition */}
      <UserFormSheet open={formOpen} onClose={() => { setFormOpen(false); setEditTarget(null); }} target={editTarget} onDone={done} />

      {/* Sheet suppression */}
      <Sheet open={!!deleteTarget} onClose={() => setDeleteTarget(null)} labelledBy="delete-user-title" maxWidth="lg:max-w-[420px]">
        <h2 id="delete-user-title" className="m-0 text-xl font-bold">Supprimer l&apos;utilisateur</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Tu es sur le point de supprimer le compte de <b>{deleteTarget?.name}</b>. Le compte pourra être restauré depuis l&apos;onglet Supprimés.
        </p>
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setDeleteTarget(null)}>Annuler</button>
          <button type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-erreur px-4 text-sm font-bold text-white"
            onClick={() => deleteTarget && deleteUser(deleteTarget.id).then(() => done('Utilisateur supprimé')).catch((e) => toast(errorMessage(e), 'error'))}>
            Supprimer
          </button>
        </div>
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Cartes mobile                                                      */
/* ------------------------------------------------------------------ */
function UserCards({ rows, actionsFor }: { rows: AdminUserRow[]; actionsFor: (u: AdminUserRow) => UserActionsProps }) {
  const { items, pager } = usePaged(rows);
  return (
    <>
      {items.map((u) => {
        const s = statusOf(u);
        return (
          <div key={u.id} className="flex flex-col gap-2.5 rounded-2xl border border-trait bg-surface p-4">
            <div className="flex items-center gap-3">
              <Avatar name={u.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <b className="truncate text-[15px]">{u.name}</b>
                  <Pill tone={ROLE_TONE[u.role]}>{ROLE_FR[u.role]}</Pill>
                </div>
                <div className="text-xs text-ardoise">{u.phone || u.email || '—'}</div>
              </div>
            </div>
            <div className="flex flex-col gap-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={s.tone}>{s.label}</Pill>
                {s.date && <span className="text-ardoise">{fmtDate(s.date)}</span>}
                <span className="text-ardoise">· {ago(u.lastSeen)}</span>
              </div>
              {u.blocked && u.blockedReason && (
                <div className="text-ardoise italic">Motif : {u.blockedReason}</div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-trait pt-2.5">
              <span className="text-xs text-ardoise">{u.scope}</span>
              <UserActions {...actionsFor(u)} />
            </div>
          </div>
        );
      })}
      {!rows.length && <p className="text-sm text-ardoise">Aucun utilisateur pour ce filtre.</p>}
      <div className="rounded-2xl border border-trait bg-surface"><Pager {...pager} bordered={false} /></div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Formulaire création / édition                                      */
/* ------------------------------------------------------------------ */
function generatePassword(fullName: string, role: Role): string {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  const capitalized = first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  return `${capitalized}@${role.toLowerCase()}${new Date().getFullYear()}`;
}

function UserFormSheet({ open, onClose, target, onDone }: {
  open: boolean; onClose: () => void; target: AdminUserRow | null; onDone: (msg: string) => void;
}) {
  const toast = useToast();
  const isEdit = target != null;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('CLIENT');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (target) {
      setName(target.name);
      setPhone(target.phone);
      setEmail(target.email);
      setRole(target.role);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setRole('CLIENT');
    }
  }, [open, target]);

  const valid = name.trim().length >= 2;
  const password = !isEdit && valid ? generatePassword(name, role) : '';

  async function handleSubmit() {
    if (!valid) return;
    setBusy(true);
    try {
      if (isEdit) {
        await updateUser(target.id, { fullName: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined, role });
        onDone('Utilisateur modifié');
      } else {
        await createUser({ fullName: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined, role, password });
        onDone('Utilisateur créé');
      }
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} labelledBy="user-form-title" maxWidth="lg:max-w-[480px]">
      <h2 id="user-form-title" className="m-0 text-xl font-bold">{isEdit ? `Modifier : ${target.name}` : 'Créer un utilisateur'}</h2>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="user-name" className="text-[13px] font-semibold text-encre">Nom complet *</label>
          <input id="user-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom et prénom"
            className="h-12 rounded-field border border-bordure-douce px-4 text-[15px]" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="user-phone" className="text-[13px] font-semibold text-encre">Téléphone</label>
          <input id="user-phone" type="tel" inputMode="numeric" maxLength={14} value={fmtPhone(phone)} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="01 97 00 00 01"
            className="h-12 rounded-field border border-bordure-douce px-4 text-[15px]" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="user-email" className="text-[13px] font-semibold text-encre">E-mail</label>
          <input id="user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.com"
            className="h-12 rounded-field border border-bordure-douce px-4 text-[15px]" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-encre">Rôle</span>
          <div className="flex flex-col gap-2">
            {ROLES.map((r) => (
              <label key={r} className="flex items-center gap-3 text-[15px]">
                <input type="radio" name="user-form-role" checked={role === r} className="h-5 w-5 accent-piment"
                  onChange={() => setRole(r)} />
                {ROLE_FR[r]}
              </label>
            ))}
          </div>
        </div>
        {!isEdit && password && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-encre">Mot de passe généré</span>
            <div className="flex h-12 items-center rounded-field border border-bordure-douce bg-sable/40 px-4 text-[15px] font-mono select-all">
              {password}
            </div>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className={btn.secondary} onClick={onClose}>Annuler</button>
        <button type="button" className={btn.primary} disabled={!valid || busy} onClick={handleSubmit}>
          {isEdit ? 'Enregistrer' : 'Créer l\'utilisateur'}
        </button>
      </div>
    </Sheet>
  );
}
