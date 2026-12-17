/**
 * Création d'un point de vente — POST /points-of-sale (API NestJS).
 * Publie immédiatement. Photos uploadées via POST /media/upload/POS/:id.
 */
import 'server-only';
import { slugify } from '@/shared/format';
import type { PosType } from '@/shared/enums';
import type { OpeningHours } from '@/shared/types';
import { ApiError, ERR } from '../errors';
import { api, apiUpload, loadSession } from './http';

export interface NewPosInput {
  vendorId?: string;
  contactName: string;
  contactPhone: string;
  name: string;
  type: PosType;
  lat: number;
  lng: number;
  accuracyM?: number;
  landmark: string;
  hasPublicPlace: boolean;
  whatsappPhone: string;
  callPhone?: string | null;
  openingHours: OpeningHours;
  servesOnSite: boolean;
  servesTakeaway: boolean;
  delivers: boolean;
  acceptsMomo: boolean;
  consent: boolean;
  facadePhoto?: string | null;
  otherPhotos?: string[];
  byTeam?: boolean;
  zoneId?: string;
  neighborhoodId?: string | null;
}

interface ZoneRow { id: string; name: string; code: string; boundaryGeoJson: Record<string, unknown> | null }

function pointInPolygon(lat: number, lng: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const lngi = ring[i][0], lati = ring[i][1];
    const lngj = ring[j][0], latj = ring[j][1];
    if ((lati > lat) !== (latj > lat) && lng < ((lngj - lngi) * (lat - lati)) / (latj - lati) + lngi) {
      inside = !inside;
    }
  }
  return inside;
}

function findZone(zones: ZoneRow[], lat: number, lng: number): ZoneRow | undefined {
  for (const z of zones) {
    const geo = z.boundaryGeoJson;
    if (!geo) continue;
    const coords = (geo as { coordinates?: number[][][][] }).coordinates?.[0]?.[0];
    if (!coords?.length) continue;
    if (pointInPolygon(lat, lng, coords)) return z;
  }
  let best: ZoneRow | undefined;
  let bestDist = Infinity;
  for (const z of zones) {
    const geo = z.boundaryGeoJson;
    if (!geo) continue;
    const coords = (geo as { coordinates?: number[][][][] }).coordinates?.[0]?.[0];
    if (!coords?.length) continue;
    const cx = coords.reduce((s, p) => s + p[0], 0) / coords.length;
    const cy = coords.reduce((s, p) => s + p[1], 0) / coords.length;
    const d = (lng - cx) ** 2 + (lat - cy) ** 2;
    if (d < bestDist) { bestDist = d; best = z; }
  }
  return best ?? zones[0];
}

/** Points proches (< 50 m) au nom proche, ou au même WhatsApp. */
export const checkDuplicates = (input: { name: string; lat: number; lng: number; whatsappPhone: string }): Promise<string[]> =>
  api<string[]>('/points-of-sale/check-duplicates', {
    method: 'POST',
    body: { name: input.name, lat: input.lat, lng: input.lng, whatsappPhone: input.whatsappPhone || undefined },
  });

export interface NameCheck { ok: boolean; field: 'name' | 'zoneId' | null; message: string | null }

/** Nom utilisable ? Sans zone (étape 1) : pris par un autre vendeur ? Avec zone (étape 2) : déjà pris dans cette zone ? */
export const checkPosName = (input: { name: string; zoneId?: string; vendorId?: string }): Promise<NameCheck> =>
  api<NameCheck>('/points-of-sale/check-name', { method: 'POST', body: { name: input.name.trim(), zoneId: input.zoneId, vendorId: input.vendorId } });

interface PosCreated { id: string; slug: string; warnings?: string[] }

export async function createPos(input: NewPosInput): Promise<PosCreated> {
  const me = await loadSession();
  if (!me) throw new ApiError(ERR.UNAUTHENTICATED, 'Connecte-toi pour continuer.', 401);
  if (!input.consent) throw new ApiError(ERR.VALIDATION, "Coche l'accord du vendeur pour publier.", 400, { consent: 'Obligatoire.' });
  if (input.name.trim().length < 2) throw new ApiError(ERR.VALIDATION, 'Nom trop court.', 400, { name: '2 caractères au moins.' });
  // Pour un vendeur, l'API retrouve sa fiche à partir de son compte.
  if (!input.vendorId && me.role !== 'VENDOR') throw new ApiError(ERR.VALIDATION, 'Vendeur obligatoire.', 400);

  const zones = await api<ZoneRow[]>('/zones', { query: { _t: Date.now() } });
  const zone = (input.zoneId ? zones.find((z) => z.id === input.zoneId) : undefined) ?? findZone(zones, input.lat, input.lng);
  if (!zone) throw new ApiError('POS_OUTSIDE_ZONES', "Aucune zone configurée. Crée une zone d'abord.", 400);

  const slug = slugify(input.name);
  const now = new Date().toISOString();

  const pos = await api<PosCreated>('/points-of-sale', {
    method: 'POST',
    body: {
      vendorId: input.vendorId,
      slug,
      name: input.name.trim(),
      type: input.type,
      zoneId: zone.id,
      neighborhoodId: input.neighborhoodId ?? null,
      locationLat: input.lat,
      locationLng: input.lng,
      locationAccuracyM: input.accuracyM ?? null,
      hasPublicPlace: input.hasPublicPlace,
      landmark: input.landmark || null,
      whatsappPhone: input.whatsappPhone,
      callPhone: input.callPhone || null,
      openingHours: input.openingHours,
      servesOnSite: input.servesOnSite,
      servesTakeaway: input.servesTakeaway,
      delivers: input.delivers,
      acceptsMomo: input.acceptsMomo,
      acceptsCash: true,
      consentAt: now,
    },
  });

  const warnings: string[] = [];
  if (input.facadePhoto) {
    try { await apiUpload(`/media/upload/POS/${pos.id}?cover=1`, input.facadePhoto, `facade-${slug}.jpg`); } catch (e) { console.error('[pos] facade upload', e); warnings.push('La photo de façade n\'a pas pu être envoyée.'); }
  }
  for (const [i, photo] of (input.otherPhotos ?? []).slice(0, 5).entries()) {
    try { await apiUpload(`/media/upload/POS/${pos.id}`, photo, `${slug}-${i + 1}.jpg`); } catch (e) { console.error('[pos] photo upload', e); warnings.push(`La photo ${i + 1} n'a pas pu être envoyée.`); }
  }

  return { id: pos.id, slug: pos.slug ?? slug, warnings: warnings.length ? warnings : undefined };
}
