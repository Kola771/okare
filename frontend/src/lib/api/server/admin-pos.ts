/**
 * Points de vente et vendeurs côté équipe (DB2, DB3, DB8, écran 9, DM2, DM3) —
 * GET /points-of-sale · GET /vendors.
 */
import 'server-only';
import type { PosStatus, PosType } from '@/shared/enums';
import type { OpeningHours } from '@/shared/types';
import { getOpenStatus } from '@/shared/open-status';
import type { ManagedPos } from '../seller-dto';
import { ApiError, ERR } from '../errors';
import { api } from './http';
import { assertPos, audit } from './mock/manage';
import { persist, simulate } from './mock/runtime';
import type { TeamFilter } from '@/shared/team-filter';

export type PosFilter = 'all' | 'pending' | 'prices' | 'lowResponse' | 'suspended' | 'archived' | 'deleted' | 'inactive' | 'potential';

export interface AdminPosRow extends ManagedPos {
  vendorName: string;
  vendorId: string;
  pricesStaleDays: number;
  deletedAt: string | null;
}

export interface FullPosApi {
  id: string; slug: string; name: string; type: PosType; status: PosStatus; version: number;
  description: string | null; landmark: string | null; whatsappPhone: string; callPhone: string | null;
  hasPublicPlace: boolean; servesOnSite: boolean; servesTakeaway: boolean;
  acceptsCash: boolean; acceptsMomo: boolean;
  locationLat: number; locationLng: number; locationAccuracyM: number | null;
  whatsappVerifiedAt: string | null; consentAt: string;
  zoneId: string; neighborhoodId: string | null; delivers: boolean; qrCode: string;
  openingHours: OpeningHours; holidayPolicy: 'OPEN' | 'CLOSED' | 'UNKNOWN';
  pricesCheckedAt: string | null; hoursConfirmedAt: string | null;
  responseRate: number | null; ratingAvg: number | null; ratingCount: number;
  createdAt: string;
  deletedAt: string | null;
  vendorId: string;
  vendor: { id: string; displayName: string; contactName: string | null; contactPhone: string; userId: string | null; mainPosId: string | null } | null;
  zone: { id: string; name: string; cityId: string; city?: { id: string; countryId: string } | null; category: { code: string } | null } | null;
}

export function mapToManagedPos(p: FullPosApi): ManagedPos {
  const now = new Date();
  const openStatus = getOpenStatus({ openingHours: p.openingHours, holidayPolicy: p.holidayPolicy }, now);
  return {
    id: p.id, slug: p.slug, name: p.name, type: p.type, status: p.status, version: p.version,
    zoneId: p.zoneId, zoneName: p.zone?.name ?? '—', zoneCategory: (p.zone?.category?.code ?? 'A') as 'A' | 'B' | 'C',
    neighborhoodId: p.neighborhoodId, isMainPos: p.vendor?.mainPosId === p.id,
    openStatus, openingHours: p.openingHours, holidayPolicy: p.holidayPolicy,
    todayOverride: null, special: null, delivers: p.delivers, qrCode: p.qrCode,
    pricesCheckedAt: p.pricesCheckedAt, hoursConfirmedAt: p.hoursConfirmedAt,
    contacts7d: 0, contacts30: 0, qrScans7d: 0, qrOrders7d: 0, dishCount: 0,
    rating: p.ratingAvg != null ? { avg: p.ratingAvg, count: p.ratingCount } : null,
    responseRate: p.responseRate,
  };
}

function staleDays(checked: string | null, created: string): number {
  const ref = checked ?? created;
  return Math.max(0, Math.floor((Date.now() - new Date(ref).getTime()) / 86_400_000));
}

function matchesGeo(p: FullPosApi, f: TeamFilter): boolean {
  if (f.zoneId && p.zoneId !== f.zoneId) return false;
  if (f.neighborhoodId && p.neighborhoodId !== f.neighborhoodId) return false;
  if (f.cityId && p.zone?.cityId !== f.cityId) return false;
  if (f.countryId && p.zone?.city?.countryId !== f.countryId) return false;
  return true;
}

export async function listTeamPos(filter: PosFilter = 'all', _zoneId?: string, _type?: PosType, f: TeamFilter = {}): Promise<AdminPosRow[]> {
  const all = await api<FullPosApi[]>('/points-of-sale', { query: { _t: Date.now(), includeDeleted: '1' } });
  const rows: AdminPosRow[] = all.filter((p) => matchesGeo(p, f)).map((p) => ({
    ...mapToManagedPos(p),
    vendorId: p.vendorId,
    vendorName: p.vendor?.contactName ?? p.vendor?.displayName ?? '',
    pricesStaleDays: staleDays(p.pricesCheckedAt, p.createdAt),
    deletedAt: p.deletedAt,
  }));
  return rows.filter((r) => {
    if (filter === 'pending') return r.status === 'PENDING' && !r.deletedAt;
    if (filter === 'suspended') return r.status === 'SUSPENDED' && !r.deletedAt;
    if (filter === 'archived') return r.status === 'ARCHIVED' && !r.deletedAt;
    if (filter === 'deleted') return !!r.deletedAt;
    if (filter === 'prices') return r.pricesStaleDays >= 7 && !r.deletedAt;
    if (filter === 'lowResponse') return r.responseRate != null && r.responseRate < 0.5 && !r.deletedAt;
    if (filter === 'inactive') return r.pricesStaleDays > 45 && r.contacts7d === 0 && !r.deletedAt;
    if (filter === 'potential') return r.contacts7d >= 5 && !r.deletedAt;
    return true;
  });
}

