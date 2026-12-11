/** Vues et contrôles de périmètre pour la gestion des points de vente (vendeur, agent de la zone, admin) — 5.3. */
import 'server-only';
import { db } from '@/mocks';
import { canOnPos, type Permission } from '@/shared/permissions';
import { addDays, businessDate } from '@/shared/time';
import type { PointOfSale, User } from '@/shared/types';
import type { ManagedPos } from '../../seller-dto';
import { ApiError, ERR } from '../../errors';
import { newId, requireUser } from './runtime';
import { rolePermissionTable } from './team';
import { openStatusOf } from './views';

export function actorScope(user: User) {
  return { id: user.id, role: user.role, agentZoneIds: db.agentZones.filter((a) => a.userId === user.id).map((a) => a.zoneId) };
}

/** ScopeService.assertPos : 404 si le point n'existe pas, 403 hors périmètre. */
export function assertPos(posId: string, perm: Permission): { user: User; pos: PointOfSale } {
  const user = requireUser();
  const pos = db.pointsOfSale.find((p) => p.id === posId && !p.deletedAt);
  if (!pos) throw new ApiError(ERR.NOT_FOUND, 'Point de vente introuvable.', 404);
  const vendorUserId = db.vendors.find((v) => v.id === pos.vendorId)?.userId ?? null;
  if (!canOnPos(actorScope(user), { zoneId: pos.zoneId, vendorUserId }, perm, rolePermissionTable())) {
    throw new ApiError(ERR.FORBIDDEN, 'Tu ne peux pas gérer ce point de vente.', 403);
  }
  return { user, pos };
}

/**
 * La fiche vendeur du compte connecté. Un compte qui n'en a pas encore (vendeur tout juste créé, ou membre de
 * l'équipe sur l'espace vendeur) reçoit une fiche vide : son espace affiche « aucun point de vente ».
 */
export function currentVendor() {
  const user = requireUser();
  let vendor = db.vendors.find((v) => v.userId === user.id && !v.deletedAt);
  if (!vendor) {
    const now = new Date().toISOString();
    vendor = {
      id: newId(), displayName: user.fullName ?? 'Mon commerce', contactName: user.fullName, contactPhone: user.phone ?? '',
      email: user.email, userId: user.id, followedById: null, notes: null, mainPosId: null, mainPosComputedAt: null,
      firstPublishedAt: null, subscriptionNoticeAt: null, subscriptionRequiredFrom: null, createdById: user.id,
      createdAt: now, updatedAt: now, deletedAt: null,
    };
    db.vendors.push(vendor);
  }
  return { user, vendor };
}

export function contactsBetween(posId: string, from: string, to: string) {
  return db.posDailyStats
    .filter((s) => s.posId === posId && s.businessDate >= from && s.businessDate <= to)
    .reduce((n, s) => n + s.whatsappContacts + s.callContacts, 0);
}

/** Note de tous les avis publiés (le vendeur voit sa note même avant 5 avis). */
export function reviewsSummary(posId: string): { avg: number; count: number } | null {
  const list = db.reviews.filter((r) => r.posId === posId && r.status === 'PUBLISHED');
  return list.length ? { avg: Math.round((list.reduce((n, r) => n + r.rating, 0) / list.length) * 10) / 10, count: list.length } : null;
}

export function managedPos(pos: PointOfSale, now: Date): ManagedPos {
  const today = businessDate(now);
  const zone = db.zones.find((z) => z.id === pos.zoneId)!;
  const cat = db.zoneCategories.find((c) => c.id === zone.categoryId)!;
  const vendor = db.vendors.find((v) => v.id === pos.vendorId)!;
  const special = db.dailySpecials.find((s) => s.posId === pos.id && s.businessDate === today);
  const dish = special && db.dishes.find((d) => d.id === special.dishId);
  const override = db.posDayOverrides.find((o) => o.posId === pos.id && o.businessDate === today);
  return {
    id: pos.id, slug: pos.slug, name: pos.name, type: pos.type, status: pos.status, zoneId: zone.id, zoneName: zone.name,
    zoneCategory: cat.code, neighborhoodId: pos.neighborhoodId, isMainPos: vendor.mainPosId === pos.id, openStatus: openStatusOf(pos, now),
    openingHours: pos.openingHours, holidayPolicy: pos.holidayPolicy,
    todayOverride: override ? { isClosed: override.isClosed, ranges: override.ranges } : null,
    special: dish ? { dishId: dish.id, name: dish.name, priceXof: special!.priceTodayXof ?? dish.priceXof } : null,
    delivers: pos.delivers, qrCode: pos.qrCode, pricesCheckedAt: pos.pricesCheckedAt, hoursConfirmedAt: pos.hoursConfirmedAt,
    contacts7d: contactsBetween(pos.id, addDays(today, -7), addDays(today, -1)),
    contacts30: contactsBetween(pos.id, addDays(today, -30), addDays(today, -1)),
    qrScans7d: db.posDailyStats.filter((s) => s.posId === pos.id && s.businessDate >= addDays(today, -7)).reduce((n, s) => n + s.qrScans, 0),
    // Contacts venus d'un scan (source = QR) : « commandes après un scan » (12.6).
    qrOrders7d: db.contacts.filter((c) => c.posId === pos.id && c.source === 'QR' && now.getTime() - new Date(c.createdAt).getTime() < 7 * 86_400_000).length,
    dishCount: db.dishes.filter((d) => d.posId === pos.id && !d.deletedAt).length,
    rating: reviewsSummary(pos.id),
    responseRate: pos.responseRate, version: pos.version,
  };
}

/** Écrit une ligne du journal d'audit (17) et marque l'auteur de la modification. */
export function audit(user: User, action: string, entityType: string, entityId: string, before: unknown, after: unknown) {
  db.auditLogs.unshift({
    id: newId(), actorId: user.id, actorRole: user.role, action, entityType, entityId,
    before: before ?? null, after: after ?? null, ipHash: null, createdAt: new Date().toISOString(),
  });
}

/** Toute modification de plat ou de prix met à jour `pricesCheckedAt` et la version (12.3, 5.3). */
export function touchPos(pos: PointOfSale, user: User, prices = false) {
  pos.version += 1;
  pos.updatedById = user.id;
  pos.updatedAt = new Date().toISOString();
  if (prices) pos.pricesCheckedAt = pos.updatedAt;
}
