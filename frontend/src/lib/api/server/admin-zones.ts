/**
 * Zones, tarifs et places (DB5) — branchés sur l'API NestJS :
 * GET /zones · POST /zones · PATCH /zones/:id · DELETE /zones/:id.
 * getPriceGrid et savePriceGrid restent sur données fictives en attendant.
 */
import 'server-only';
import { db } from '@/mocks';
import { POS_TYPES, type PosType } from '@/shared/enums';
import type { ZoneCategoryCode } from '@/shared/types';
import { ApiError, ERR } from '../errors';
import { api } from './http';
import { audit } from './mock/manage';
import { simulate } from './mock/runtime';
import { requireTeam } from './mock/team';

export interface AdminZoneRow {
  id: string; name: string; cityId: string; category: ZoneCategoryCode; neighborhoods: string[]; points: number; active: boolean;
  slots: number; center: { lat: number; lng: number } | null;
}

interface ZoneApiRow {
  id: string; name: string; code: string; cityId: string; isActive: boolean;
  dailySlotsOverride: number | null; boundaryGeoJson: Record<string, unknown> | null;
  category: { id: string; code: string; defaultDailySlots: number };
}

function centerOf(geo: Record<string, unknown> | null): { lat: number; lng: number } | null {
  if (!geo) return null;
  const coords = (geo as { coordinates?: number[][][][] }).coordinates;
  const ring = coords?.[0]?.[0];
  if (!ring?.length) return null;
  const pts = ring.slice(0, -1);
  if (!pts.length) return null;
  return { lng: pts.reduce((s, p) => s + p[0], 0) / pts.length, lat: pts.reduce((s, p) => s + p[1], 0) / pts.length };
}

export async function listZonesAdmin(): Promise<AdminZoneRow[]> {
  const [zones, geo] = await Promise.all([
    api<ZoneApiRow[]>('/zones', { query: { _t: Date.now() } }),
    api<{ neighborhoods: { zoneId: string; name: string }[]; countries: unknown[]; cities: unknown[]; zones: unknown[] }>('/admin/geography', { query: { _t: Date.now() } }),
  ]);
  const nbByZone = new Map<string, string[]>();
  for (const n of geo.neighborhoods) {
    const arr = nbByZone.get(n.zoneId) ?? [];
    arr.push(n.name);
    nbByZone.set(n.zoneId, arr);
  }
  return zones.map((z) => ({
    id: z.id, name: z.name, cityId: z.cityId, active: z.isActive,
    category: z.category.code as ZoneCategoryCode,
    slots: z.dailySlotsOverride ?? z.category.defaultDailySlots,
    center: centerOf(z.boundaryGeoJson),
    neighborhoods: nbByZone.get(z.id) ?? [],
    points: 0,
  }));
}

export function setZoneActive(zoneId: string, active: boolean): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/zones/${zoneId}`, { method: 'PATCH', body: { isActive: active } }).then(() => ({ ok: true as const }));
}

export interface ZoneInput { name: string; cityId: string; category: ZoneCategoryCode; slots: number | null }

interface ZoneCatApi { id: string; code: string; cityId: string; defaultDailySlots: number }

async function resolveCategoryId(cityId: string, code: ZoneCategoryCode): Promise<string> {
  const cats = await api<ZoneCatApi[]>(`/zone-categories?cityId=${cityId}`);
  const cat = cats.find((c) => c.code === code);
  if (!cat) throw new ApiError(ERR.VALIDATION, `Catégorie ${code} introuvable pour cette ville.`, 400);
  return cat.id;
}

export async function createZone(input: ZoneInput): Promise<{ id: string }> {
  const name = input.name.trim();
  const code = name.toUpperCase().normalize('NFD').replace(/[^A-Z0-9]+/g, '_');
  const categoryId = await resolveCategoryId(input.cityId, input.category);
  return api<{ id: string }>('/zones', { method: 'POST', body: { name, code, cityId: input.cityId, categoryId, dailySlotsOverride: input.slots } });
}

export function deleteZone(zoneId: string): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/zones/${zoneId}`, { method: 'DELETE' }).then(() => ({ ok: true as const }));
}

export async function updateZone(zoneId: string, patch: { name?: string; category?: ZoneCategoryCode; slots?: number | null }): Promise<{ ok: true }> {
  const body: Record<string, unknown> = {};
  if (patch.name) body.name = patch.name.trim();
  if (patch.slots !== undefined) body.dailySlotsOverride = patch.slots;
  if (patch.category) {
    const zones = await api<ZoneApiRow[]>(`/zones/${zoneId}`);
    const z = Array.isArray(zones) ? zones[0] : zones as unknown as ZoneApiRow;
    body.categoryId = await resolveCategoryId(z.cityId, patch.category);
  }
  return api<Record<string, unknown>>(`/zones/${zoneId}`, { method: 'PATCH', body }).then(() => ({ ok: true as const }));
}

export interface PriceGridRow { id: string; category: ZoneCategoryCode; posType: PosType; dayPriceXof: number }

export function getPriceGrid(): Promise<PriceGridRow[]> {
  return simulate(() => {
    requireTeam('geo.read');
    const catCode = (categoryId: string) => db.zoneCategories.find((c) => c.id === categoryId)!.code;
    const order = (r: { category: string; posType: PosType }) => r.category + POS_TYPES.indexOf(r.posType);
    return db.priceGrid.map((p) => ({ id: p.id, category: catCode(p.categoryId), posType: p.posType, dayPriceXof: p.dayPriceXof }))
      .sort((a, b) => order(a).localeCompare(order(b)));
  });
}

export function savePriceGrid(rows: { id: string; dayPriceXof: number }[]): Promise<{ ok: true }> {
  return simulate(() => {
    const { user } = requireTeam('pricing.manage');
    const catCode = (categoryId: string) => db.zoneCategories.find((c) => c.id === categoryId)!.code;
    for (const r of rows) {
      if (!Number.isInteger(r.dayPriceXof) || r.dayPriceXof < 0) throw new ApiError(ERR.VALIDATION, 'Prix invalide (nombre entier de francs).', 400);
    }
    for (const r of rows) {
      const p = db.priceGrid.find((x) => x.id === r.id);
      if (p && p.dayPriceXof !== r.dayPriceXof) {
        audit(user, 'pricing.update', 'PriceGrid', p.id, { dayPriceXof: p.dayPriceXof }, { dayPriceXof: r.dayPriceXof });
        Object.assign(p, { dayPriceXof: r.dayPriceXof, updatedById: user.id, updatedAt: new Date().toISOString() });
      }
    }
    return { ok: true as const };
  });
}
