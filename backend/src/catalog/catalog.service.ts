import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, In, IsNull } from 'typeorm';
import { City } from '@/entities/city.entity';
import { DailySpecial } from '@/entities/daily-special.entity';
import { Dish, DishStatus } from '@/entities/dish.entity';
import { DishCategory } from '@/entities/dish-category.entity';
import { Media, MediaOwner, MediaStatus } from '@/entities/media.entity';
import { Neighborhood } from '@/entities/neighborhood.entity';
import { PointOfSale, PosStatus } from '@/entities/point-of-sale.entity';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { PosDayOverride } from '@/entities/pos-day-override.entity';
import { PublicHoliday } from '@/entities/public-holiday.entity';
import { Report, ReportReason } from '@/entities/report.entity';
import { Review, ReviewStatus } from '@/entities/review.entity';
import { User } from '@/entities/user.entity';
import { Setting } from '@/entities/setting.entity';
import { Subscription, SubscriptionStatus } from '@/entities/subscription.entity';
import { SubscriptionZone } from '@/entities/subscription-zone.entity';
import { Vendor } from '@/entities/vendor.entity';
import { WaitlistEntry, WaitlistStatus } from '@/entities/waitlist-entry.entity';
import { Zone } from '@/entities/zone.entity';
import { FeedQueryDto } from './dto/feed-query.dto';
import { ViewerQueryDto } from './dto/viewer-query.dto';
import type { DishCard, DishPage, FavoriteTodayView, FeedItem, FeedPage, GeoPoint, MapMarker, PosPage, PosSummary, Rating, ReviewView } from './catalog.types';
import { BUSINESS_RULES, type OpeningHours, type TimeRange } from './rules/business-rules';
import { getOpenStatus, isOpenNow, isOpenToday } from './rules/open-status';
import { addDays, businessDate } from './rules/time';
import { getVisibilityClass, isPromoted, tierOf, type PosAd, type VisibilityClass } from './rules/visibility';

const PAGE = 12;
/** La carte n'est pas paginée : au plus 200 marqueurs. */
const MAP_LIMIT = 200;

// shortcut: in-memory dedup, lost on restart — upgrade to Redis when running multiple instances
const qrSeen = new Map<string, number>();
const QR_TTL_MS = 3_600_000;
function qrDedup(deviceId: string, posId: string): boolean {
  const key = `${deviceId}|${posId}`;
  const now = Date.now();
  const last = qrSeen.get(key);
  if (last && now - last < QR_TTL_MS) return false;
  qrSeen.set(key, now);
  if (qrSeen.size > 10_000) {
    for (const [k, t] of qrSeen) { if (now - t > QR_TTL_MS) qrSeen.delete(k); }
  }
  return true;
}

/** Colonnes 'date' : chaîne 'YYYY-MM-DD' en PostgreSQL, parfois Date en MySQL. */
const day = (v: string | Date | null): string | null =>
  v == null ? null : typeof v === 'string' ? v.slice(0, 10) : v.toISOString().slice(0, 10);

/** Chemin public d'une photo (`/uploads/…`, complété par le front avec l'adresse de l'API), ou URL absolue telle quelle. */
function photoPath(variants: Record<string, unknown> | null | undefined): string | null {
  const v = variants?.card ?? variants?.medium;
  if (typeof v !== 'string' || !v) return null;
  return /^https?:/.test(v) ? v : `/uploads/${v}`;
}

/** Distance en mètres (formule de haversine). */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Hachage 32 bits non signé (FNV-1a) : sert à tirer un décalage stable à partir de l'id du point. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Point décalé de 200 à 400 m dans une direction fixe, dérivée de l'id du point : toujours le même résultat
 * pour un même point (impossible de retrouver la vraie position en rechargeant la page).
 */
export function offsetPointOf(pos: Pick<PointOfSale, 'id' | 'locationLat' | 'locationLng'>): GeoPoint {
  const { publicPointOffsetMinMeters: min, publicPointOffsetMaxMeters: max } = BUSINESS_RULES.privacy;
  const angle = ((fnv1a(`${pos.id}:angle`) % 3600) / 3600) * 2 * Math.PI;
  const dist = min + (fnv1a(`${pos.id}:dist`) % (max - min + 1));
  const dLat = (dist * Math.cos(angle)) / 111_320;
  const dLng = (dist * Math.sin(angle)) / (111_320 * Math.max(Math.cos((pos.locationLat * Math.PI) / 180), 0.01));
  return { lat: pos.locationLat + dLat, lng: pos.locationLng + dLng };
}

