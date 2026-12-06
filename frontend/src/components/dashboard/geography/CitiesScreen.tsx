'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createCity, deleteCity, errorMessage, isApiError, setCityActive, updateCity, type Geography, type GeoCityRow, type GeoCountryRow } from '@/lib/api';
import { btn, PageHead, Pill } from '@/components/admin/AdminParts';
import { Card, Crumbs } from '@/components/admin/Card';
import { Field, inputCls, Toggle } from '@/components/admin/Controls';
import { useToast } from '@/components/providers/ToastProvider';
import { Sheet } from '@/components/ui/Sheet';

export function CitiesScreen({ country, geo }: { country: GeoCountryRow; geo: Geography }) {
  const router = useRouter();
  const toast = useToast();
  const cities = geo.cities.filter((c) => c.countryId === country.id);
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<GeoCityRow | null>(null);
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [delTarget, setDelTarget] = useState<GeoCityRow | null>(null);

  function openCreate() { setEditTarget(null); setName(''); setOpen(true); }
  function openEdit(c: GeoCityRow) { setEditTarget(c); setName(c.name); setOpen(true); }

  async function save() {
    setErrors({});
    try {
      if (editTarget) {
        await updateCity(editTarget.id, { name: name.trim() });
        toast('Ville modifiée', 'success');
      } else {
        await createCity({ countryId: country.id, name });
        toast('Ville ajoutée', 'success');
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
      await deleteCity(delTarget.id);
      toast('Ville supprimée', 'success');
      setDelTarget(null);
      router.refresh();
    } catch (e) { toast(errorMessage(e), 'error'); }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Administration', ['Zones et carte', '/dashboard/zones'], ['Pays', '/dashboard/geography'], `${country.name} — Villes`]} />
        <PageHead title={`${country.name} — Villes`} sub={`${country.code} · ${country.currency} · ${country.timezone}`}
          actions={<button type="button" className={btn.primary} onClick={openCreate}>+ Ajouter une ville</button>} />
      </div>
      <Card title="Villes" flush right={<span className="text-[13px] text-ardoise">{cities.length} ville{cities.length !== 1 ? 's' : ''}</span>}>
        {!cities.length && <p className="m-0 border-t border-trait px-5 py-4 text-sm text-ardoise">Aucune ville dans ce pays.</p>}
        {cities.map((c) => (
          <div key={c.id} className="border-t border-trait px-5 py-3 hover:bg-surface-inset">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/dashboard/geography/${country.id}/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="min-w-0">
                  <b className="block">{c.name}</b>
                  <span className="text-xs text-ardoise">{c.zones} zones · {c.neighborhoods} quartiers · {c.points} points de vente</span>
                </span>
              </Link>
              <span className="hidden shrink-0 items-center gap-4 sm:flex">
                <Pill tone={c.active ? 'ok' : 'neutral'}>{c.active ? 'Ouverte' : 'Fermée'}</Pill>
                <Toggle label={`Ville ${c.name} ouverte`} checked={c.active}
                  onChange={(on) => setCityActive(c.id, on).then(() => router.refresh()).catch((e) => toast(errorMessage(e), 'error'))} />
                <button type="button" className="text-[13px] font-semibold text-piment underline" onClick={() => openEdit(c)}>Modifier</button>
                <button type="button" className="text-[13px] font-semibold text-erreur underline" onClick={() => setDelTarget(c)}>Supprimer</button>
              </span>
            </div>
            <div className="mt-2 flex items-center gap-4 sm:hidden">
              <Pill tone={c.active ? 'ok' : 'neutral'}>{c.active ? 'Ouverte' : 'Fermée'}</Pill>
              <Toggle label={`Ville ${c.name} ouverte`} checked={c.active}
                onChange={(on) => setCityActive(c.id, on).then(() => router.refresh()).catch((e) => toast(errorMessage(e), 'error'))} />
              <button type="button" className="text-[13px] font-semibold text-piment underline" onClick={() => openEdit(c)}>Modifier</button>
              <button type="button" className="text-[13px] font-semibold text-erreur underline" onClick={() => setDelTarget(c)}>Supprimer</button>
            </div>
          </div>
        ))}
      </Card>

      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="city-form">
        <h2 id="city-form" className="m-0 text-xl font-bold">{editTarget ? `Modifier : ${editTarget.name}` : 'Nouvelle ville'}</h2>
        <Field label="Nom" error={errors.name}>
          <input className={inputCls} value={name} placeholder="Porto-Novo" onChange={(e) => setName(e.target.value)} />
        </Field>
        {!editTarget && <p className="m-0 text-xs text-ardoise">Les catégories A, B et C sont créées avec la ville.</p>}
        <button type="button" className={btn.primary} onClick={save}>{editTarget ? 'Enregistrer' : 'Ajouter'}</button>
      </Sheet>

      <Sheet open={!!delTarget} onClose={() => setDelTarget(null)} labelledBy="del-city" maxWidth="lg:max-w-[420px]">
        <h2 id="del-city" className="m-0 text-xl font-bold">Supprimer la ville</h2>
        <p className="m-0 text-[15px] text-ardoise">
          Tu es sur le point de supprimer <b>{delTarget?.name}</b> et toutes ses zones et quartiers. Cette action est irréversible.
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
