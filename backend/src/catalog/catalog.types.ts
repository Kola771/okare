/**
 * Vues publiques du catalogue — même forme que `frontend/src/lib/api/dto.ts`
 * (FeedItem, FeedPage, PosSummary, DishCard). Toute modification doit être faite des deux côtés.
 */
import type { OpeningHours } from './rules/business-rules';
import type { OpenStatus } from './rules/open-status';
import type { VisibilityClass } from './rules/visibility';
import type { MealMoment } from '@/entities/dish.entity';
import type { PosType } from '@/entities/point-of-sale.entity';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface DishCard {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  priceXof: number;
  moment: MealMoment;
  categoryId: string | null;
  isSpecial: boolean;
  isSoldOut: boolean;
  imageUrl: string | null;
  illustrationKey: string | null;
}

export interface PosSummary {
  id: string;
  slug: string;
  name: string;
  type: PosType;
  zoneName: string;
  neighborhoodName: string | null;
  distanceM: number | null;
  openStatus: OpenStatus;
  servesOnSite: boolean;
  servesTakeaway: boolean;
  delivers: boolean;
  acceptsCash: boolean;
  acceptsMomo: boolean;
  hasPublicPlace: boolean;
}

export interface FeedItem {
  pos: PosSummary;
  dish: DishCard;
  visibilityClass: VisibilityClass;
  isPromoted: boolean;
  /** Position affichée : exacte, ou décalée (Particulier sans lieu public). */
  point: GeoPoint;
  isApproximate: boolean;
}

/** Avis public, auteur affiché « Prénom I. ». */
export interface ReviewView {
  id: string;
  rating: number;
  comment: string | null;
  authorName: string;
  dishName: string | null;
  createdAt: string;
  vendorReply: string | null;
}

/** Note affichée : null tant qu'il y a moins de 5 avis publiés. */
export type Rating = { avg: number; count: number } | null;

/** Page publique d'un point de vente (GET /catalog/pos/:slug) — même forme que `PosPage` du frontend. */
export interface PosPage {
  pos: PosSummary & {
    description: string | null;
    /** null si le point n'a pas de lieu public (adresse jamais publiée). */
    landmark: string | null;
    /** Position affichée : exacte, ou décalée (Particulier sans lieu public). */
    point: GeoPoint;
    isApproximate: boolean;
    openingHours: OpeningHours;
    pricesCheckedAt: string | null;
    identityChecked: boolean;
    rating: Rating;
    qrCode: string;
    /** Photo de l'entrée (variante `card`), null si aucune. */
    coverUrl: string | null;
    /** Toutes les photos validées du point (cover en premier), chemins relatifs `/uploads/…`. */
    photos: string[];
  };
  menu: DishCard[];
  recentReviews: ReviewView[];
}

/** Fiche publique d'un plat (GET /catalog/pos/:slug/dish/:dishSlug) — même forme que `DishPage` du frontend. */
export interface DishPage {
  dish: DishCard & { photos: string[] };
  pos: Pick<PosSummary, 'id' | 'slug' | 'name' | 'type' | 'distanceM' | 'openStatus' | 'servesOnSite' | 'servesTakeaway'
    | 'delivers' | 'acceptsCash' | 'acceptsMomo' | 'hasPublicPlace'>;
  /** Autres plats visibles du même point, plats du jour d'abord, épuisés à la fin. */
  others: DishCard[];
  pricesCheckedAt: string | null;
  /** Note du plat (avis publiés sur ce plat) ; null sous le seuil d'affichage. */
  rating: Rating;
}

/** Marqueur de la carte (GET /catalog/map) — même forme que `MapMarker` du frontend. */
export interface MapMarker {
  posId: string;
  dishId: string;
  slug: string;
  dishSlug: string;
  /** Position affichée : exacte, ou décalée (Particulier sans lieu public). */
  lat: number;
  lng: number;
  price: number;
  label: string;
  posName: string;
  distanceM: number | null;
  visibilityClass: VisibilityClass;
  openState: OpenStatus['state'];
  isApproximate: boolean;
  illustrationKey: string | null;
}

export interface FeedPage {
  items: FeedItem[];
  nextCursor: string | null;
  total: number;
  /** true si les filtres ont été relâchés pour trouver des résultats. */
  relaxed?: boolean;
}

/** Favori enrichi (GET /favorites/today) — même forme que `FavoriteToday` du frontend. */
export interface FavoriteTodayView {
  pos: PosSummary & { coverUrl: string | null };
  special: DishCard | null;
  notifyDaily: boolean;
}
