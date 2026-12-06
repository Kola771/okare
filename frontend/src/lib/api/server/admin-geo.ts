/**
 * Pays, villes et quartiers — branchés sur l'API NestJS :
 * GET /admin/geography (vue composée) · POST /countries · POST /cities · PATCH /cities/:id ·
 * POST /neighborhoods · PATCH /neighborhoods/:id · DELETE /neighborhoods/:id.
 */
import 'server-only';
import { api } from './http';

export interface GeoCountryRow { id: string; code: string; name: string; currency: string; timezone: string; active: boolean }
export interface GeoCityRow { id: string; countryId: string; name: string; active: boolean; zones: number; neighborhoods: number; points: number }
export interface GeoNeighborhoodRow { id: string; name: string; aliases: string[]; zoneId: string; zoneName: string; cityId: string; points: number }
export interface Geography { countries: GeoCountryRow[]; cities: GeoCityRow[]; zones: { id: string; name: string; cityId: string }[]; neighborhoods: GeoNeighborhoodRow[] }

export function getGeography(): Promise<Geography> {
  return api<Geography>('/admin/geography');
}

export function createCountry(input: { code: string; name: string; currency: string; timezone: string }): Promise<{ id: string }> {
  return api<{ id: string }>('/countries', { method: 'POST', body: { code: input.code.trim().toUpperCase(), name: input.name.trim(), currency: input.currency.trim().toUpperCase() || 'XOF', timezone: input.timezone.trim() || 'Africa/Porto-Novo', phoneRegex: '' } });
}

export function updateCountry(id: string, input: { code?: string; name?: string; currency?: string; timezone?: string }): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/countries/${id}`, { method: 'PATCH', body: input }).then(() => ({ ok: true as const }));
}

export function deleteCountry(id: string): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/countries/${id}`, { method: 'DELETE' }).then(() => ({ ok: true as const }));
}

export function createCity(input: { countryId: string; name: string }): Promise<{ id: string }> {
  const name = input.name.trim();
  const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return api<{ id: string }>('/cities', { method: 'POST', body: { countryId: input.countryId, name, slug } });
}

export function updateCity(id: string, input: { name?: string; isActive?: boolean }): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/cities/${id}`, { method: 'PATCH', body: input }).then(() => ({ ok: true as const }));
}

export function setCityActive(cityId: string, active: boolean): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/cities/${cityId}`, { method: 'PATCH', body: { isActive: active } }).then(() => ({ ok: true as const }));
}

export function deleteCity(id: string): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/cities/${id}`, { method: 'DELETE' }).then(() => ({ ok: true as const }));
}

export function saveNeighborhood(input: { id?: string; name: string; zoneId: string; aliases: string }): Promise<{ id: string }> {
  const aliases = input.aliases.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (input.id) {
    return api<Record<string, unknown>>(`/neighborhoods/${input.id}`, { method: 'PATCH', body: { name: input.name.trim(), zoneId: input.zoneId, aliases } }).then(() => ({ id: input.id! }));
  }
  return api<{ id: string }>('/neighborhoods', { method: 'POST', body: { name: input.name.trim(), zoneId: input.zoneId, aliases } });
}

export function deleteNeighborhood(id: string): Promise<{ ok: true }> {
  return api<Record<string, unknown>>(`/neighborhoods/${id}`, { method: 'DELETE' }).then(() => ({ ok: true as const }));
}
