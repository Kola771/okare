/**
 * Appels HTTP vers l'API NestJS (phase 3), côté serveur uniquement.
 *
 * Activé par la variable d'environnement `OKARE_API_URL` (ex. http://localhost:4001/api/v1).
 * Sans elle, les fonctions de `server/*` continuent de lire les données fictives : on peut brancher
 * les écrans un par un sans casser les autres.
 */
import 'server-only';
import { ApiError, ERR } from '../errors';

const BASE = process.env.OKARE_API_URL?.replace(/\/+$/, '') ?? '';

/** Vrai si les appels doivent partir vers le backend. */
export const backendEnabled = (): boolean => BASE !== '';

type Params = Record<string, string | number | boolean | readonly (string | number)[] | null | undefined>;

/** Paramètres d'URL : valeurs vides ignorées, tableaux joints par des virgules (ex. bbox). */
function toSearch(params: Params): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v == null || v === '') continue;
    sp.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** Code d'erreur de l'API NestJS ({ code, message }) → code compris par l'interface. */
function toErrCode(status: number, code: unknown): string {
  if (code === 'VALIDATION_ERROR' || status === 400 || status === 422) return ERR.VALIDATION;
  if (status === 401) return ERR.UNAUTHENTICATED;
  if (status === 403) return ERR.FORBIDDEN;
  if (status === 404) return ERR.NOT_FOUND;
  if (status === 409) return ERR.CONFLICT;
  return ERR.SERVER;
}

/** GET sur l'API ; lève une `ApiError` au format de l'interface en cas d'échec. */
export async function apiGet<T>(path: string, params: Params = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${toSearch(params)}`, { headers: { accept: 'application/json' }, cache: 'no-store' });
  } catch {
    throw new ApiError(ERR.SERVER, 'Le serveur ne répond pas. Réessaie.', 503);
  }
  if (res.ok) return (await res.json()) as T;
  const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string | string[] };
  const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
  throw new ApiError(
    toErrCode(res.status, body.code),
    message || 'Une erreur est survenue. Réessaie dans un instant.',
    res.status,
  );
}
