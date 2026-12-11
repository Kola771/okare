/**
 * Environnement simulé de la phase 1, **côté serveur uniquement** (0ter.4) : les données fictives ne partent jamais
 * dans le JavaScript du navigateur. Le contexte de chaque appel (session, horloge, erreurs de test) vient des cookies,
 * lus par l'action `rpc` et transmis par AsyncLocalStorage.
 *
 * Réglages de test (cookies) : okare_mock_now (horloge fixe ISO), okare_mock_error = 1 (erreur serveur).
 * Délai simulé : variable d'environnement MOCK_DELAY_MS (défaut 0, 150 au plus).
 *
 * Identité : toujours le compte connecté au backend (GET /auth/me, chargé par l'action `rpc`), jamais un compte
 * de démonstration. Les modules pas encore branchés sur l'API travaillent sur leurs données fictives, mais au nom
 * de ce compte : sans compte, une action qui en demande un renvoie UNAUTHENTICATED.
 */
import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { db } from '@/mocks';
import type { User } from '@/shared/types';
import type { Me } from '../../dto';
import { ApiError, ERR } from '../../errors';

export const NOW_COOKIE = 'okare_mock_now';
export const ERROR_COOKIE = 'okare_mock_error';
export const DEVICE_COOKIE = 'okare_device';
/** JWT de l'API NestJS (phase 3), gardé en cookie httpOnly : jamais lisible par le JavaScript du navigateur. */
export const TOKEN_COOKIE = 'okare_token';

export interface CallContext {
  /** Compte connecté, lu sur l'API (undefined = pas encore chargé, null = visiteur). */
  me?: Me | null;
  /** JWT de l'API (cookie okare_token), transmis en `Authorization: Bearer` par `server/http.ts`. */
  token: string | null;
  /** IP du client (X-Forwarded-For), transmise à l'API pour la limite de débit et les sessions. */
  clientIp: string | null;
  userAgent: string | null;
  now: string | null;
  mockError: boolean;
  deviceId: string;
  /** Cookies à écrire à la fin de l'appel (connexion, déconnexion). */
  writes: { name: string; value: string | null }[];
}

export const context = new AsyncLocalStorage<CallContext>();

function ctx(): CallContext {
  return context.getStore() ?? {
    token: null, clientIp: null, userAgent: null, now: null, mockError: false, deviceId: 'server', writes: [],
  };
}

/** Contexte de l'appel en cours (cookies lus par l'action `rpc`). */
export const callContext = ctx;

/** Heure courante (ou horloge fixe de test). */
export function mockNow(): Date {
  const fixed = ctx().now;
  const d = fixed ? new Date(fixed) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

const DELAY = Math.min(150, Number(process.env.MOCK_DELAY_MS ?? 0));

/** Simule un aller-retour vers l'API puis exécute `fn` (ou lève l'erreur provoquée). */
export async function simulate<T>(fn: () => T): Promise<T> {
  if (DELAY > 0) await new Promise((r) => setTimeout(r, DELAY));
  if (ctx().mockError) throw new ApiError(ERR.SERVER, 'Le serveur ne répond pas. Réessaie.', 500);
  return fn();
}

/**
 * Compte connecté (venu du backend) sous forme de ligne `User` de la base fictive, pour les modules pas encore
 * branchés sur l'API. La ligne est créée à la première visite puis tenue à jour (rôle, nom, préférences).
 */
export function currentUser(): User | null {
  const me = ctx().me;
  if (!me) return null;
  const now = new Date().toISOString();
  let u = db.users.find((x) => x.id === me.id);
  if (!u) {
    u = {
      id: me.id, phone: null, email: null, googleSub: null, passwordHash: null, fullName: null, avatarMediaId: null,
      role: me.role, homeZoneId: null, budgetMaxXof: null, notifyFavorites: true, askFollowUp: true, notifyNews: false,
      phoneVerifiedAt: null, totpSecret: null, totpEnabledAt: null, isBlocked: false, blockedReason: null,
      lastSeenAt: now, createdAt: me.createdAt, updatedAt: now, deletedAt: null,
    };
    db.users.push(u);
  }
  Object.assign(u, {
    role: me.role, fullName: me.fullName, email: me.email, homeZoneId: me.homeZoneId, budgetMaxXof: me.budgetMaxXof,
    notifyFavorites: me.notifyFavorites, askFollowUp: me.askFollowUp, notifyNews: me.notifyNews,
  });
  return u;
}

/** Compte connecté obligatoire : UNAUTHENTICATED (401) sinon. */
export function requireUser(): User {
  const u = currentUser();
  if (!u) throw new ApiError(ERR.UNAUTHENTICATED, 'Connecte-toi pour continuer.', 401);
  return u;
}

/** Phase 1 : la base fictive vit en mémoire du serveur (gardée entre les requêtes, remise à zéro au redémarrage). */
export function hydrate(): void {}
export function persist(): void {}

export function deviceId(): string {
  return ctx().deviceId;
}

/** UUID v7 pour les lignes créées en phase 1. */
export function newId(): string {
  const hex = Date.now().toString(16).padStart(12, '0');
  const rnd = randomUUID().replace(/-/g, '');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${rnd.slice(0, 3)}-8${rnd.slice(3, 6)}-${rnd.slice(6, 18)}`;
}
