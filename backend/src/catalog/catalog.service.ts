import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, In } from 'typeorm';
import { City } from '@/entities/city.entity';
import { DailySpecial } from '@/entities/daily-special.entity';
import { Dish, DishStatus } from '@/entities/dish.entity';
import { DishCategory } from '@/entities/dish-category.entity';
import { Media, MediaOwner, MediaStatus } from '@/entities/media.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { PointOfSale, PosStatus } from '@/entities/point-of-sale.entity';
import { PosDayOverride } from '@/entities/pos-day-override.entity';
import { PublicHoliday } from '@/entities/public-holiday.entity';
import { Report, ReportReason } from '@/entities/report.entity';
import { Setting } from '@/entities/setting.entity';
import { Subscription, SubscriptionStatus } from '@/entities/subscription.entity';
import { SubscriptionZone } from '@/entities/subscription-zone.entity';
import { Vendor } from '@/entities/vendor.entity';
import { WaitlistEntry, WaitlistStatus } from '@/entities/waitlist-entry.entity';
import { Zone } from '@/entities/zone.entity';
import { FeedQueryDto } from './dto/feed-query.dto';
import type { DishCard, FeedItem, FeedPage, GeoPoint, PosSummary } from './catalog.types';
import { BUSINESS_RULES, type OpeningHours, type TimeRange } from './rules/business-rules';
import { getOpenStatus, isOpenNow } from './rules/open-status';
import { addDays, businessDate } from './rules/time';
import { getVisibilityClass, isPromoted, tierOf, type PosAd, type VisibilityClass } from './rules/visibility';

const PAGE = 12;

/** Colonnes 'date' : chaîne 'YYYY-MM-DD' en PostgreSQL, parfois Date en MySQL. */
const day = (v: string | Date | null): string | null =>
  v == null ? null : typeof v === 'string' ? v.slice(0, 10) : v.toISOString().slice(0, 10);

/** Distance en mètres (formule de haversine). */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Position publique : décalée pour un Particulier sans lieu public (12.5). */
export function publicPointOf(pos: PointOfSale): GeoPoint {
  if (!pos.hasPublicPlace && pos.publicPointLat != null && pos.publicPointLng != null) {
    return { lat: pos.publicPointLat, lng: pos.publicPointLng };
  }
  return { lat: pos.locationLat, lng: pos.locationLng };
}

/** Centre d'une zone : milieu de la boîte englobante de son contour GeoJSON (Polygon ou MultiPolygon). */
export function zoneCenter(boundary: Record<string, unknown> | null): GeoPoint | null {
  if (!boundary) return null;
  const coords: number[][] = [];
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number') coords.push(c as number[]);
    else if (Array.isArray(c)) c.forEach(walk);
  };
  const geo = (boundary.type === 'Feature' ? boundary.geometry : boundary) as { coordinates?: unknown } | undefined;
  walk(geo?.coordinates);
  if (!coords.length) return null;
  const lngs = coords.map((p) => p[0]);
  const lats = coords.map((p) => p[1]);
  return {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Similarité simple par trigrammes (en attendant pg_trgm). */
function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const t = `  ${norm(s)} `;
    return new Set(Array.from({ length: t.length - 2 }, (_, i) => t.slice(i, i + 3)));
  };
  const A = grams(a);
  const B = grams(b);
  const common = [...A].filter((g) => B.has(g)).length;
  return common / (A.size + B.size - common || 1);
}

/** Hachage déterministe : ordre stable des points mis en avant pour un jour et une zone (rotation quotidienne). */
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

/** Données chargées en une fois pour les points candidats. */
interface FeedContext {
  now: Date;
  today: string;
  zoneNames: Map<string, string>;
  neighborhoods: Map<string, Neighborhood>;
  categories: Map<string, DishCategory>;
  dishesByPos: Map<string, Dish[]>;
  specials: Map<string, DailySpecial>;
  photos: Map<string, string>;
  overridesByPos: Map<string, PosDayOverride[]>;
  holidays: string[];
  closedReports: Map<string, number>;
  confirmedOpen: Set<string>;
  adsByPos: Map<string, PosAd[]>;
  vendors: Map<string, Vendor>;
  waitlisted: Set<string>;
  subscriptionsEnabled: boolean;
}

