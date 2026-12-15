'use server';

/**
 * Point d'entrée serveur unique : les écrans (client ou serveur) appellent les fonctions de l'API par cette
 * Server Action. Le jeton reste dans un cookie httpOnly ; le compte connecté est lu sur l'API (GET /auth/me)
 * avant chaque appel. Les modules pas encore branchés gardent leurs données fictives côté serveur (spec 0ter.4).
 * Les erreurs métier sont renvoyées sous forme { error } (en production, Next masque les messages des exceptions).
 */
import { cookies, headers } from 'next/headers';
import { ApiError, ERR } from './errors';
import { loadSession } from './server/http';
import { context, DEVICE_COOKIE, ERROR_COOKIE, NOW_COOKIE, TOKEN_COOKIE, type CallContext } from './server/mock/runtime';
import { registry } from './server/registry';

/** Pas d'export de type ici : un fichier 'use server' ne doit exporter que des fonctions (Turbopack). */
type RpcResult = { data: unknown } | { error: { code: string; message: string; status: number; details?: unknown } };

const YEAR = 365 * 86_400;
/** Appels qui ouvrent une session : inutile de relire l'ancien compte avant. */
const NO_SESSION_PRELOAD = new Set(['login', 'register', 'forgotPassword']);

export async function rpc(name: string, args: unknown[]): Promise<RpcResult> {
  const fn = (registry as Record<string, unknown>)[name];
  if (typeof fn !== 'function') return { error: { code: ERR.NOT_FOUND, message: 'Fonction inconnue.', status: 404 } };
  const [jar, hdrs] = await Promise.all([cookies(), headers()]);
  const ctx: CallContext = {
    token: jar.get(TOKEN_COOKIE)?.value ?? null,
    clientIp: hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || hdrs.get('x-real-ip') || null,
    userAgent: hdrs.get('user-agent'),
    now: jar.get(NOW_COOKIE)?.value ?? null,
    mockError: jar.get(ERROR_COOKIE)?.value === '1',
    deviceId: jar.get(DEVICE_COOKIE)?.value ?? 'inconnu',
    writes: [],
  };
  try {
    const data = await context.run(ctx, async () => {
      // Compte connecté chargé avant l'appel (les modules fictifs le lisent de façon synchrone).
      // Une panne de l'API n'est pas une déconnexion : getMe la fera remonter ; ici on continue sans compte.
      if (!NO_SESSION_PRELOAD.has(name)) await loadSession().catch(() => undefined);
      return (fn as (...a: unknown[]) => Promise<unknown>)(...args);
    });
    for (const w of ctx.writes) {
      // Écriture possible seulement dans une action (pas pendant le rendu d'une page) : ignorée sinon.
      try {
        if (w.value === null) jar.delete(w.name);
        else jar.set(w.name, w.value, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 86_400 });
      } catch { /* rendu serveur : lecture seule */ }
    }
    if (!jar.get(DEVICE_COOKIE)) {
      try { jar.set(DEVICE_COOKIE, crypto.randomUUID(), { httpOnly: true, sameSite: 'lax', path: '/', maxAge: YEAR }); } catch { /* lecture seule */ }
    }
    return { data };
  } catch (e) {
    if (e instanceof ApiError || (e instanceof Error && e.name === 'ApiError')) {
      const a = e as ApiError;
      return { error: { code: a.code, message: a.message, status: a.status, details: a.details } };
    }
    console.error(`[rpc] ${name}`, e);
    return { error: { code: ERR.SERVER, message: e instanceof Error ? e.message : 'Une erreur est survenue. Réessaie dans un instant.', status: 500 } };
  }
}