/**
 * Position publique (12.5). Un Particulier sans lieu public n'expose **jamais** sa vraie position :
 * on renvoie `publicPoint` s'il est enregistré, sinon un décalage stable calculé à la volée.
 */
export function publicPointOf(pos: PointOfSale): GeoPoint {
  if (pos.hasPublicPlace) return { lat: pos.locationLat, lng: pos.locationLng };
  if (pos.publicPointLat != null && pos.publicPointLng != null) {
    return { lat: pos.publicPointLat, lng: pos.publicPointLng };
  }
  return offsetPointOf(pos);
}

/** Marge ajoutée aux boîtes SQL : la position publique peut être à 400 m de la position stockée. */
const SQL_MARGIN_M = BUSINESS_RULES.privacy.publicPointOffsetMaxMeters;

/** Mètres → degrés de latitude / longitude autour d'une latitude donnée. */
const metersToDeg = (m: number, lat: number) => ({
  dLat: m / 111_320,
  dLng: m / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01)),
});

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

/**
 * Nom affiché de l'auteur d'un avis : prénom + initiale du nom (« Awa K. »), jamais le nom complet.
 * Sans nom renseigné : « Client OKARE ».
 */
export function authorNameOf(fullName: string | null | undefined): string {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Client OKARE';
  const cap = (s: string) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);
  const first = cap(parts[0]);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1].charAt(0).toLocaleUpperCase('fr')}.` : first;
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

/** Vue commune aux fiches point de vente et plat. */
interface PosView {
  summary: PosSummary;
  /** Position affichée : exacte, ou décalée (Particulier sans lieu public). */
  point: GeoPoint;
  /** Plats visibles : plats du jour d'abord, épuisés à la fin. */
  menu: DishCard[];
}

const pricesCheckedAtOf = (pos: PointOfSale): string | null =>
  pos.pricesCheckedAt ? new Date(pos.pricesCheckedAt).toISOString() : null;

/**
 * Catalogue public — moteur de l'accueil client (OKARE_SPEC.md 8.1, 8.2), fiche point de vente (1.2) et fiche plat (1.3).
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
    let result: { items: FeedItem[]; relaxed: boolean };
    try {
      result = await this.computeFeed(query, now);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Erreur lors du calcul du fil', error);
      throw new InternalServerErrorException('Impossible de charger les plats. Réessaie dans un instant.');
    }
    const start = query.cursor ? Number(query.cursor) : 0;
    const size = query.limit ?? PAGE;
    const items = result.items.slice(start, start + size);
    return {
      items, total: result.items.length,
      nextCursor: start + size < result.items.length ? String(start + size) : null,
      ...(result.relaxed ? { relaxed: true } : {}),
    };
  }

  /**
   * GET /catalog/map — marqueurs de la carte (1.4) : même moteur et même ordre que le fil, limité à 200.
   * La position est celle affichée (décalée pour un Particulier sans lieu public), jamais la vraie.
   */
  async getMap(query: FeedQueryDto, now = new Date()): Promise<MapMarker[]> {
    let result: { items: FeedItem[]; relaxed: boolean };
    try {
      result = await this.computeFeed(query, now);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Erreur lors du calcul de la carte', error);
      throw new InternalServerErrorException('Impossible de charger la carte. Réessaie dans un instant.');
    }
    return result.items.slice(0, MAP_LIMIT).map((it) => ({
      posId: it.pos.id, dishId: it.dish.id, slug: it.pos.slug, dishSlug: it.dish.slug,
      lat: it.point.lat, lng: it.point.lng, price: it.dish.priceXof, label: it.dish.name, posName: it.pos.name,
      distanceM: it.pos.distanceM, visibilityClass: it.visibilityClass, openState: it.pos.openStatus.state,
      isApproximate: it.isApproximate, illustrationKey: it.dish.illustrationKey,
    }));
  }

  /** Fil complet trié (partagé par la liste, la recherche et la carte). */
  async computeFeed(query: FeedQueryDto, now: Date): Promise<{ items: FeedItem[]; relaxed: boolean }> {
    let zone: Zone | null = null;
    if (query.zoneId) {
      zone = await this.ds.getRepository(Zone).findOne({ where: { id: query.zoneId } });
      if (!zone) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Zone introuvable.' });
    } else {
      if (query.lat != null && query.lng != null) {
        const loc = await this.locateZone(query.lat, query.lng);
        zone = await this.ds.getRepository(Zone).findOne({ where: { id: loc.zoneId } });
      }
      if (!zone) zone = await this.ds.getRepository(Zone).findOne({ where: { isActive: true }, order: { name: 'ASC' } });
      if (!zone) return { items: [], relaxed: false };
    }

    const today = businessDate(now);
    const viewer: GeoPoint | null =
      query.lat != null && query.lng != null ? { lat: query.lat, lng: query.lng } : zoneCenter(zone.boundaryGeoJson);
    const promotedHere = await this.promotedPosIds(zone.id, today);
    let candidates = await this.candidates(query, zone.id, viewer, promotedHere);
    const fallback = !candidates.length && !query.q && !query.bbox;
    if (fallback) {
      candidates = await this.ds.getRepository(PointOfSale).find({ where: { status: PosStatus.PUBLISHED } });
    }
    if (!candidates.length) return { items: [], relaxed: false };

    const ctx = await this.loadContext(candidates, zone, now, today);
    const radius = BUSINESS_RULES.search.nearbyRadiusMeters;
    const catKey = query.categoryId ? ctx.categories.get(query.categoryId)?.illustrationKey : undefined;
    const rows: (FeedItem & { tier: number; sortKey: number; unknown: boolean })[] = [];

    this.fillRows(rows, candidates, query, zone, ctx, viewer, radius, catKey, fallback, today, now, false);

    let relaxed = false;
    // Fallback progressif : d'abord la zone sans filtres stricts, puis tous les POS si la zone est vraiment vide
    if (!rows.length) {
      relaxed = true;
      this.fillRows(rows, candidates, query, zone, ctx, viewer, radius, catKey, fallback, today, now, true);
      if (!rows.length && !fallback) {
        const all = await this.ds.getRepository(PointOfSale).find({ where: { status: PosStatus.PUBLISHED } });
        const allCtx = await this.loadContext(all, zone, now, today);
        this.fillRows(rows, all, query, zone, allCtx, viewer, radius, catKey, true, today, now, true);
      }
    }

    rows.sort((a, b) => a.tier - b.tier || Number(a.unknown) - Number(b.unknown) || a.sortKey - b.sortKey);
    const items = rows.map(({ tier: _t, sortKey: _s, unknown: _u, ...item }) => item);
    return { items, relaxed };
  }

  /** Remplit `rows` avec les plats candidats. `relaxed` = ignorer moment, openNow et budget. */
  private fillRows(
    rows: (FeedItem & { tier: number; sortKey: number; unknown: boolean })[],
    candidates: PointOfSale[], query: FeedQueryDto, zone: Zone,
    ctx: FeedContext, viewer: GeoPoint | null, radius: number,
    catKey: string | null | undefined, fallback: boolean, today: string, now: Date,
    relaxed: boolean,
  ): void {
    const seen = new Set(rows.map((r) => r.pos.id));
    for (const pos of candidates) {
      if (seen.has(pos.id)) continue;
      const inZone = pos.zoneId === zone.id;
      const cls = this.visibilityOf(pos, zone.id, ctx);
      const pt = publicPointOf(pos);
      const dist = viewer ? distanceM(viewer, pt) : null;
      const inPerimeter = fallback || (query.bbox
        ? pt.lng >= query.bbox[0] && pt.lat >= query.bbox[1] && pt.lng <= query.bbox[2] && pt.lat <= query.bbox[3]
        : inZone || isPromoted(cls) || (dist != null && dist <= radius) || !!query.q);
      if (!inPerimeter) continue;

      const summary = this.posSummary(pos, ctx, dist);
      const unknown = summary.openStatus.state === 'UNKNOWN';
      if (!relaxed) {
        if (!isOpenToday(summary.openStatus.state) && !unknown) continue;
        if (query.openNow === true && !isOpenNow(summary.openStatus.state) && !unknown) continue;
      }

      const dishes = (ctx.dishesByPos.get(pos.id) ?? [])
        .map((d) => ({ d, card: this.dishCard(d, ctx) }))
        .filter(({ d, card }) =>
          !card.isSoldOut
          && (relaxed || query.budgetMin == null || card.priceXof >= query.budgetMin)
          && (relaxed || query.budgetMax == null || card.priceXof <= query.budgetMax)
          && (relaxed || !query.moment || d.moment === query.moment || d.moment === 'ALL_DAY')
          && (relaxed || !query.categoryId || d.categoryId === query.categoryId || (!!catKey && card.illustrationKey === catKey))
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
  }

  // ---------------------------------------------------------------------------
  // Fiche point de vente (1.2)
  // ---------------------------------------------------------------------------

  /**
   * GET /catalog/pos/:slug — page publique d'un point de vente (écran 2 / D2).
   *
   * - recherche par slug, points PUBLISHED et non supprimés seulement (sinon 404) ;
   * - distance depuis le client, sinon depuis le centre de la zone du point ;
   * - Particulier sans lieu public : ni repère (`landmark`), ni vraie position (point décalé) ;
   * - menu : plats publiés, plats du jour d'abord, plats épuisés en dernier ;
   * - note et 3 derniers avis seulement à partir de 5 avis publiés.
   */
  async getPos(slug: string, viewerQuery: ViewerQueryDto = {}, now = new Date()): Promise<PosPage> {
    const pos = await this.findPublishedPos(slug, "Ce point de vente n'existe pas ou n'est plus en ligne.");

    try {
      const [view, rating, coverUrl, photos] = await Promise.all([
        this.loadPosView(pos, viewerQuery, now),
        this.ratingOf(pos.id),
        this.coverUrlOf(pos.coverMediaId),
        this.posPhotos(pos.id, pos.coverMediaId),
      ]);

      return {
        pos: {
          ...view.summary,
          description: pos.description,
          landmark: pos.hasPublicPlace ? pos.landmark : null,
          point: view.point,
          isApproximate: !pos.hasPublicPlace,
          openingHours: (pos.openingHours ?? {}) as OpeningHours,
          pricesCheckedAt: pricesCheckedAtOf(pos),
          identityChecked: !!pos.identityCheckedAt,
          rating,
          qrCode: pos.qrCode,
          coverUrl,
          photos,
        },
        menu: view.menu,
        recentReviews: rating ? await this.recentReviews(pos.id, 3) : [],
      };
    } catch (error) {
      this.logger.error(`Erreur lors de la construction de la fiche « ${slug} »`, error);
      throw new InternalServerErrorException('Impossible de charger ce point de vente. Réessaie dans un instant.');
    }
  }

  /**
   * GET /catalog/pos/:slug/dish/:dishSlug — fiche publique d'un plat (1.3).
   * Le plat doit être publié, non supprimé, et son point publié ; sinon 404.
   */
  async getDish(slug: string, dishSlug: string, viewerQuery: ViewerQueryDto = {}, now = new Date()): Promise<DishPage> {
    const NOT_ON_MENU = "Ce plat n'est plus au menu.";
    const pos = await this.findPublishedPos(slug, NOT_ON_MENU);

    let view: PosView;
    let dish: DishCard | undefined;
    let rating: Rating;
    try {
      view = await this.loadPosView(pos, viewerQuery, now);
      dish = view.menu.find((d) => d.slug === dishSlug);
      rating = dish ? await this.ratingOf(pos.id, dish.id) : null;
    } catch (error) {
      this.logger.error(`Erreur lors de la construction de la fiche du plat « ${slug}/${dishSlug} »`, error);
      throw new InternalServerErrorException('Impossible de charger ce plat. Réessaie dans un instant.');
    }
    if (!dish) throw new NotFoundException({ code: 'NOT_FOUND', message: NOT_ON_MENU });
    const dishId = dish.id;

    const s = view.summary;
    return {
      dish: { ...dish, photos: dish.imageUrl ? [dish.imageUrl] : [] },
      pos: {
        id: s.id, slug: s.slug, name: s.name, type: s.type, distanceM: s.distanceM, openStatus: s.openStatus,
        servesOnSite: s.servesOnSite, servesTakeaway: s.servesTakeaway, delivers: s.delivers,
        acceptsCash: s.acceptsCash, acceptsMomo: s.acceptsMomo, hasPublicPlace: s.hasPublicPlace,
      },
      others: view.menu.filter((d) => d.id !== dishId),
      pricesCheckedAt: pricesCheckedAtOf(pos),
      rating,
    };
  }

  /** GET /catalog/zones — zones actives avec centre calculé et quartiers (public). */
  async getZones(): Promise<{ id: string; name: string; code: string; center: GeoPoint | null; neighborhoods: string[] }[]> {
    const zones = await this.ds.getRepository(Zone).find({ where: { isActive: true }, order: { name: 'ASC' } });
    const zoneIds = zones.map((z) => z.id);
    const nbs = zoneIds.length
      ? await this.ds.getRepository(Neighborhood).find({ where: { zoneId: In(zoneIds) }, select: { zoneId: true, name: true } })
      : [];
    const nbMap = new Map<string, string[]>();
    for (const n of nbs) {
      const list = nbMap.get(n.zoneId);
      if (list) list.push(n.name); else nbMap.set(n.zoneId, [n.name]);
    }
    return zones.map((z) => ({
      id: z.id, name: z.name, code: z.code,
      center: zoneCenter(z.boundaryGeoJson),
      neighborhoods: nbMap.get(z.id) ?? [],
    }));
  }

  /** GET /catalog/locate — zone la plus proche d'une position (distance au centre, en attendant PostGIS). */
  async locateZone(lat: number, lng: number): Promise<{ zoneId: string; zoneName: string; outside: boolean }> {
    const zones = await this.ds.getRepository(Zone).find({ where: { isActive: true } });
    if (!zones.length) throw new NotFoundException('Aucune zone active.');
    const pt: GeoPoint = { lat, lng };
    const withCenter = zones
      .map((z) => ({ z, c: zoneCenter(z.boundaryGeoJson) }))
      .filter((x): x is { z: Zone; c: GeoPoint } => x.c !== null);
    if (!withCenter.length) return { zoneId: zones[0].id, zoneName: zones[0].name, outside: true };
    withCenter.sort((a, b) => distanceM(pt, a.c) - distanceM(pt, b.c));
    const best = withCenter[0];
    return { zoneId: best.z.id, zoneName: best.z.name, outside: distanceM(pt, best.c) > 1500 };
  }

  /** Point publié cherché par son slug ; 404 avec `notFoundMessage` sinon. */
  private async findPublishedPos(slug: string, notFoundMessage: string): Promise<PointOfSale> {
    const pos = await this.ds.getRepository(PointOfSale)
      .findOne({ where: { slug, status: PosStatus.PUBLISHED } })
      .catch((error: unknown) => {
        this.logger.error(`Erreur lors de la recherche du point « ${slug} »`, error);
        throw new InternalServerErrorException('Impossible de charger ce point de vente. Réessaie dans un instant.');
      });
    if (!pos) throw new NotFoundException({ code: 'NOT_FOUND', message: notFoundMessage });
    return pos;
  }

  /**
   * Partie commune des fiches point de vente et plat : résumé du point (statut d'ouverture, distance),
   * position affichée et menu visible trié.
   */
  private async loadPosView(pos: PointOfSale, viewerQuery: ViewerQueryDto, now: Date): Promise<PosView> {
    const zone = await this.ds.getRepository(Zone).findOneOrFail({ where: { id: pos.zoneId } });
    const ctx = await this.loadContext([pos], zone, now, businessDate(now));

    const viewer: GeoPoint | null = viewerQuery.lat != null && viewerQuery.lng != null
      ? { lat: viewerQuery.lat, lng: viewerQuery.lng }
      : zoneCenter(zone.boundaryGeoJson);
    const point = publicPointOf(pos);
    const summary = this.posSummary(pos, ctx, viewer ? distanceM(viewer, point) : null);

    const menu = (ctx.dishesByPos.get(pos.id) ?? [])
      .map((d) => this.dishCard(d, ctx))
      // tri stable : l'ordre du vendeur (sortOrder) est gardé à l'intérieur de chaque groupe
      .sort((a, b) => Number(b.isSpecial) - Number(a.isSpecial) || Number(a.isSoldOut) - Number(b.isSoldOut));

    return { summary, point, menu };
  }

  /** Note moyenne des avis publiés (du point, ou d'un seul plat) ; null en dessous du seuil d'affichage (5 avis). */
  private async ratingOf(posId: string, dishId?: string): Promise<Rating> {
    const qb = this.ds.getRepository(Review).createQueryBuilder('r')
      .select('COUNT(*)', 'count')
      .addSelect('AVG(r.rating)', 'avg')
      .where('r.posId = :posId', { posId })
      .andWhere('r.status = :published', { published: ReviewStatus.PUBLISHED });
    if (dishId) qb.andWhere('r.dishId = :dishId', { dishId });
    const row = await qb
      .getRawOne<{ count: string | number; avg: string | number | null }>();
    const count = Number(row?.count ?? 0);
    if (count < BUSINESS_RULES.reviews.minToDisplay) return null;
    return { avg: Math.round(Number(row?.avg ?? 0) * 10) / 10, count };
  }

  /** Derniers avis publiés, avec le nom du plat et l'auteur affiché « Prénom I. ». */
  private async recentReviews(posId: string, limit: number): Promise<ReviewView[]> {
    const rows = await this.ds.getRepository(Review).createQueryBuilder('r')
      .leftJoin(User, 'u', 'u.id = r.userId')
      .leftJoin(Dish, 'd', 'd.id = r.dishId')
      // alias échappés par TypeORM (compatibles PostgreSQL et MySQL)
      .select('r.id', 'id')
      .addSelect('r.rating', 'rating')
      .addSelect('r.comment', 'comment')
      .addSelect('r.createdAt', 'createdAt')
      .addSelect('r.vendorReply', 'vendorReply')
      .addSelect('u.fullName', 'fullName')
      .addSelect('d.name', 'dishName')
      .where('r.posId = :posId', { posId })
      .andWhere('r.status = :published', { published: ReviewStatus.PUBLISHED })
      .orderBy('r.createdAt', 'DESC')
      .limit(limit)
      .getRawMany<{
        id: string; rating: number | string; comment: string | null; createdAt: Date | string;
        vendorReply: string | null; fullName: string | null; dishName: string | null;
      }>();
    return rows.map((r) => ({
      id: r.id,
      rating: Number(r.rating),
      comment: r.comment,
      authorName: authorNameOf(r.fullName),
      dishName: r.dishName ?? null,
      createdAt: new Date(r.createdAt).toISOString(),
      vendorReply: r.vendorReply,
    }));
  }

  /** Photo de l'entrée : chemin du média de couverture s'il est prêt et non supprimé. */
  private async coverUrlOf(mediaId: string | null): Promise<string | null> {
    if (!mediaId) return null;
    const m = await this.ds.getRepository(Media).findOne({
      where: { id: mediaId, status: MediaStatus.READY, deletedAt: IsNull() },
      select: { id: true, variants: true },
    });
    return photoPath(m?.variants);
  }

  /** Toutes les photos validées d'un point de vente (cover en premier). */
  private async posPhotos(posId: string, coverMediaId: string | null): Promise<string[]> {
    const rows = await this.ds.getRepository(Media).find({
      where: { ownerType: MediaOwner.POS, ownerId: posId, status: MediaStatus.READY, deletedAt: IsNull() },
      select: { id: true, variants: true, sortOrder: true },
      order: { sortOrder: 'ASC' },
    });
    if (coverMediaId) {
      const ci = rows.findIndex((m) => m.id === coverMediaId);
      if (ci > 0) rows.unshift(...rows.splice(ci, 1));
    }
    return rows.map((m) => photoPath(m.variants)).filter((p): p is string => p !== null);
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
   *
   * Les boîtes portent sur la position stockée et sont élargies de 400 m : la position publique (décalée pour
   * un Particulier sans lieu public) peut en être éloignée d'autant. Le filtre exact est refait en mémoire.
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
      const m = metersToDeg(SQL_MARGIN_M, (s + n) / 2);
      qb.andWhere(`${lat} BETWEEN :s AND :n`, { s: s - m.dLat, n: n + m.dLat })
        .andWhere(`${lng} BETWEEN :w AND :e`, { w: w - m.dLng, e: e + m.dLng });
    } else if (!query.q) {
      qb.andWhere(new Brackets((b) => {
        b.where('p.zoneId = :zoneId', { zoneId });
        if (promoted.length) b.orWhere('p.id IN (:...promoted)', { promoted });
        if (viewer) {
          const { dLat, dLng } = metersToDeg(BUSINESS_RULES.search.nearbyRadiusMeters + SQL_MARGIN_M, viewer.lat);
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
          where: { ownerType: MediaOwner.DISH, ownerId: In(dishIds), status: MediaStatus.READY, deletedAt: IsNull() },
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
      const path = photoPath(m.variants);
      if (path && !photoMap.has(m.ownerId)) photoMap.set(m.ownerId, path);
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

  /**
   * Favoris enrichis du jour : résumé du point, plat du jour, statut d'ouverture.
   * Appelé par le FavoritesController — les données lourdes (zone, specials) sont chargées en lot.
   */
  async favoritesToday(
    posIds: string[],
    notifyMap: Map<string, boolean>,
    viewer?: { lat: number; lng: number } | null,
  ): Promise<FavoriteTodayView[]> {
    if (!posIds.length) return [];
    const poses = await this.ds.getRepository(PointOfSale).find({
      where: { id: In(posIds), status: PosStatus.PUBLISHED },
    });
    if (!poses.length) return [];

    const zone = await this.ds.getRepository(Zone).findOneOrFail({ where: { id: poses[0].zoneId } });
    const now = new Date();
    const ctx = await this.loadContext(poses, zone, now, businessDate(now));
    const viewerPt: GeoPoint | null = viewer?.lat != null && viewer?.lng != null
      ? { lat: viewer.lat, lng: viewer.lng }
      : zoneCenter(zone.boundaryGeoJson);

    const coverIds = poses.map((p) => p.coverMediaId).filter((id): id is string => !!id);
    const posesWithoutCover = poses.filter((p) => !p.coverMediaId).map((p) => p.id);
    const [coverMedias, fallbackMedias] = await Promise.all([
      coverIds.length
        ? this.ds.getRepository(Media).find({
            where: { id: In(coverIds), status: MediaStatus.READY, deletedAt: IsNull() },
            select: { id: true, variants: true },
          })
        : Promise.resolve([]),
      posesWithoutCover.length
        ? this.ds.getRepository(Media).find({
            where: { ownerType: MediaOwner.POS, ownerId: In(posesWithoutCover), status: MediaStatus.READY, deletedAt: IsNull() },
            select: { ownerId: true, variants: true },
            order: { sortOrder: 'ASC' },
          })
        : Promise.resolve([]),
    ]);
    const coverMap = new Map(coverMedias.map((m) => [m.id, photoPath(m.variants)]));
    const fallbackMap = new Map<string, string>();
    for (const m of fallbackMedias) {
      const path = photoPath(m.variants);
      if (path && !fallbackMap.has(m.ownerId)) fallbackMap.set(m.ownerId, path);
    }

    return poses.map((pos) => {
      const point = publicPointOf(pos);
      const dist = viewerPt ? distanceM(viewerPt, point) : null;
      const summary = this.posSummary(pos, ctx, dist);
      const dishes = ctx.dishesByPos.get(pos.id) ?? [];
      const special = dishes.find((d) => ctx.specials.has(d.id));
      const coverUrl = (pos.coverMediaId && coverMap.get(pos.coverMediaId)) ?? fallbackMap.get(pos.id) ?? null;
      return {
        pos: { ...summary, coverUrl },
        special: special ? this.dishCard(special, ctx) : null,
        notifyDaily: notifyMap.get(pos.id) ?? true,
      };
    }).sort((a, b) => Number(!!b.special) - Number(!!a.special));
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

  /**
   * QR code (12.6) : cherche le POS par code, incrémente qrScans (une fois par appareil/heure via deviceId).
   * Public, sans auth.
   */
  async resolveQr(code: string, deviceId: string | null): Promise<{ slug: string | null; unavailable: boolean }> {
    const pos = await this.ds.getRepository(PointOfSale).findOneBy({ qrCode: code.toUpperCase() });
    if (!pos || pos.deletedAt) return { slug: null, unavailable: false };
    if (pos.status === PosStatus.PUBLISHED && deviceId && qrDedup(deviceId, pos.id)) {
      const today = businessDate(new Date());
      const repo = this.ds.getRepository(PosDailyStats);
      try {
        let row = await repo.findOneBy({ posId: pos.id, businessDate: today });
        if (row) {
          row.qrScans += 1;
          await repo.save(row);
        } else {
          row = repo.create({ posId: pos.id, businessDate: today, qrScans: 1 });
          await repo.save(row);
        }
      } catch (e) {
        this.logger.warn(`QR scan count failed for ${pos.id}`, e);
      }
    }
    return { slug: pos.slug, unavailable: pos.status !== PosStatus.PUBLISHED };
  }
}
