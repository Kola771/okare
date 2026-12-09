'use client';

import { Search, Store, User, UsersRound, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardSearch, type SearchResult } from '@/lib/api';

const ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Client', VENDOR: 'Vendeur', FIELD_AGENT: 'Agent', ADMIN: 'Admin', SUPER_ADMIN: 'Super-admin',
};

export function SearchPalette({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setOpen(true); }
      if (e.key === 'Escape') { setOpen(false); setQ(''); setResults(null); }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50); }, [open]);

  const search = useCallback((val: string) => {
    setQ(val);
    if (timer.current) clearTimeout(timer.current);
    if (val.trim().length < 2) { setResults(null); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try { setResults(await dashboardSearch(val)); } catch { /* ignore */ }
      finally { setLoading(false); }
    }, 300);
  }, []);

  const go = (href: string) => { setOpen(false); setQ(''); setResults(null); router.push(href); };
  const total = (results?.pos.length ?? 0) + (results?.vendors.length ?? 0) + (results?.users.length ?? 0);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="flex min-h-11 max-w-[560px] flex-[1_1_320px] items-center gap-2.5 rounded-xl border border-trait bg-surface px-3 text-left">
        <Search size={18} className="text-ardoise" />
        <span className="min-w-0 flex-1 text-sm text-pierre">{placeholder}</span>
        <span className="rounded-md border border-trait px-1.5 py-0.5 text-xs text-pierre">Ctrl K</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[900] flex items-start justify-center bg-black/40 pt-[12vh]" onClick={() => setOpen(false)}>
          <div className="mx-4 flex w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-trait bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2.5 border-b border-trait px-4 py-3">
              <Search size={18} className="shrink-0 text-ardoise" />
              <input ref={inputRef} value={q} onChange={(e) => search(e.target.value)} placeholder={placeholder}
                className="min-w-0 flex-1 border-0 bg-transparent text-sm outline-none" />
              {q && <button type="button" onClick={() => { setQ(''); setResults(null); }} className="text-ardoise"><X size={16} /></button>}
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {loading && <p className="px-4 py-6 text-center text-sm text-ardoise">Recherche en cours…</p>}
              {!loading && q.length >= 2 && total === 0 && <p className="px-4 py-6 text-center text-sm text-ardoise">Aucun résultat pour « {q} »</p>}
              {!loading && results?.pos.length ? (
                <Section title="POINTS DE VENTE">
                  {results.pos.map((p) => (
                    <Row key={p.id} icon={<Store size={16} className="text-piment" />} onClick={() => go(`/dashboard/points/${p.id}`)}>
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-xs text-ardoise">{p.type} · {p.zone}</div>
                    </Row>
                  ))}
                </Section>
              ) : null}
              {!loading && results?.vendors.length ? (
                <Section title="VENDEURS">
                  {results.vendors.map((v) => (
                    <Row key={v.id} icon={<UsersRound size={16} className="text-feuille" />} onClick={() => go(`/dashboard/vendors/${v.id}`)}>
                      <div className="font-semibold">{v.name}</div>
                      <div className="text-xs text-ardoise">{v.phone}</div>
                    </Row>
                  ))}
                </Section>
              ) : null}
              {!loading && results?.users.length ? (
                <Section title="UTILISATEURS">
                  {results.users.map((u) => (
                    <Row key={u.id} icon={<User size={16} className="text-ciel" />}>
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-xs text-ardoise">{ROLE_LABEL[u.role] ?? u.role} · {u.phone}</div>
                    </Row>
                  ))}
                </Section>
              ) : null}
              {!q && <p className="px-4 py-6 text-center text-sm text-ardoise">Tape au moins 2 caractères pour chercher.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-2 py-2">
      <div className="px-2 pb-1 text-[11px] font-bold tracking-[1px] text-pierre">{title}</div>
      {children}
    </div>
  );
}

function Row({ icon, onClick, children }: { icon: React.ReactNode; onClick?: () => void; children: React.ReactNode }) {
  const cls = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-argile";
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </button>
  ) : (
    <div className={cls}>
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
