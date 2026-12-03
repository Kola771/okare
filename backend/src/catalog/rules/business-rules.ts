/**
 * Constantes métier utilisées par le moteur du catalogue public (OKARE_SPEC.md section 23).
 * Copie du sous-ensemble utile de `frontend/src/shared/business-rules.ts` — garder les deux alignés.
 */

/** Heure de Porto-Novo : UTC+1, sans heure d'été. */
export const TZ_OFFSET_MINUTES = 60;

export const BUSINESS_RULES = {
  response: { lowThreshold: 0.5 },
  freshness: { penaltyDays: 14 },
  hours: { closingSoonMinutes: 30, closedTodayReportThreshold: 2 },
  search: { nearbyRadiusMeters: 1500 },
  /** Décalage de la position affichée d'un Particulier sans lieu public (12.5) : entre min et max mètres. */
  privacy: { publicPointOffsetMinMeters: 200, publicPointOffsetMaxMeters: 400 },
  /** Nombre d'avis publiés à partir duquel la note est affichée (9.6). */
  reviews: { minToDisplay: 5 },
};

export type BusinessRules = typeof BUSINESS_RULES;

/** Types partagés avec le frontend (`frontend/src/shared/types`). */
export type Uuid = string;
export type BusinessDate = string;
export type IsoDateTime = string;
export type TimeRange = [string, string];
export type OpeningHours = Partial<Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', TimeRange[]>>;
export type HolidayPolicy = 'OPEN' | 'CLOSED' | 'UNKNOWN';
export type AdPlan = 'DAY' | 'PERIOD' | 'MONTH' | 'PREMIUM';
export type SubscriptionStatus = 'PENDING_PAYMENT' | 'PAID' | 'ENDED' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';
export interface PosDayOverride {
  businessDate: BusinessDate;
  isClosed: boolean;
  ranges: TimeRange[] | null;
}
