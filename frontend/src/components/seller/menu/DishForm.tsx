'use client';

/** Publier / modifier un plat — écran 8 (et panneau « Modifier le plat » de VD3). Publié tout de suite. */
import { Camera, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { dishAction, errorMessage, getDishCategories, getMenu, isApiError, removeDishPhoto, saveDish, uploadDishPhoto, type MenuDish } from '@/lib/api';
import { btn, PageHead, Panel } from '@/components/admin/AdminParts';
import { useApi } from '@/components/admin/useApi';
import { useToast } from '@/components/providers/ToastProvider';
import { Switch, TextField } from '@/components/ui/Fields';
import { DishImage } from '@/components/ui/DishImage';
import { ErrorState, LoadingList } from '@/components/ui/States';
import { compressImage } from '@/lib/image/compress';
import { MEAL_MOMENTS, MEAL_MOMENT_LABEL, type MealMoment } from '@/shared/enums';

function DishPhoto({ illustrationKey, photo, onPhoto }: { illustrationKey: string | null; photo: string | null; onPhoto: (v: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const result = await compressImage(file);
      onPhoto(result.dataUrl);
    } catch { /* ignore */ } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="flex items-center gap-4">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Photo du plat" className="h-24 w-32 rounded-2xl object-cover" />
          <div className="flex gap-2">
            <button type="button" className={btn.secondary} onClick={() => fileRef.current?.click()} disabled={busy}>
              <Camera size={16} /> Changer</button>
            <button type="button" className={`${btn.secondary} text-erreur`} onClick={() => onPhoto(null)}>
              <X size={16} /> Retirer</button>
          </div>
        </>
      ) : (
        <>
          <span className="block h-24 w-32 overflow-hidden rounded-2xl"><DishImage illustrationKey={illustrationKey} alt="" /></span>
          <button type="button" className={btn.secondary} onClick={() => fileRef.current?.click()} disabled={busy}>
            <Camera size={16} /> {busy ? 'Chargement…' : 'Changer la photo'}</button>
        </>
      )}
    </div>
  );
}

function Form({ posId, back, dish, categories }: { posId: string; back: string; dish: MenuDish | null; categories: { id: string; name: string; illustrationKey: string | null }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(dish?.name ?? '');
  const [price, setPrice] = useState(dish ? String(dish.priceXof) : '');
  const [moment, setMoment] = useState<MealMoment>(dish?.moment ?? 'LUNCH');
  const [categoryId, setCategoryId] = useState(dish?.categoryId ?? '');
  const [description, setDescription] = useState(dish?.description ?? '');
  const [special, setSpecial] = useState(dish?.isSpecial ?? false);
  const [available, setAvailable] = useState(!dish?.isSoldOut);
  const [photo, setPhoto] = useState<string | null>(dish?.photoUrl ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const key = categories.find((c) => c.id === categoryId)?.illustrationKey ?? dish?.illustrationKey ?? null;

  async function save() {
    setBusy(true);
    setErrors({});
    try {
      const isNewPhoto = photo?.startsWith('data:') ? photo : undefined;
      const photoRemoved = !photo && !!dish?.photoUrl;
      const { id } = await saveDish(posId, dish?.id ?? null, { name, priceXof: Number(price.replace(/\s/g, '')), moment, categoryId: categoryId || null,
        description, isSpecial: special, available });
      if (dish?.id && dish.photoUrl && (isNewPhoto || photoRemoved)) await removeDishPhoto(dish.id);
      if (isNewPhoto) await uploadDishPhoto(id, isNewPhoto);
      toast(dish ? 'Plat enregistré' : 'Plat publié', 'success');
      router.push(back);
    } catch (e) {
      if (isApiError(e) && e.details) setErrors(e.details as Record<string, string>);
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title={dish ? 'Modifier le plat' : 'Nouveau plat'} sub="Les clients voient le changement tout de suite." />
      <Panel>
        <DishPhoto illustrationKey={key} photo={photo} onPhoto={setPhoto} />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Nom du plat" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={60} />
          <TextField label="Prix (FCFA)" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} error={errors.priceXof} />
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-encre">Cat&eacute;gorie
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="min-h-[52px] rounded-[14px] border border-bordure-douce bg-surface px-3 text-base font-normal">
              <option value="">Autre</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-encre">Moment
            <select value={moment} onChange={(e) => setMoment(e.target.value as MealMoment)} className="min-h-[52px] rounded-[14px] border border-bordure-douce bg-surface px-3 text-base font-normal">
              {MEAL_MOMENTS.map((m) => <option key={m} value={m}>{MEAL_MOMENT_LABEL[m]}</option>)}
            </select></label>
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-encre">Description (facultative)
          <textarea value={description} onChange={(e) => setDescription(e.target.value.slice(0, 300))} rows={3}
            className="rounded-[14px] border border-bordure-douce p-3 text-base font-normal" placeholder="Ex. riz blanc, sauce arachide maison, poisson frit" /></label>
        <div className="flex flex-col divide-y divide-trait">
          <label className="flex min-h-12 items-center justify-between gap-3 text-[15px]">Plat du jour<Switch checked={special} onChange={setSpecial} label="Plat du jour" /></label>
          <label className="flex min-h-12 items-center justify-between gap-3 text-[15px]">Disponible maintenant<Switch checked={available} onChange={setAvailable} label="Disponible maintenant" /></label>
        </div>
      </Panel>
      <div className="flex flex-wrap justify-between gap-3">
        {dish ? (
          <button type="button" disabled={busy} className={`${btn.secondary} text-red-700`} onClick={async () => {
            await dishAction(posId, dish.id, 'delete').then(() => { toast('Plat supprimé', 'success'); router.push(back); }).catch((e) => toast(errorMessage(e), 'error'));
          }}><Trash2 size={16} /> Supprimer</button>
        ) : <span />}
        <button type="button" disabled={busy} onClick={save} className={`${btn.primary} min-w-40`}>{busy ? 'Enregistrement…' : dish ? 'Enregistrer' : 'Publier le plat'}</button>
      </div>
    </>
  );
}

export function DishFormScreen({ posId, dishId, back = `/seller/points/${posId}/menu` }: { posId: string; dishId: string | null; back?: string }) {
  const menu = useApi(() => getMenu(posId), [posId]);
  const cats = useApi(getDishCategories, []);
  if (menu.error) return <ErrorState message={menu.error} onRetry={menu.reload} />;
  if (menu.loading || cats.loading) return <LoadingList count={2} className="h-40" />;
  const dish = dishId ? menu.data?.find((d) => d.id === dishId) ?? null : null;
  if (dishId && !dish) return <ErrorState message="Ce plat n'existe plus." />;
  return <Form posId={posId} back={back} dish={dish} categories={cats.data ?? []} />;
}
