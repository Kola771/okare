/**
 * Gestion d'un point de vente — mêmes routes pour le vendeur, l'agent de la zone et l'admin (21, 12.3, 12.4) :
 * GET /dishes/pos/:posId · POST /dishes · PATCH /dishes/:id · DELETE /dishes/:id
 * GET /daily-specials/pos/:posId/date/:date · POST /daily-specials · DELETE /daily-specials/:id
 * PUT /opening-hours · PUT/DELETE /day-status/:date
 */
import 'server-only';
import { db } from '@/mocks';
import { slugify } from '@/shared/format';
import { addDays, businessDate } from '@/shared/time';
import type { DishStatus, HolidayPolicy, MealMoment } from '@/shared/enums';
import type { OpeningHours, TimeRange } from '@/shared/types';
import type { DishInput, ManagedPos, MenuDish } from '../seller-dto';
import { ApiError, ERR } from '../errors';
import { api, apiUpload } from './http';
import { type FullPosApi, mapToManagedPos } from './admin-pos';
import { assertPos, audit, touchPos } from './mock/manage';
import { mockNow, newId, persist, simulate } from './mock/runtime';

const UPLOAD_ROOT = (process.env.OKARE_API_URL ?? '').replace(/\/api\/v1\/?$/, '') + '/uploads';

interface DishApi {
  id: string; posId: string; categoryId: string | null; slug: string; name: string;
  description: string | null; priceXof: number; moment: MealMoment; status: DishStatus;
  soldOutOn: string | null; sortOrder: number;
}
interface SpecialApi { id: string; posId: string; dishId: string; businessDate: string }
interface CatApi { id: string; illustrationKey: string | null }
interface MediaApi { id: string; ownerId: string; variants: Record<string, string>; status: string }

export async function getManagedPos(posId: string): Promise<ManagedPos> {
  const [p, dishes] = await Promise.all([
    api<FullPosApi>(`/points-of-sale/${posId}`, { query: { _t: Date.now() } }),
    api<{ id: string }[]>(`/dishes/pos/${posId}`).catch(() => []),
  ]);
  const managed = mapToManagedPos(p);
  managed.dishCount = dishes.length;
  return managed;
}

export async function getMenu(posId: string): Promise<MenuDish[]> {
  const today = businessDate(new Date());
  const yesterday = addDays(today, -1);
  const [dishes, todayS, yesterdayS, cats] = await Promise.all([
    api<DishApi[]>(`/dishes/pos/${posId}`),
    api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${today}`),
    api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${yesterday}`),
    api<CatApi[]>('/dish-categories'),
  ]);
  const catMap = new Map(cats.map((c) => [c.id, c.illustrationKey]));
  const specialIds = new Set(todayS.map((s) => s.dishId));
  const yesterdayIds = new Set(yesterdayS.map((s) => s.dishId));
  const photos = await Promise.all(dishes.map((d) => api<MediaApi[]>(`/media/owner/DISH/${d.id}`).catch(() => [])));
  const photoMap = new Map<string, string>();
  dishes.forEach((d, i) => {
    const m = photos[i]?.find((x) => x.status === 'READY');
    if (m?.variants?.medium) photoMap.set(d.id, `${UPLOAD_ROOT}/${m.variants.medium}`);
  });
  return dishes.map((d) => ({
    id: d.id, slug: d.slug, name: d.name, description: d.description, priceXof: d.priceXof,
    moment: d.moment, categoryId: d.categoryId, status: d.status,
    isSoldOut: d.soldOutOn === today,
    isSpecial: specialIds.has(d.id),
    specialYesterday: yesterdayIds.has(d.id),
    illustrationKey: d.categoryId ? catMap.get(d.categoryId) ?? null : null,
    photoUrl: photoMap.get(d.id) ?? null,
  }));
}

function validate(input: DishInput) {
  const details: Record<string, string> = {};
  if (input.name.trim().length < 2 || input.name.trim().length > 60) details.name = 'Entre 2 et 60 caracteres.';
  if (!Number.isInteger(input.priceXof) || input.priceXof < 1 || input.priceXof > 100_000) details.priceXof = 'Prix entre 1 et 100 000 F.';
  if ((input.description ?? '').length > 300) details.description = '300 caracteres au plus.';
  if (Object.keys(details).length) throw new ApiError(ERR.VALIDATION, Object.values(details)[0], 400, details);
}

