'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createCountry, deleteCountry, errorMessage, isApiError, updateCountry, type GeoCityRow, type GeoCountryRow } from '@/lib/api';
import { btn, PageHead } from '@/components/admin/AdminParts';
import { Card, Crumbs } from '@/components/admin/Card';
import { Field, inputCls } from '@/components/admin/Controls';
import { useToast } from '@/components/providers/ToastProvider';
import { Sheet } from '@/components/ui/Sheet';

type Form = { code: string; name: string; currency: string; timezone: string };
const empty: Form = { code: '', name: '', currency: 'XOF', timezone: 'Africa/Porto-Novo' };

export function CountriesScreen({ countries, cities }: { countries: GeoCountryRow[]; cities: GeoCityRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [v, setV] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [delTarget, setDelTarget] = useState<GeoCountryRow | null>(null);

  function openCreate() { setEditId(null); setV(empty); setOpen(true); }
  function openEdit(c: GeoCountryRow) { setEditId(c.id); setV({ code: c.code, name: c.name, currency: c.currency, timezone: c.timezone }); setOpen(true); }

  async function save() {
    setErrors({});
    try {
      if (editId) {
        await updateCountry(editId, v);
        toast('Pays modifié', 'success');
      } else {
        await createCountry(v);
        toast('Pays ajouté', 'success');
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      if (isApiError(e) && e.details) setErrors(e.details as Record<string, string>);
      toast(errorMessage(e), 'error');
    }
  }

  async function confirmDelete() {
    if (!delTarget) return;
    try {
      await deleteCountry(delTarget.id);
      toast('Pays supprimé', 'success');
      setDelTarget(null);
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Administration', ['Zones et carte', '/dashboard/zones'], 'Pays, villes et quartiers']} />
        <PageHead title="Pays, villes et quartiers"
          sub="Chaque quartier appartient à une zone. Les clients cherchent par quartier ; les zones servent aux pubs et aux agents."
          actions={<button type="button" className={btn.primary} onClick={openCreate}>+ Ajouter un pays</button>} />
      </div>
      <Card title="Pays" flush>
        {countries.map((c) => {
          const cityCount = cities.filter((x) => x.countryId === c.id).length;
          return (
            <div key={c.id} className="border-t border-trait px-5 py-3 hover:bg-surface-inset">
              <div className="flex items-center justify-between gap-3">
                <Link href={`/dashboard/geography/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="shrink-0 rounded-md bg-argile px-2 py-1 text-xs font-bold">{c.code}</span>
                  <span className="min-w-0">
                    <b className="block truncate">{c.name}</b>
                    <span className="text-xs text-ardoise">{c.currency} · {c.timezone}</span>
                  </span>
                </Link>
                <span className="hidden shrink-0 items-center gap-4 sm:flex">
                  <button type="button" className="text-[13px] font-semibold text-piment underline" onClick={() => openEdit(c)}>Modifier</button>
                  <button type="button" className="text-[13px] font-semibold text-erreur underline" onClick={() => setDelTarget(c)}>Supprimer</button>
                  <span className="text-[13px] text-ardoise">{cityCount} ville{cityCount !== 1 ? 's' : ''}</span>
                </span>
              </div>
              <div className="mt-2 flex items-center gap-4 pl-10 sm:hidden">
                <span className="text-[13px] text-ardoise">{cityCount} ville{cityCount !== 1 ? 's' : ''}</span>
                <button type="button" className="text-[13px] font-semibold text-piment underline" onClick={() => openEdit(c)}>Modifier</button>
                <button type="button" className="text-[13px] font-semibold text-erreur underline" onClick={() => setDelTarget(c)}>Supprimer</button>
              </div>
            </div>
          );
        })}
        {!countries.length && <p className="m-0 border-t border-trait px-5 py-4 text-sm text-ardoise">Aucun pays enregistré.</p>}
      </Card>

      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="country-form">
        <h2 id="country-form" className="m-0 text-xl font-bold">{editId ? 'Modifier le pays' : 'Nouveau pays'}</h2>
        <Field label="Code (2 lettres)" error={errors.code}><input className={inputCls} maxLength={2} value={v.code} placeholder="TG" onChange={(e) => setV({ ...v, code: e.target.value })} /></Field>
        <Field label="Nom" error={errors.name}><input className={inputCls} value={v.name} placeholder="Togo" onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
        <Field label="Monnaie"><input className={inputCls} value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })} /></Field>
        <Field label="Fuseau horaire"><input className={inputCls} value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })} /></Field>
        <button type="button" className={btn.primary} onClick={save}>{editId ? 'Enregistrer' : 'Ajouter'}</button>
      </Sheet>

      <Sheet open={!!delTarget} onClose={() => setDelTarget(null)} labelledBy="del-country" maxWidth="lg:max-w-[420px]">
        <h2 id="del-country" className="m-0 text-xl font-bold">Supprimer le pays</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Tu es sur le point de supprimer <b>{delTarget?.name}</b> et toutes ses villes. Cette action est irréversible.
        </p>
        <div className="flex justify-end gap-3">
          <button type="button" className={btn.secondary} onClick={() => setDelTarget(null)}>Annuler</button>
          <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-erreur px-4 text-sm font-bold text-white" onClick={confirmDelete}>
            Supprimer définitivement
          </button>
        </div>
      </Sheet>
    </>
  );
}
