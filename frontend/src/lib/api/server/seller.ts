/**
 * Espace vendeur — GET /vendors/me (API). Statistiques et partage : encore en données fictives.
 */
import 'server-only';
import { db } from '@/mocks';
import { addDays, businessDate, daysInclusive } from '@/shared/time';
import type { StatsReport, VendorHome } from '../seller-dto';
import { ApiError, ERR } from '../errors';
import { api, backendEnabled } from './http';
import { assertPos, contactsBetween, currentVendor } from './mock/manage';
import { mockNow, newId, persist, simulate } from './mock/runtime';

/** Accueil du vendeur connecté : sa fiche, ses points, ses zones. */
export const getVendorMe = (): Promise<VendorHome> => api<VendorHome>('/vendors/me', { query: { _t: Date.now() } });

/**
 * Rapport de statistiques d'un point (`posId`) ou de tous les points du vendeur (`'all'`), sur les `days` derniers jours
 * ou sur la période `range` (jours AAAA-MM-JJ inclus). Comparaison avec la période de même durée juste avant.
 */
export function getPosStats(posId: string | 'all', days = 30, range?: { from: string; to: string }): Promise<StatsReport> {
  if (backendEnabled()) {
    const query: Record<string, string | number> = { days };
    if (range) { query.from = range.from; query.to = range.to; }
    return api<StatsReport>(`/pos-stats/${posId}/report`, { query });
  }
  return simulate(() => {
    let ids: string[];
    if (posId === 'all') {
      ids = db.pointsOfSale.filter((p) => p.vendorId === currentVendor().vendor.id).map((p) => p.id);
    } else {
      const pos = db.pointsOfSale.find((p) => p.id === posId && !p.deletedAt);
      if (!pos) {
        const today = businessDate(mockNow());
        const to = range?.to ?? addDays(today, -1);
        const from = range?.from ?? addDays(today, -days);
        return { from, to, contacts: 0, previousContacts: 0, uniqueClients: 0, confirmedOrders: 0, views: 0, whatsapp: 0, calls: 0, qrScans: 0, responseRate: null, byDay: [], byDish: [], byPos: [] };
      }
      ids = [pos.id];
    }
    const today = businessDate(mockNow());
    const to = range?.to ?? addDays(today, -1);
    const from = range?.from ?? addDays(today, -days);
    const len = daysInclusive(from, to);
    const prevFrom = addDays(from, -len);
    const rows = db.posDailyStats.filter((s) => ids.includes(s.posId) && s.businessDate >= from && s.businessDate <= to);
    const total = (k: keyof (typeof rows)[number]) => rows.reduce((n, r) => n + Number(r[k]), 0);
    const contacts = total('whatsappContacts') + total('callContacts');
    const dishRows = db.posDishDailyStats.filter((s) => ids.includes(s.posId) && s.businessDate >= from && s.businessDate <= to);
    const byDishMap = new Map<string, { contacts: number; confirmed: number }>();
    for (const r of dishRows) {
      const name = db.dishes.find((d) => d.id === r.dishId)?.name ?? 'Plat supprimé';
      const cur = byDishMap.get(name) ?? { contacts: 0, confirmed: 0 };
      byDishMap.set(name, { contacts: cur.contacts + r.contacts, confirmed: cur.confirmed + r.confirmed });
    }
    const byDish = [...byDishMap.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.contacts - a.contacts);
    const precise = byDish.reduce((n, d) => n + d.contacts, 0);
    if (contacts > precise) byDish.push({ name: 'Plat non précisé', contacts: contacts - precise, confirmed: 0 });
    const pos = ids.map((id) => db.pointsOfSale.find((p) => p.id === id)!);
    return {
      from, to, contacts, previousContacts: ids.reduce((n, id) => n + contactsBetween(id, prevFrom, addDays(from, -1)), 0),
      uniqueClients: total('uniqueClients'), confirmedOrders: total('confirmedOrders'), views: total('views'),
      whatsapp: total('whatsappContacts'), calls: total('callContacts'), qrScans: total('qrScans'),
      responseRate: pos.length === 1 ? pos[0].responseRate : null,
      byDay: Array.from({ length: Math.min(len, range ? 31 : 14) }, (_, i) => {
        const d = addDays(to, -(Math.min(len, range ? 31 : 14) - 1 - i));
        return { date: d, contacts: ids.reduce((n, id) => n + contactsBetween(id, d, d), 0) };
      }),
      byDish,
      byPos: pos.map((p) => ({
        posId: p.id, name: p.name, contacts: contactsBetween(p.id, from, to), responseRate: p.responseRate,
        openDays: rows.filter((r) => r.posId === p.id && r.whatsappContacts + r.callContacts > 0).length, days: len,
      })),
    };
  });
}

/** Lien de rapport partagé, valable 30 jours (10). */
export function createShareLink(posId: string): Promise<{ url: string; token: string }> {
  return simulate(() => {
    const { user, pos } = assertPos(posId, 'stats.share');
    const token = `${pos.slug}-${newId().slice(-8)}`;
    db.statsShareLinks.push({ token, posId: pos.id, createdById: user.id, expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      revokedAt: null, createdAt: new Date().toISOString() });
    persist();
    return { token, url: `/r/${token}` };
  });
}

/** Rapport public (GET /r/:token), sans connexion. */
export function getSharedReport(token: string): Promise<{ posName: string; report: StatsReport }> {
  return simulate(() => {
    const link = db.statsShareLinks.find((l) => l.token === token && !l.revokedAt);
    const slug = link ? null : token.replace(/^demo-/, '');
    const pos = link ? db.pointsOfSale.find((p) => p.id === link.posId) : db.pointsOfSale.find((p) => p.slug === slug);
    if (!pos) throw new ApiError(ERR.NOT_FOUND, 'Ce lien de rapport n’existe plus.', 404);
    const report = buildPublicReport(pos.id);
    return { posName: pos.name, report };
  });
}

function buildPublicReport(posId: string): StatsReport {
  const today = businessDate(mockNow());
  const from = addDays(today, -30);
  const to = addDays(today, -1);
  const rows = db.posDailyStats.filter((s) => s.posId === posId && s.businessDate >= from && s.businessDate <= to);
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
  const contacts = sum((r) => r.whatsappContacts + r.callContacts);
  return {
    from, to, contacts, previousContacts: contactsBetween(posId, addDays(from, -30), addDays(from, -1)),
    uniqueClients: sum((r) => r.uniqueClients), confirmedOrders: sum((r) => r.confirmedOrders), views: sum((r) => r.views),
    whatsapp: sum((r) => r.whatsappContacts), calls: sum((r) => r.callContacts), qrScans: sum((r) => r.qrScans),
    responseRate: db.pointsOfSale.find((p) => p.id === posId)?.responseRate ?? null,
    byDay: Array.from({ length: 14 }, (_, i) => { const d = addDays(to, i - 13); return { date: d, contacts: contactsBetween(posId, d, d) }; }),
    byDish: [], byPos: [],
  };
}

