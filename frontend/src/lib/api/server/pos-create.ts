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
import { db } from '@/mocks';
import { distanceM } from './mock/views';
import { simulate } from './mock/runtime';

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
  openingHours: OpeningHours;
  servesOnSite: boolean;
  servesTakeaway: boolean;
  delivers: boolean;
  acceptsMomo: boolean;
  consent: boolean;
  facadePhoto?: string | null;
  otherPhotos?: string[];
  byTeam?: boolean;
}

interface ZoneRow { id: string; name: string; code: string; boundaryGeoJson: Record<string, unknown> | null }

function findZone(zones: ZoneRow[], lat: number, lng: number): ZoneRow | undefined {
  for (const z of zones) {
    const geo = z.boundaryGeoJson;
    if (!geo) continue;
    const coords = (geo as { coordinates?: number[][][][] }).coordinates?.[0]?.[0];
    if (!coords?.length) continue;
    const xs = coords.map((p) => p[0]);
    const ys = coords.map((p) => p[1]);
    if (lng >= Math.min(...xs) && lng <= Math.max(...xs) && lat >= Math.min(...ys) && lat <= Math.max(...ys)) return z;
  }
  return zones[0];
}

function generateQr(): string {
  const a = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  return Array.from({ length: 6 }, () => a[Math.floor(Math.random() * a.length)]).join('');
}

/** Points proches (< 50 m) au nom proche ou au même WhatsApp. */
export function checkDuplicates(input: { name: string; lat: number; lng: number; whatsappPhone: string }): Promise<string[]> {
  return simulate(() => db.pointsOfSale.filter((p) => !p.deletedAt && (p.whatsappPhone === input.whatsappPhone
    || (distanceM(p.location, input) < 50 && slugify(p.name).includes(slugify(input.name).slice(0, 6))))).map((p) => p.name));
}

interface PosCreated { id: string; slug: string }

export async function createPos(input: NewPosInput): Promise<PosCreated> {
  const me = await loadSession();
  if (!me) throw new ApiError(ERR.UNAUTHENTICATED, 'Connecte-toi pour continuer.', 401);
  if (!input.consent) throw new ApiError(ERR.VALIDATION, "Coche l'accord du vendeur pour publier.", 400, { consent: 'Obligatoire.' });
  if (input.name.trim().length < 2) throw new ApiError(ERR.VALIDATION, 'Nom trop court.', 400, { name: '2 caractères au moins.' });
  if (!input.vendorId) throw new ApiError(ERR.VALIDATION, 'Vendeur obligatoire.', 400);

  const zones = await api<ZoneRow[]>('/zones', { query: { _t: Date.now() } });
  const zone = findZone(zones, input.lat, input.lng);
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
      qrCode: generateQr(),
      zoneId: zone.id,
      locationLat: input.lat,
      locationLng: input.lng,
      locationAccuracyM: input.accuracyM ?? null,
      hasPublicPlace: input.hasPublicPlace,
      landmark: input.landmark || null,
      whatsappPhone: input.whatsappPhone,
      openingHours: input.openingHours,
      servesOnSite: input.servesOnSite,
      servesTakeaway: input.servesTakeaway,
      delivers: input.delivers,
      acceptsMomo: input.acceptsMomo,
      acceptsCash: true,
      consentAt: now,
      consentById: me.id,
    },
  });

  if (input.facadePhoto) {
    try { await apiUpload(`/media/upload/POS/${pos.id}`, input.facadePhoto, `facade-${slug}.jpg`); } catch (e) { console.error('[pos] facade upload', e); }
  }
  for (const [i, photo] of (input.otherPhotos ?? []).slice(0, 5).entries()) {
    try { await apiUpload(`/media/upload/POS/${pos.id}`, photo, `${slug}-${i + 1}.jpg`); } catch (e) { console.error('[pos] photo upload', e); }
  }

  return { id: pos.id, slug: pos.slug ?? slug };
}
