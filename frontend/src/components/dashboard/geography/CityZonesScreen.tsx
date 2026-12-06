'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createZone, errorMessage, isApiError, type AdminZoneRow, type GeoCityRow, type GeoCountryRow, type PriceGridRow } from '@/lib/api';
import { btn, PageHead } from '@/components/admin/AdminParts';
import { Card, Crumbs } from '@/components/admin/Card';
import { Field, inputCls } from '@/components/admin/Controls';
import { useToast } from '@/components/providers/ToastProvider';
import { Sheet } from '@/components/ui/Sheet';
import { DrawZoneButton, ZonesMapLazy } from '@/components/dashboard/zones/ZoneClient';
import { PriceGridCard } from '@/components/dashboard/zones/PriceGridCard';
import { CategoryPicker, ZonesTable } from '@/components/dashboard/zones/ZonesTable';

export function CityZonesScreen({ country, city, zones, grid }: {
  country: GeoCountryRow; city: GeoCityRow; zones: AdminZoneRow[]; grid: PriceGridRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const cityZones = zones.filter((z) => z.cityId === city.id);
  const mapZones = cityZones.filter((z) => z.center).map((z) => ({ id: z.id, name: z.name, center: z.center!, category: z.category }));
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: '', category: 'B' as 'A' | 'B' | 'C', slots: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function save() {
    setErrors({});
    try {
      await createZone({ name: v.name, cityId: city.id, category: v.category, slots: v.slots ? Number(v.slots) : null });
      toast('Zone créée', 'success');
      setOpen(false);
      setV({ name: '', category: 'B', slots: '' });
      router.refresh();
    } catch (e) {
      if (isApiError(e) && e.details) setErrors(e.details as Record<string, string>);
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Crumbs items={['Administration', ['Pays', '/dashboard/geography'], [country.name, `/dashboard/geography/${country.id}`], `${city.name} — Zones`]} />
        <PageHead title={`${city.name} — Zones, tarifs et places`}
          sub="Dessine les zones, classe-les en catégorie A, B ou C, fixe les prix et le nombre de places par jour."
          actions={<div className="flex gap-3">
            <Link href={`/dashboard/geography/${country.id}/${city.id}/neighborhoods`} className={btn.secondary}>Quartiers</Link>
            <button type="button" className={btn.primary} onClick={() => setOpen(true)}>+ Nouvelle zone</button>
          </div>} />
      </div>
      <div className="grid gap-5 items-start xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card title={`Carte des zones · ${city.name}`} right={<DrawZoneButton />}>
          <div className="relative z-0 h-[306px] overflow-hidden rounded-xl bg-argile">
            <ZonesMapLazy zones={mapZones} center={mapZones[0]?.center} />
          </div>
        </Card>
        <Card title="Zones" flush>
          <ZonesTable zones={cityZones} canEdit />
        </Card>
      </div>
      <PriceGridCard rows={grid} canEdit />

      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="new-zone-title">
        <h2 id="new-zone-title" className="m-0 text-xl font-bold">Nouvelle zone</h2>
        <Field label="Nom de la zone" error={errors.name}>
          <input className={inputCls} value={v.name} placeholder="Ex. Zogbo" onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field label="Catégorie"><CategoryPicker value={v.category} onChange={(category) => setV({ ...v, category })} /></Field>
        <Field label="Places de pub par jour (vide = valeur de la catégorie)">
          <input className={inputCls} inputMode="numeric" value={v.slots} onChange={(e) => setV({ ...v, slots: e.target.value.replace(/\D/g, '') })} />
        </Field>
        <button type="button" className={btn.primary} onClick={save}>Créer la zone</button>
      </Sheet>
    </>
  );
}
