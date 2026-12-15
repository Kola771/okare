/**
 * Médiathèque (DB11) et photos des points — GET /media · DELETE /media/:id ·
 * POST /media/upload/:ownerType/:ownerId. Basé sur l'API NestJS.
 */
import 'server-only';
import { db } from '@/mocks';
import type { MediaKind, MockMedia } from '@/mocks/media';
import { ApiError, ERR } from '../errors';
import { api, apiUpload } from './http';
import { assertPos, audit } from './mock/manage';
import { newId } from './mock/runtime';
import { requireTeam } from './mock/team';

const UPLOAD_ROOT = (process.env.OKARE_API_URL ?? '').replace(/\/api\/v1\/?$/, '') + '/uploads';
interface MediaApiRow { id: string; ownerType: string; ownerId: string; variants: Record<string, string>; status: string; rejectionReason: string | null; createdAt: string; /** Photo de l'entrée d'un point. */ isCover?: boolean }

export type MediaState = 'READY' | 'PROCESSING' | 'REJECTED';

export interface MediaRow {
  id: string;
  ownerType: string;
  ownerId: string;
  ownerName: string | null;
  src: string | null;
  srcLarge: string | null;
  status: MediaState;
  createdAt: string;
  rejectionReason: string | null;
}

export interface MediaLibrary {
  stats: { total: number; ready: number; rejected: number };
  items: MediaRow[];
}

interface PosMinRow { id: string; name: string }
interface DishMinRow { id: string; posId: string }

export async function getMediaLibrary(): Promise<MediaLibrary> {
  const [all, posList, dishList] = await Promise.all([
    api<MediaApiRow[]>('/media'),
    api<PosMinRow[]>('/points-of-sale').catch(() => [] as PosMinRow[]),
    api<DishMinRow[]>('/dishes').catch(() => [] as DishMinRow[]),
  ]);
  const posMap = new Map(posList.map((p) => [p.id, p.name]));
  const dishPosMap = new Map(dishList.map((d) => [d.id, d.posId]));

  function resolveOwnerName(m: MediaApiRow): string | null {
    if (m.ownerType === 'POS') return posMap.get(m.ownerId) ?? null;
    if (m.ownerType === 'DISH') {
      const posId = dishPosMap.get(m.ownerId);
      return posId ? posMap.get(posId) ?? null : null;
    }
    return null;
  }

  const items: MediaRow[] = all.map((m) => ({
    id: m.id,
    ownerType: m.ownerType,
    ownerId: m.ownerId,
    ownerName: resolveOwnerName(m),
    src: m.variants?.medium ? `${UPLOAD_ROOT}/${m.variants.medium}` : null,
    srcLarge: m.variants?.large ? `${UPLOAD_ROOT}/${m.variants.large}` : null,
    status: m.status as MediaState,
    createdAt: m.createdAt,
    rejectionReason: m.rejectionReason,
  }));
  return {
    stats: {
      total: items.length,
      ready: items.filter((m) => m.status === 'READY').length,
      rejected: items.filter((m) => m.status === 'REJECTED').length,
    },
    items,
  };
}

