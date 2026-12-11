/**
 * Client HTTP de l'API NestJS (phase 3), **côté serveur Next uniquement** (BFF).
 *
 * - L'URL de l'API vient de `OKARE_API_URL`, définie dans frontend/.env.local (modèle : .env.example),
 *   ex. http://localhost:4001/api/v1. Elle est obligatoire : sans elle, tout appel échoue avec un message clair.
 * - Le JWT est lu dans le cookie httpOnly `okare_token` (via le contexte de l'action `rpc`) et envoyé
 *   en `Authorization: Bearer`. Le navigateur ne voit jamais le jeton.
 * - Les erreurs de l'API `{ code, message, details }` deviennent des `ApiError` avec les codes du front.
 */
import 'server-only';
import { cache } from 'react';
import { ApiError, ERR } from '../errors';
import type { Me } from '../dto';
import { callContext, TOKEN_COOKIE } from './mock/runtime';

const BASE = process.env.OKARE_API_URL?.replace(/\/+$/, '') ?? '';
const TIMEOUT_MS = 15_000;

/** Vrai si `OKARE_API_URL` est défini : sinon les écrans du catalogue lisent encore les données fictives. */
export const backendEnabled = (): boolean => BASE !== '';

const MISSING_URL = "OKARE_API_URL n'est pas défini : crée frontend/.env.local (voir .env.example) puis redémarre le front.";
if (!BASE) console.error(`[api] ${MISSING_URL}`);

/** Codes de l'API (NestJS) → codes de l'interface (errors.ts). */
const CODE_MAP: Record<string, string> = {
  VALIDATION_ERROR: ERR.VALIDATION,
  BAD_REQUEST: ERR.VALIDATION,
  UNAUTHORIZED: ERR.UNAUTHENTICATED,
  FORBIDDEN: ERR.FORBIDDEN,
  NOT_FOUND: ERR.NOT_FOUND,
  CONFLICT: ERR.CONFLICT,
  INTERNAL_ERROR: ERR.SERVER,
};

const DEFAULT_MESSAGES: Record<number, string> = {
  401: 'Connecte-toi pour continuer.',
  403: 'Accès refusé.',
  404: 'Introuvable.',
  429: 'Trop de tentatives. Patiente une minute puis réessaie.',
};

interface ApiErrorBody {
  code?: string;
  message?: string | string[];
  details?: unknown;
}

type Params = Record<string, string | number | boolean | readonly (string | number)[] | null | undefined>;

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequest {
  method?: Method;
  body?: unknown;
  /** Valeurs vides ignorées ; tableaux joints par des virgules (ex. bbox). */
  query?: Params;
  /** false : n'envoie pas le jeton (routes publiques). Défaut : envoyé s'il existe. */
  auth?: boolean;
}

