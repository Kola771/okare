/**
 * Fiche d'un point côté équipe (DB3) — GET /points-of-sale/:id · GET /team/pos/:id/ads · GET /team/ads.
 * Les pubs sont des exemples d'affichage (aucun paiement en phase 1).
 */
import 'server-only';
import { db } from '@/mocks';
import type { AdSampleStatus } from '@/mocks/ads';
import { addDays, businessDate } from '@/shared/time';
import type { AdPlan } from '@/shared/enums';
import type { PosInfo } from './pos-manage';
import { api } from './http';
import { type FullPosApi } from './admin-pos';
import { mockNow, simulate } from './mock/runtime';
import { requireTeam } from './mock/team';

export interface PosSheet {
  info: PosInfo;
  location: { lat: number; lng: number }; accuracyM: number | null;
  whatsappVerifiedAt: string | null; consentAt: string;
  vendor: { id: string; name: string; hasAccount: boolean }; agentName: string | null;
  featuredUntil: string | null; specialPublishedAt: string | null;
}

export interface AdRow { id: string; plan: AdPlan; status: AdSampleStatus; start: string; end: string; zones: string[]; amountXof: number }

function adRows(posId: string): AdRow[] {
  const today = businessDate(mockNow());
  return db.adSamples.filter((a) => a.posId === posId).map((a) => ({
    id: a.id, plan: a.plan, status: a.status, amountXof: a.amountXof,
    start: addDays(today, a.startOffset), end: addDays(today, a.startOffset + a.days - 1),
    zones: a.zoneIds.map((z) => db.zones.find((x) => x.id === z)?.name ?? '—'),
  }));
}

export function featuredUntil(posId: string): string | null {
  return adRows(posId).find((a) => a.status === 'ACTIVE')?.end ?? null;
}

export async function getPosSheet(posId: string): Promise<PosSheet> {
  const p = await api<FullPosApi>(`/points-of-sale/${posId}`, { query: { _t: Date.now() } });
  const v = p.vendor;
  return {
    info: {
      name: p.name, type: p.type, description: p.description, landmark: p.landmark,
      whatsappPhone: p.whatsappPhone, callPhone: p.callPhone, hasPublicPlace: p.hasPublicPlace,
      servesOnSite: p.servesOnSite, servesTakeaway: p.servesTakeaway, delivers: p.delivers,
      acceptsCash: p.acceptsCash, acceptsMomo: p.acceptsMomo, version: p.version,
      zoneName: p.zone?.name ?? '', neighborhood: null,
    },
    location: { lat: p.locationLat, lng: p.locationLng }, accuracyM: p.locationAccuracyM,
    whatsappVerifiedAt: p.whatsappVerifiedAt, consentAt: p.consentAt,
    vendor: { id: v?.id ?? p.vendorId, name: v?.contactName ?? v?.displayName ?? '', hasAccount: !!v?.userId },
    agentName: null, featuredUntil: null, specialPublishedAt: null,
  };
}

export function getPosAds(posId: string): Promise<AdRow[]> {
  return simulate(() => adRows(posId));
}

export function vendorAdLabel(vendorId: string): string {
  const posIds = db.pointsOfSale.filter((p) => p.vendorId === vendorId).map((p) => p.id);
  const ads = db.adSamples.filter((a) => posIds.includes(a.posId));
  const active = ads.filter((a) => a.status === 'ACTIVE').length;
  if (active) return `${active} en cours`;
  if (ads.some((a) => a.status === 'PENDING_PAYMENT')) return 'Paiement à confirmer';
  return '—';
}

export function listAdsOverview(): Promise<{ active: number; pending: number }> {
  return simulate(() => {
    requireTeam('subscriptions.read');
    return { active: db.adSamples.filter((a) => a.status === 'ACTIVE').length, pending: db.adSamples.filter((a) => a.status === 'PENDING_PAYMENT').length };
  });
}