/**
 * Catalogue public — moteur de l'accueil client (OKARE_SPEC.md 8.1, 8.2).
 *
 * Une entrée du fil = un plat avec son point de vente ; un point apparaît au plus une fois
 * (son plat du jour, sinon son plat le moins cher qui correspond aux filtres).
 *
 * Ordre : paliers de visibilité (Premium > Mis en avant > Standard de la zone > Standard voisin > Réduit),
 * puis « horaires inconnus » en dernier, puis rotation quotidienne (paliers 1-2) ou score de pertinence
 * (proximité 40 %, fraîcheur des prix 20 %, taux de réponse 15 %, plat du jour 15 %, fiche complète 10 %).
 */
@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** GET /catalog/feed — une page du fil. Le curseur est la position dans la liste triée. */
  async getFeed(query: FeedQueryDto, now = new Date()): Promise<FeedPage> {
    let all: FeedItem[];
    try {
      all = await this.computeFeed(query, now);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Erreur lors du calcul du fil', error);
      throw new InternalServerErrorException('Impossible de charger les plats. Réessaie dans un instant.');
    }
    const start = query.cursor ? Number(query.cursor) : 0;
    const size = query.limit ?? PAGE;
    const items = all.slice(start, start + size);
    return { items, total: all.length, nextCursor: start + size < all.length ? String(start + size) : null };
  }

  /** Fil complet trié (partagé par la liste, la recherche et la carte). */
  async computeFeed(query: FeedQueryDto, now: Date): Promise<FeedItem[]> {
    const zone = await this.ds.getRepository(Zone).findOne({ where: { id: query.zoneId } });
    if (!zone) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Zone introuvable.' });

    const today = businessDate(now);
    const viewer: GeoPoint | null =
      query.lat != null && query.lng != null ? { lat: query.lat, lng: query.lng } : zoneCenter(zone.boundaryGeoJson);
    const promotedHere = await this.promotedPosIds(zone.id, today);
    const candidates = await this.candidates(query, zone.id, viewer, promotedHere);
    if (!candidates.length) return [];

    const ctx = await this.loadContext(candidates, zone, now, today);
    const radius = BUSINESS_RULES.search.nearbyRadiusMeters;
    const catKey = query.categoryId ? ctx.categories.get(query.categoryId)?.illustrationKey : undefined;
    const rows: (FeedItem & { tier: number; sortKey: number; unknown: boolean })[] = [];

    for (const pos of candidates) {
      const inZone = pos.zoneId === zone.id;
      const cls = this.visibilityOf(pos, zone.id, ctx);
      const pt = publicPointOf(pos);
      const dist = viewer ? distanceM(viewer, pt) : null;
      const inPerimeter = query.bbox
        ? true // déjà filtré en SQL
        : inZone || isPromoted(cls) || (dist != null && dist <= radius) || !!query.q;
      if (!inPerimeter) continue;

      const summary = this.posSummary(pos, ctx, dist);
      const unknown = summary.openStatus.state === 'UNKNOWN';
      if (query.openNow !== false && !isOpenNow(summary.openStatus.state) && !unknown) continue;

      const dishes = (ctx.dishesByPos.get(pos.id) ?? [])
        .map((d) => ({ d, card: this.dishCard(d, ctx) }))
        .filter(({ d, card }) =>
          !card.isSoldOut
          && (query.budgetMin == null || card.priceXof >= query.budgetMin)
          && (query.budgetMax == null || card.priceXof <= query.budgetMax)
          && (!query.moment || d.moment === query.moment || d.moment === 'ALL_DAY')
          && (!query.categoryId || d.categoryId === query.categoryId || (!!catKey && card.illustrationKey === catKey))
          && (!query.q || this.textMatches(query.q, pos, d, ctx)));
      if (!dishes.length) continue;
      const best = dishes.find((x) => x.card.isSpecial) ?? dishes.sort((a, b) => a.card.priceXof - b.card.priceXof)[0];

      const nameHit = !!query.q && similarity(query.q, pos.name) >= 0.6;
      const tier = cls === 'REDUCED' && nameHit ? (inZone ? 3 : 4) : tierOf(cls, !inZone);
      const sortKey = tier <= 2
        ? hash(`${pos.id}${today}${zone.id}`)
        : -this.score(pos, dist, best.card.isSpecial, now);
      rows.push({
        pos: summary, dish: best.card, visibilityClass: cls, isPromoted: isPromoted(cls),
        point: pt, isApproximate: !pos.hasPublicPlace, tier, sortKey, unknown,
      });
    }

    rows.sort((a, b) => a.tier - b.tier || Number(a.unknown) - Number(b.unknown) || a.sortKey - b.sortKey);
    return rows.map(({ tier: _t, sortKey: _s, unknown: _u, ...item }) => item);
  }

  // ---------------------------------------------------------------------------
  // Chargement
  // ---------------------------------------------------------------------------

  /** Points ayant une pub payée en cours dans la zone (ils remontent même s'ils sont loin). */
  private async promotedPosIds(zoneId: string, today: string): Promise<string[]> {
    const rows = await this.ds.getRepository(Subscription)
      .createQueryBuilder('s')
      .innerJoin(SubscriptionZone, 'sz', 'sz.subscriptionId = s.id')
      .select('s.posId', 'posId')
      .where('sz.zoneId = :zoneId', { zoneId })
      .andWhere('s.status = :paid', { paid: SubscriptionStatus.PAID })
      .andWhere('s.startDate <= :today AND s.endDate >= :today', { today })
      .getRawMany<{ posId: string }>();
    return [...new Set(rows.map((r) => r.posId))];
  }

  /**
   * Pré-filtre SQL des points publiés : zone choisie, points mis en avant dans la zone, ou points proches
   * (boîte autour du client, affinée ensuite par la vraie distance). Recherche texte : pas de filtre de périmètre.
   */
  private async candidates(
    query: FeedQueryDto,
    zoneId: string,
    viewer: GeoPoint | null,
    promoted: string[],
  ): Promise<PointOfSale[]> {
    const lat = 'CASE WHEN p.hasPublicPlace = :f AND p.publicPointLat IS NOT NULL THEN p.publicPointLat ELSE p.locationLat END';
    const lng = 'CASE WHEN p.hasPublicPlace = :f AND p.publicPointLng IS NOT NULL THEN p.publicPointLng ELSE p.locationLng END';
    const qb = this.ds.getRepository(PointOfSale)
      .createQueryBuilder('p')
      .where('p.status = :published', { published: PosStatus.PUBLISHED })
      .setParameter('f', false);

    if (query.type) qb.andWhere('p.type = :type', { type: query.type });

    if (query.bbox) {
      const [w, s, e, n] = query.bbox;
      qb.andWhere(`${lat} BETWEEN :s AND :n`, { s, n }).andWhere(`${lng} BETWEEN :w AND :e`, { w, e });
    } else if (!query.q) {
      qb.andWhere(new Brackets((b) => {
        b.where('p.zoneId = :zoneId', { zoneId });
        if (promoted.length) b.orWhere('p.id IN (:...promoted)', { promoted });
        if (viewer) {
          const r = BUSINESS_RULES.search.nearbyRadiusMeters;
          const dLat = r / 111_320;
          const dLng = r / (111_320 * Math.max(Math.cos((viewer.lat * Math.PI) / 180), 0.01));
          b.orWhere(new Brackets((nb) => {
            nb.where(`${lat} BETWEEN :minLat AND :maxLat`, { minLat: viewer.lat - dLat, maxLat: viewer.lat + dLat })
              .andWhere(`${lng} BETWEEN :minLng AND :maxLng`, { minLng: viewer.lng - dLng, maxLng: viewer.lng + dLng });
          }));
        }
      }));
    }
    return qb.getMany();
  }

  /** Charge en lot tout ce qu'il faut pour construire les cartes (une requête par table). */
  private async loadContext(candidates: PointOfSale[], zone: Zone, now: Date, today: string): Promise<FeedContext> {
    const posIds = candidates.map((p) => p.id);
    const zoneIds = [...new Set(candidates.map((p) => p.zoneId))];
    const nbIds = [...new Set(candidates.map((p) => p.neighborhoodId).filter((x): x is string => !!x))];
    const vendorIds = [...new Set(candidates.map((p) => p.vendorId))];
    const repo = <T extends object>(e: new () => T) => this.ds.getRepository<T>(e);

    const [zones, neighborhoods, categories, dishes, specials, overrides, holidays, reports, subs, waitlist, vendors, setting] =
      await Promise.all([
        repo(Zone).find({ where: { id: In(zoneIds) }, select: { id: true, name: true } }),
        nbIds.length ? repo(Neighborhood).find({ where: { id: In(nbIds) } }) : Promise.resolve([]),
        repo(DishCategory).find(),
        repo(Dish).find({ where: { posId: In(posIds), status: DishStatus.PUBLISHED }, order: { sortOrder: 'ASC' } }),
        repo(DailySpecial).find({ where: { posId: In(posIds), businessDate: today } }),
        repo(PosDayOverride).createQueryBuilder('o')
          .where('o.posId IN (:...posIds)', { posIds })
          .andWhere('o.businessDate BETWEEN :from AND :to', { from: addDays(today, -1), to: addDays(today, 8) })
          .getMany(),
        this.holidaysFor(zone),
        repo(Report).createQueryBuilder('r')
          .select('r.posId', 'posId')
          .addSelect('COUNT(DISTINCT r.userId)', 'n')
          .where('r.posId IN (:...posIds)', { posIds })
          .andWhere('r.reason = :reason', { reason: ReportReason.CLOSED_TODAY })
          .andWhere('r.businessDate = :today', { today })
          .groupBy('r.posId')
          .getRawMany<{ posId: string; n: string | number }>(),
        repo(Subscription).createQueryBuilder('s')
          .where('s.posId IN (:...posIds)', { posIds })
          .andWhere('s.status = :paid', { paid: SubscriptionStatus.PAID })
          .andWhere('s.endDate >= :today', { today })
          .getMany(),
        repo(WaitlistEntry).find({
          where: { posId: In(posIds), status: In([WaitlistStatus.WAITING, WaitlistStatus.OFFERED]) },
          select: { posId: true },
        }),
        repo(Vendor).find({ where: { id: In(vendorIds) }, withDeleted: true }),
        repo(Setting).findOne({ where: { key: 'subscriptions.enabled' } }),
      ]);

    const dishIds = dishes.map((d) => d.id);
    const subIds = subs.map((s) => s.id);
    const [photos, subZones] = await Promise.all([
      dishIds.length
        ? repo(Media).find({
          where: { ownerType: MediaOwner.DISH, ownerId: In(dishIds), status: MediaStatus.READY },
          order: { sortOrder: 'ASC' },
        })
        : Promise.resolve([]),
      subIds.length ? repo(SubscriptionZone).find({ where: { subscriptionId: In(subIds) } }) : Promise.resolve([]),
    ]);

    const group = <T, K>(list: T[], key: (x: T) => K) => {
      const m = new Map<K, T[]>();
      for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
      return m;
    };
    const zonesBySub = group(subZones, (z) => z.subscriptionId);
    const photoMap = new Map<string, string>();
    for (const m of photos) {
      const card = (m.variants as Record<string, unknown> | null)?.card;
      if (typeof card === 'string' && !photoMap.has(m.ownerId)) photoMap.set(m.ownerId, card);
    }

    return {
      now,
      today,
      zoneNames: new Map(zones.map((z) => [z.id, z.name])),
      neighborhoods: new Map(neighborhoods.map((n) => [n.id, n])),
      categories: new Map(categories.map((c) => [c.id, c])),
      dishesByPos: group(dishes, (d) => d.posId),
      specials: new Map(specials.map((s) => [s.dishId, s])),
      photos: photoMap,
      overridesByPos: group(overrides, (o) => o.posId),
      holidays,
      closedReports: new Map(reports.map((r) => [r.posId, Number(r.n)])),
      confirmedOpen: new Set(specials.map((s) => s.posId)),
      adsByPos: new Map([...group(subs, (s) => s.posId)].map(([posId, list]) => [posId, list.map((s): PosAd => ({
        plan: s.plan, status: s.status, startDate: day(s.startDate)!, endDate: day(s.endDate)!,
        zoneIds: (zonesBySub.get(s.id) ?? []).map((z) => z.zoneId),
      }))])),
      vendors: new Map(vendors.map((v) => [v.id, v])),
      waitlisted: new Set(waitlist.map((w) => w.posId)),
      subscriptionsEnabled: setting?.value === true || setting?.value === 'true',
    };
  }

  /** Jours fériés du pays de la zone. */
  private async holidaysFor(zone: Zone): Promise<string[]> {
    const city = await this.ds.getRepository(City).findOne({ where: { id: zone.cityId }, select: { id: true, countryId: true } });
    if (!city) return [];
    const list = await this.ds.getRepository(PublicHoliday).find({ where: { countryId: city.countryId }, select: { date: true } });
    return list.map((h) => day(h.date)!);
  }

  // ---------------------------------------------------------------------------
  // Construction des vues
  // ---------------------------------------------------------------------------

  private visibilityOf(pos: PointOfSale, zoneId: string, ctx: FeedContext): VisibilityClass {
    const vendor = ctx.vendors.get(pos.vendorId);
    return getVisibilityClass({
      subscriptionsEnabled: ctx.subscriptionsEnabled,
      vendor: { subscriptionRequiredFrom: vendor?.subscriptionRequiredFrom?.toISOString() ?? null },
      ads: ctx.adsByPos.get(pos.id) ?? [],
      onActiveWaitlist: ctx.waitlisted.has(pos.id),
    }, zoneId, ctx.now);
  }

  private posSummary(pos: PointOfSale, ctx: FeedContext, dist: number | null): PosSummary {
    const openStatus = getOpenStatus({
      openingHours: (pos.openingHours ?? {}) as OpeningHours,
      holidayPolicy: pos.holidayPolicy,
      overrides: (ctx.overridesByPos.get(pos.id) ?? []).map((o) => ({
        businessDate: day(o.businessDate)!, isClosed: o.isClosed, ranges: (o.ranges as unknown as TimeRange[] | null) ?? null,
      })),
      holidays: ctx.holidays,
      closedReportsToday: ctx.closedReports.get(pos.id) ?? 0,
      confirmedOpenToday: ctx.confirmedOpen.has(pos.id),
    }, ctx.now);
    return {
      id: pos.id, slug: pos.slug, name: pos.name, type: pos.type,
      zoneName: ctx.zoneNames.get(pos.zoneId) ?? '',
      neighborhoodName: (pos.neighborhoodId && ctx.neighborhoods.get(pos.neighborhoodId)?.name) || null,
      distanceM: dist,
      openStatus,
      servesOnSite: pos.servesOnSite, servesTakeaway: pos.servesTakeaway, delivers: pos.delivers,
      acceptsCash: pos.acceptsCash, acceptsMomo: pos.acceptsMomo, hasPublicPlace: pos.hasPublicPlace,
    };
  }

  private dishCard(dish: Dish, ctx: FeedContext): DishCard {
    const special = ctx.specials.get(dish.id);
    const cat = dish.categoryId ? ctx.categories.get(dish.categoryId) : undefined;
    return {
      id: dish.id, slug: dish.slug, name: dish.name, description: dish.description,
      priceXof: special?.priceTodayXof ?? dish.priceXof, moment: dish.moment, categoryId: dish.categoryId,
      isSpecial: !!special, isSoldOut: day(dish.soldOutOn) === ctx.today,
      imageUrl: ctx.photos.get(dish.id) ?? null, illustrationKey: cat?.illustrationKey ?? null,
    };
  }

  private textMatches(q: string, pos: PointOfSale, dish: Dish, ctx: FeedContext): boolean {
    const needle = norm(q.trim());
    const cat = dish.categoryId ? ctx.categories.get(dish.categoryId) : undefined;
    const nb = pos.neighborhoodId ? ctx.neighborhoods.get(pos.neighborhoodId) : undefined;
    const hay = [pos.name, dish.name, cat?.name, ...(cat?.aliases ?? []), nb?.name, ...(nb?.aliases ?? [])]
      .filter((s): s is string => !!s).map(norm);
    return hay.some((h) => h.includes(needle)) || similarity(q, pos.name) >= 0.4;
  }

  /** Score de pertinence (0–1) des paliers Standard / Réduit. */
  private score(pos: PointOfSale, dist: number | null, hasSpecial: boolean, now: Date): number {
    const proximity = dist == null ? 0.5 : 1 - Math.min(dist, 3000) / 3000;
    const checkedDays = pos.pricesCheckedAt ? (now.getTime() - new Date(pos.pricesCheckedAt).getTime()) / 86_400_000 : 99;
    const freshness = checkedDays < 3 ? 1 : Math.max(0, 1 - (checkedDays - 3) / 11);
    const response = pos.responseRate ?? 0.7;
    const completeness = (pos.landmark ? 0.5 : 0) + (Object.keys(pos.openingHours ?? {}).length ? 0.5 : 0);
    let s = 0.4 * proximity + 0.2 * freshness + 0.15 * response + 0.15 * (hasSpecial ? 1 : 0) + 0.1 * completeness;
    if (checkedDays > BUSINESS_RULES.freshness.penaltyDays) s *= 0.5;
    if (pos.responseRate != null && pos.responseRate < BUSINESS_RULES.response.lowThreshold) s *= 0.6;
    return s;
  }
}