export async function deleteMedia(id: string): Promise<{ ok: true }> {
  await api(`/media/${id}`, { method: 'DELETE' });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Fonctions mock conservées pour le registre (non appelées par l'UI) */
/* ------------------------------------------------------------------ */

function find(id: string) {
  const m = db.media.find((x) => x.id === id && !x.deletedAt);
  if (!m) throw new ApiError(ERR.NOT_FOUND, 'Photo introuvable.', 404);
  return m;
}

export function reviewMedia(id: string, decision: 'approve' | 'reject', reason?: string): Promise<{ ok: true }> {
  const { simulate } = require('./mock/runtime');
  return simulate(() => {
    const { user } = requireTeam('media.read');
    const m = find(id);
    if (decision === 'reject' && !reason?.trim()) throw new ApiError(ERR.VALIDATION, 'Indique le motif du refus.', 400);
    Object.assign(m, decision === 'approve' ? { status: 'READY', review: 'DONE', rejectionReason: null } : { status: 'REJECTED', review: 'DONE', rejectionReason: reason!.trim() });
    audit(user, `media.${decision}`, 'Media', m.id, null, { reason });
    return { ok: true as const };
  });
}

export function assignMedia(id: string, posId: string, kind: 'FACADE' | 'OTHER'): Promise<{ ok: true }> {
  const { simulate } = require('./mock/runtime');
  return simulate(() => {
    const { user } = requireTeam('media.read');
    const m = find(id);
    const { pos } = assertPos(posId, 'pos.update');
    Object.assign(m, { ownerType: 'POS', ownerId: pos.id, kind, review: 'DONE', status: m.status === 'PROCESSING' ? 'READY' : m.status });
    if (kind === 'FACADE') pos.coverMediaId = m.id;
    audit(user, 'media.assign', 'Media', m.id, null, { posId: pos.id, kind });
    return { ok: true as const };
  });
}

/* ------------------------------------------------------------------ */
/* API réelle — photos d'un point de vente                            */
/* ------------------------------------------------------------------ */

export async function addPosPhoto(posId: string, kind: 'FACADE' | 'OTHER', dataUrl: string, fileName = 'photo.jpg', _byTeam = false): Promise<{ id: string; review: boolean }> {
  const result = await apiUpload<{ id: string }>(`/media/upload/POS/${posId}${kind === 'FACADE' ? '?cover=1' : ''}`, dataUrl, fileName);
  return { id: result.id, review: false };
}

export function storePhoto(posId: string, kind: 'FACADE' | 'OTHER', dataUrl: string, fileName: string, userId: string, trusted: boolean) {
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) throw new ApiError(ERR.VALIDATION, 'Format de photo non reconnu.', 400);
  const sizeKb = Math.round((dataUrl.length * 3) / 4 / 1024);
  if (sizeKb > 2500) throw new ApiError(ERR.VALIDATION, 'Photo trop lourde (2,5 Mo au plus).', 400);
  const m: MockMedia = {
    id: newId(), ownerType: 'POS', ownerId: posId, sortOrder: 0, originalKey: `uploads/${fileName}`, variants: { card: dataUrl, full: dataUrl },
    width: null, height: null, status: 'READY', rejectionReason: null, uploadedById: userId, createdAt: new Date().toISOString(), deletedAt: null,
    fileName, kind, review: trusted ? 'DONE' : 'PENDING', source: 'UPLOAD', sizeKb,
  };
  db.media.push(m);
  const pos = db.pointsOfSale.find((p) => p.id === posId);
  if (pos && kind === 'FACADE') pos.coverMediaId = m.id;
  return { id: m.id, review: !trusted };
}

export function coverOf(posId: string): { src: string; pending: boolean } | null {
  const pos = db.pointsOfSale.find((p) => p.id === posId);
  const m = db.media.find((x) => x.id === pos?.coverMediaId && !x.deletedAt && x.status === 'READY');
  return m?.variants.card ? { src: m.variants.card, pending: m.review === 'PENDING' } : null;
}

export async function getPosCover(posId: string): Promise<{ src: string; pending: boolean } | null> {
  const photos = await api<MediaApiRow[]>(`/media/owner/POS/${posId}`).catch(() => []);
  const cover = photos.find((m) => m.isCover && m.status === 'READY');
  if (!cover?.variants?.medium) return null;
  return { src: `${UPLOAD_ROOT}/${cover.variants.medium}`, pending: false };
}

export async function removePosCover(posId: string): Promise<{ ok: true }> {
  const photos = await api<MediaApiRow[]>(`/media/owner/POS/${posId}`).catch(() => []);
  const cover = photos.find((m) => m.isCover && m.status === 'READY');
  if (cover) await api(`/media/${cover.id}`, { method: 'DELETE' });
  return { ok: true };
}

export interface PosPhoto { id: string; src: string; isCover: boolean }

export async function getPosPhotos(posId: string): Promise<PosPhoto[]> {
  const photos = await api<MediaApiRow[]>(`/media/owner/POS/${posId}`).catch(() => []);
  return photos
    .filter((m) => m.status === 'READY' && m.variants?.medium)
    .map((m) => ({ id: m.id, src: `${UPLOAD_ROOT}/${m.variants.medium}`, isCover: !!m.isCover }));
}

export async function removePosPhoto(mediaId: string): Promise<{ ok: true }> {
  await api(`/media/${mediaId}`, { method: 'DELETE' });
  return { ok: true };
}
