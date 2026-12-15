/**
 * Gestion d'un point (15c, VD3-VD5, DB3) -- GET/PATCH/DELETE /points-of-sale/:id
 * GET /pos/:slug/reviews - POST /reviews/:id/reply. Memes gestes pour le vendeur, l'agent de la zone et l'admin.
 */
import 'server-only';
import { db, mockExtras } from '@/mocks';
import { normalizePhone } from '@/shared/format';
import type { PosType } from '@/shared/enums';
import { ApiError, ERR } from '../errors';
import { api } from './http';
import { type FullPosApi } from './admin-pos';
import { assertPos, audit } from './mock/manage';
import { simulate } from './mock/runtime';

export interface PosInfo {
  name: string; type: PosType; description: string | null; landmark: string | null; whatsappPhone: string; callPhone: string | null;
  hasPublicPlace: boolean; servesOnSite: boolean; servesTakeaway: boolean; delivers: boolean; acceptsCash: boolean; acceptsMomo: boolean;
  version: number; zoneName: string; neighborhood: string | null;
  locationLat?: number; locationLng?: number;
  zoneId?: string; neighborhoodId?: string | null;
}

export async function getPosInfo(posId: string): Promise<PosInfo> {
  const p = await api<FullPosApi>(`/points-of-sale/${posId}`, { query: { _t: Date.now() } });
  return {
    name: p.name, type: p.type, description: p.description, landmark: p.landmark,
    whatsappPhone: p.whatsappPhone, callPhone: p.callPhone, hasPublicPlace: p.hasPublicPlace,
    servesOnSite: p.servesOnSite, servesTakeaway: p.servesTakeaway, delivers: p.delivers,
    acceptsCash: p.acceptsCash, acceptsMomo: p.acceptsMomo, version: p.version,
    zoneName: p.zone?.name ?? '', neighborhood: null,
  };
}

export async function updatePosInfo(posId: string, input: Omit<PosInfo, 'zoneName' | 'neighborhood'>): Promise<{ version: number }> {
  if (input.name.trim().length < 2) throw new ApiError(ERR.VALIDATION, 'Nom trop court.', 400, { name: '2 caracteres au moins.' });
  const wa = normalizePhone(input.whatsappPhone);
  if (!wa) throw new ApiError(ERR.VALIDATION, 'Numero WhatsApp invalide.', 400, { whatsappPhone: '10 chiffres commencant par 01.' });
  const call = input.callPhone ? normalizePhone(input.callPhone) : null;
  if (input.callPhone && !call) throw new ApiError(ERR.VALIDATION, "Numero d'appel invalide.", 400, { callPhone: '10 chiffres commencant par 01.' });
  const body: Record<string, unknown> = {
    name: input.name.trim(), type: input.type, description: input.description?.trim() || null,
    landmark: input.landmark?.trim() || null, whatsappPhone: wa, callPhone: call,
    hasPublicPlace: input.hasPublicPlace, servesOnSite: input.servesOnSite, servesTakeaway: input.servesTakeaway,
    delivers: input.delivers, acceptsCash: input.acceptsCash, acceptsMomo: input.acceptsMomo,
    // 409 VERSION_CONFLICT si quelqu'un a modifié la fiche depuis son ouverture.
    version: input.version,
  };
  if (input.locationLat != null) body.locationLat = input.locationLat;
  if (input.locationLng != null) body.locationLng = input.locationLng;
  if (input.zoneId) {
    body.zoneId = input.zoneId;
    body.neighborhoodId = input.neighborhoodId ?? null;
  }
  const updated = await api<FullPosApi>(`/points-of-sale/${posId}`, { method: 'PATCH', body });
  return { version: updated.version };
}

export async function deletePos(posId: string): Promise<{ ok: true }> {
  await api<{ message: string }>(`/points-of-sale/${posId}`, { method: 'DELETE' });
  return { ok: true };
}

export interface ManagedReview { id: string; rating: number; comment: string | null; author: string; dishName: string | null; createdAt: string; reply: string | null }

export function getPosReviews(posId: string): Promise<ManagedReview[]> {
  return simulate(() => {
    const pos = db.pointsOfSale.find((p) => p.id === posId && !p.deletedAt);
    if (!pos) return [];
    return db.reviews.filter((r) => r.posId === pos.id && r.status === 'PUBLISHED').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r, i) => ({
      id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, reply: r.vendorReply,
      author: mockExtras.reviewAuthors[i % mockExtras.reviewAuthors.length], dishName: db.dishes.find((d) => d.id === r.dishId)?.name ?? null,
    }));
  });
}

export function replyReview(posId: string, reviewId: string, text: string): Promise<{ ok: true }> {
  return simulate(() => {
    const { user, pos } = assertPos(posId, 'review.reply');
    const r = db.reviews.find((x) => x.id === reviewId && x.posId === pos.id);
    if (!r) throw new ApiError(ERR.NOT_FOUND, 'Avis introuvable.', 404);
    if (!text.trim() || text.length > 500) throw new ApiError(ERR.VALIDATION, 'Reponse de 1 a 500 caracteres.', 400);
    Object.assign(r, { vendorReply: text.trim(), vendorRepliedAt: new Date().toISOString(), vendorRepliedById: user.id });
    audit(user, 'review.reply', 'Review', r.id, null, { reply: text.trim() });
    return { ok: true as const };
  });
}