export type ModerationAction = 'hold' | 'publish' | 'suspend' | 'reactivate' | 'archive';
const NEXT: Record<ModerationAction, PosStatus> = { hold: 'PENDING', publish: 'PUBLISHED', suspend: 'SUSPENDED', reactivate: 'PUBLISHED', archive: 'ARCHIVED' };

export function moderatePos(posId: string, action: ModerationAction, reason?: string): Promise<{ ok: true }> {
  return simulate(() => {
    const admin = action === 'suspend' || action === 'reactivate';
    const { user, pos } = assertPos(posId, admin ? 'pos.moderate' : 'pos.update');
    if (action === 'suspend' && !reason?.trim()) throw new ApiError(ERR.VALIDATION, 'Motif obligatoire pour suspendre.', 400);
    const before = pos.status;
    pos.status = NEXT[action];
    pos.version += 1;
    audit(user, `pos.${action}`, 'PointOfSale', pos.id, { status: before }, { status: pos.status, reason });
    persist();
    return { ok: true as const };
  });
}

export interface AdminVendorRow {
  id: string; name: string; contactName: string | null; phone: string; points: { id: string; name: string }[];
  hasAccount: boolean; agentName: string | null; ageDays: number; contacts30: number; mainPosId: string | null; adLabel: string;
}

interface VendorApiRow {
  id: string; displayName: string; contactName: string | null; contactPhone: string;
  userId: string | null; followedById: string | null; mainPosId: string | null;
  firstPublishedAt: string | null; createdAt: string;
  user: { id: string; fullName: string } | null;
}

interface PosApiRow { id: string; name: string; vendorId: string | null }

export async function listVendors(_f: TeamFilter = {}): Promise<AdminVendorRow[]> {
  const [vendors, allPos] = await Promise.all([
    api<VendorApiRow[]>('/vendors', { query: { _t: Date.now() } }),
    api<PosApiRow[]>('/points-of-sale', { query: { _t: Date.now() } }),
  ]);
  const posByVendor = new Map<string, { id: string; name: string }[]>();
  for (const p of allPos) {
    if (!p.vendorId) continue;
    const arr = posByVendor.get(p.vendorId) ?? [];
    arr.push({ id: p.id, name: p.name });
    posByVendor.set(p.vendorId, arr);
  }
  const now = Date.now();
  return vendors.map((v) => ({
    id: v.id, name: v.displayName, contactName: v.contactName, phone: v.contactPhone,
    points: posByVendor.get(v.id) ?? [],
    hasAccount: !!v.userId,
    agentName: null,
    ageDays: v.firstPublishedAt ? Math.max(0, Math.floor((now - new Date(v.firstPublishedAt).getTime()) / 86_400_000)) : 0,
    contacts30: 0,
    mainPosId: v.mainPosId,
    adLabel: '—',
  })).sort((a, b) => b.points.length - a.points.length);
}

export async function getVendor(vendorId: string): Promise<AdminVendorRow> {
  const [v, posRows] = await Promise.all([
    api<VendorApiRow>(`/vendors/${vendorId}`, { query: { _t: Date.now() } }),
    api<PosApiRow[]>(`/points-of-sale/vendor/${vendorId}`, { query: { _t: Date.now() } }),
  ]);
  const now = Date.now();
  return {
    id: v.id, name: v.displayName, contactName: v.contactName, phone: v.contactPhone,
    points: posRows.map((p) => ({ id: p.id, name: p.name })),
    hasAccount: !!v.userId, agentName: null,
    ageDays: v.firstPublishedAt ? Math.max(0, Math.floor((now - new Date(v.firstPublishedAt).getTime()) / 86_400_000)) : 0,
    contacts30: 0, mainPosId: v.mainPosId, adLabel: '—',
  };
}

export interface VendorPosRow {
  id: string; name: string; status: string; zoneName: string; zoneCategory: string;
}

export async function getVendorPos(vendorId: string): Promise<VendorPosRow[]> {
  interface PosDetail { id: string; name: string; status: string; zone: { name: string; category: { code: string } } | null }
  const rows = await api<PosDetail[]>(`/points-of-sale/vendor/${vendorId}`, { query: { _t: Date.now() } });
  return rows.map((p) => ({
    id: p.id, name: p.name, status: p.status ?? 'PENDING',
    zoneName: p.zone?.name ?? '—', zoneCategory: p.zone?.category?.code ?? '—',
  }));
}

/** Historique d'un point de vente (journal d'audit filtré) — onglet « Historique » de DB3. */
interface PosHistoryApiRow { id: string; at: string; who: string; role: string; action: string; entityType: string; entityId: string; detail: string }

export async function getPosHistory(posId: string): Promise<{ id: string; at: string; who: string; action: string; detail: string }[]> {
  const rows = await api<PosHistoryApiRow[]>(`/audit-logs/entity/PointOfSale/${posId}`, { query: { _t: Date.now() } });
  return rows.map((r) => ({ id: r.id, at: r.at, who: r.who, action: r.action, detail: r.detail }));
}