/** Appelle `path` (relatif à /api/v1) et renvoie le JSON, ou lève une `ApiError`. */
export async function api<T>(path: string, req: ApiRequest = {}): Promise<T> {
  if (!BASE) throw new ApiError(ERR.SERVER, MISSING_URL, 500);
  const ctx = callContext();

  const url = new URL(BASE + (path.startsWith('/') ? path : `/${path}`));
  for (const [k, v] of Object.entries(req.query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }

  const headers: Record<string, string> = { accept: 'application/json' };
  if (req.body !== undefined) headers['content-type'] = 'application/json';
  if (req.auth !== false && ctx.token) headers.authorization = `Bearer ${ctx.token}`;
  if (ctx.deviceId) headers['x-okare-device'] = ctx.deviceId;
  if (ctx.clientIp) headers['x-forwarded-for'] = ctx.clientIp;
  if (ctx.userAgent) headers['user-agent'] = ctx.userAgent;

  let res: Response;
  try {
    res = await fetch(url, {
      method: req.method ?? 'GET',
      headers,
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    console.error(`[api] ${req.method ?? 'GET'} ${path}`, e);
    throw new ApiError(ERR.SERVER, 'Le serveur ne répond pas. Réessaie dans un instant.', 503);
  }

  const text = await res.text();
  const json: unknown = text ? safeJson(text) : null;

  if (!res.ok) {
    const b = (json ?? {}) as ApiErrorBody;
    const code = (b.code && (CODE_MAP[b.code] ?? b.code)) || statusCode(res.status);
    const msg = Array.isArray(b.message) ? b.message[0] : b.message;
    throw new ApiError(code, msg || DEFAULT_MESSAGES[res.status] || 'Une erreur est survenue. Réessaie dans un instant.', res.status, b.details);
  }
  return json as T;
}

/** GET public (sans jeton) sur l'API ; lève une `ApiError` au format de l'interface en cas d'échec. */
export function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  return api<T>(path, { query: params, auth: false });
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Upload multipart (fichier) vers l'API. `dataUrl` = `data:image/...;base64,...`. */
export async function apiUpload<T>(path: string, dataUrl: string, fileName: string): Promise<T> {
  if (!BASE) throw new ApiError(ERR.SERVER, MISSING_URL, 500);
  const ctx = callContext();
  const [header, b64] = dataUrl.split(',');
  const mime = header.match(/data:(.*?);/)?.[1] ?? 'image/jpeg';
  const buf = Buffer.from(b64, 'base64');
  const boundary = `----okare${Date.now()}`;
  const parts = [`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: ${mime}\r\n\r\n`];
  const body = Buffer.concat([Buffer.from(parts[0]), buf, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const headers: Record<string, string> = { 'content-type': `multipart/form-data; boundary=${boundary}`, accept: 'application/json' };
  if (ctx.token) headers.authorization = `Bearer ${ctx.token}`;
  const res = await fetch(new URL(BASE + path), { method: 'POST', headers, body, cache: 'no-store', signal: AbortSignal.timeout(30_000) });
  const json = safeJson(await res.text()) as T;
  if (!res.ok) {
    const b = (json ?? {}) as ApiErrorBody;
    throw new ApiError((b.code && (CODE_MAP[b.code] ?? b.code)) || statusCode(res.status), (Array.isArray(b.message) ? b.message[0] : b.message) || 'Upload échoué.', res.status);
  }
  return json;
}

function statusCode(status: number): string {
  if (status === 400) return ERR.VALIDATION;
  if (status === 401) return ERR.UNAUTHENTICATED;
  if (status === 403) return ERR.FORBIDDEN;
  if (status === 404) return ERR.NOT_FOUND;
  if (status === 409) return ERR.CONFLICT;
  return ERR.SERVER;
}

/**
 * Enregistre (ou efface avec null) le JWT et le compte de l'appel en cours : le cookie httpOnly est écrit
 * à la fin de l'action `rpc`.
 */
export function setSession(token: string | null, me: Me | null): void {
  const c = callContext();
  c.token = token;
  c.me = me;
  c.writes.push({ name: TOKEN_COOKIE, value: token });
}

const pending = new WeakMap<object, Promise<Me | null>>();

/**
 * GET /auth/me mémorisé pendant le rendu serveur d'une page (React `cache`) : le layout, la garde d'accès et
 * chaque fonction appelée par la page partagent un seul aller-retour vers l'API au lieu d'un par appel.
 * Hors rendu (action déclenchée par un clic), `cache` ne mémorise pas : un appel par action.
 */
// Le jeton sert de clé de cache ; `api` l'envoie depuis le contexte de l'appel (c'est le même).
const fetchMe = cache((_token: string) => api<Me>('/auth/me'));

/**
 * Compte connecté (GET /auth/me), chargé une seule fois par appel `rpc`.
 * null si pas de jeton, ou si l'API le refuse (401 : expiré, révoqué, compte supprimé ou bloqué → cookie effacé).
 * Une panne de l'API remonte en erreur : on ne transforme jamais une panne en déconnexion.
 */
export function loadSession(): Promise<Me | null> {
  const c = callContext();
  if (c.me !== undefined) return Promise.resolve(c.me);
  if (!c.token) {
    c.me = null;
    return Promise.resolve(null);
  }
  let p = pending.get(c);
  if (!p) {
    p = fetchMe(c.token).then(
      (me) => { c.me = me; return me; },
      (e) => {
        if (e instanceof ApiError && e.status === 401) { setSession(null, null); return null; }
        throw e;
      },
    );
    pending.set(c, p);
  }
  return p;
}