export async function saveDish(posId: string, dishId: string | null, input: DishInput): Promise<{ id: string }> {
  validate(input);
  const slug = slugify(input.name);
  const today = businessDate(new Date());
  const base: Record<string, unknown> = {
    name: input.name.trim(), slug, priceXof: input.priceXof, moment: input.moment,
  };
  if (input.categoryId) base.categoryId = input.categoryId;
  if (input.description?.trim()) base.description = input.description.trim();
  let id: string;
  if (dishId) {
    const patch: Record<string, unknown> = { ...base };
    if (input.available === false) patch.soldOutOn = today;
    else if (input.available === true) patch.soldOutOn = null;
    const updated = await api<DishApi>(`/dishes/${dishId}`, { method: 'PATCH', body: patch });
    id = updated.id;
  } else {
    const create: Record<string, unknown> = { ...base, posId, status: 'PUBLISHED' };
    if (input.available === false) create.soldOutOn = today;
    const created = await api<DishApi>('/dishes', { method: 'POST', body: create });
    id = created.id;
  }
  if (input.isSpecial !== undefined) {
    const specials = await api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${today}`);
    const existing = specials.find((s) => s.dishId === id);
    if (input.isSpecial && !existing) {
      await api('/daily-specials', { method: 'POST', body: { posId, dishId: id, businessDate: today } });
    } else if (!input.isSpecial && existing) {
      await api(`/daily-specials/${existing.id}`, { method: 'DELETE' });
    }
  }
  return { id };
}

/** Upload photo d'un plat — appel séparé pour éviter de passer la data URL dans l'objet DishInput. */
export async function uploadDishPhoto(dishId: string, dataUrl: string): Promise<{ ok: true }> {
  await apiUpload(`/media/upload/DISH/${dishId}`, dataUrl, 'plat.jpg');
  return { ok: true };
}

/** Supprime la photo existante d'un plat (s'il y en a une). */
export async function removeDishPhoto(dishId: string): Promise<{ ok: true }> {
  const photos = await api<MediaApi[]>(`/media/owner/DISH/${dishId}`).catch(() => []);
  const existing = photos.find((m) => m.status === 'READY');
  if (existing) await api(`/media/${existing.id}`, { method: 'DELETE' });
  return { ok: true };
}

export type DishAction = 'publish' | 'hold' | 'sold-out' | 'back-in-stock' | 'delete' | 'special-on' | 'special-off';

export async function dishAction(posId: string, dishId: string, action: DishAction): Promise<{ ok: true }> {
  const today = businessDate(new Date());
  if (action === 'delete') {
    await api(`/dishes/${dishId}`, { method: 'DELETE' });
  } else if (action === 'publish' || action === 'hold') {
    await api(`/dishes/${dishId}`, { method: 'PATCH', body: { status: action === 'publish' ? 'PUBLISHED' : 'PENDING' } });
  } else if (action === 'sold-out') {
    await api(`/dishes/${dishId}`, { method: 'PATCH', body: { soldOutOn: today } });
  } else if (action === 'back-in-stock') {
    await api(`/dishes/${dishId}`, { method: 'PATCH', body: { soldOutOn: null } });
  } else if (action === 'special-on') {
    await api('/daily-specials', { method: 'POST', body: { posId, dishId, businessDate: today } });
  } else if (action === 'special-off') {
    const specials = await api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${today}`);
    const s = specials.find((x) => x.dishId === dishId);
    if (s) await api(`/daily-specials/${s.id}`, { method: 'DELETE' });
  }
  return { ok: true };
}

/** « Republier ceux d'hier » en un geste (27.1). */
export async function repeatYesterdaySpecials(posId: string): Promise<{ count: number }> {
  const today = businessDate(new Date());
  const yesterday = addDays(today, -1);
  const [todayS, yesterdayS] = await Promise.all([
    api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${today}`),
    api<SpecialApi[]>(`/daily-specials/pos/${posId}/date/${yesterday}`),
  ]);
  const alreadyIds = new Set(todayS.map((s) => s.dishId));
  let count = 0;
  for (const s of yesterdayS.slice(0, 3)) {
    if (!alreadyIds.has(s.dishId)) {
      await api('/daily-specials', { method: 'POST', body: { posId, dishId: s.dishId, businessDate: today } });
      count += 1;
    }
  }
  return { count };
}

export function markPricesChecked(posId: string): Promise<{ ok: true }> {
  return simulate(() => {
    const { user, pos } = assertPos(posId, 'pos.update');
    touchPos(pos, user, true);
    audit(user, 'pos.prices_checked', 'PointOfSale', pos.id, null, { pricesCheckedAt: pos.pricesCheckedAt });
    persist();
    return { ok: true as const };
  });
}

export function saveOpeningHours(posId: string, hours: OpeningHours, holidayPolicy: HolidayPolicy): Promise<{ ok: true }> {
  return simulate(() => {
    const { user, pos } = assertPos(posId, 'hours.manage');
    const before = { openingHours: pos.openingHours, holidayPolicy: pos.holidayPolicy };
    pos.openingHours = hours;
    pos.holidayPolicy = holidayPolicy;
    pos.hoursConfirmedAt = new Date().toISOString();
    touchPos(pos, user);
    audit(user, 'pos.hours', 'PointOfSale', pos.id, before, { openingHours: hours, holidayPolicy });
    persist();
    return { ok: true as const };
  });
}

/** « Fermé aujourd'hui » / « Horaires spéciaux » en un geste ; `null` retire l'exception du jour. */
export function setDayStatus(posId: string, status: { isClosed: boolean; ranges?: TimeRange[] } | null): Promise<{ ok: true }> {
  return simulate(() => {
    const { user, pos } = assertPos(posId, 'hours.manage');
    const today = businessDate(mockNow());
    db.posDayOverrides = db.posDayOverrides.filter((o) => !(o.posId === pos.id && o.businessDate === today));
    if (status) {
      db.posDayOverrides.push({ id: newId(), posId: pos.id, businessDate: today, isClosed: status.isClosed, ranges: status.ranges ?? null,
        reason: null, source: user.role === 'VENDOR' ? 'VENDOR' : 'TEAM', createdById: user.id, createdAt: new Date().toISOString() });
    }
    audit(user, 'pos.day_status', 'PointOfSale', pos.id, null, status);
    persist();
    return { ok: true as const };
  });
}
