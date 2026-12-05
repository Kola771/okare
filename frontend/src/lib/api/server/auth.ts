/**
 * Authentification et compte — API NestJS uniquement :
 * POST /auth/register · /auth/login · /auth/logout · /auth/forgot-password · GET/PATCH/DELETE /auth/me.
 *
 * Le JWT est gardé en cookie httpOnly `okare_token` (voir server/http.ts). Les entrées sont validées ici avec les
 * schémas zod partagés (messages par champ, téléphone normalisé en E.164) avant l'envoi à l'API.
 * OAuth Google : phase 2 (bouton affiché mais désactivé).
 */
import 'server-only';
import { loginSchema, profileSchema, registerSchema, type ProfileInput } from '@/shared/schemas';
import type { Me } from '../dto';
import { ApiError, ERR } from '../errors';
import { api, loadSession, setSession } from './http';
import { callContext } from './mock/runtime';

/** Réponse de POST /auth/login et /auth/register. */
interface AuthResult { token: string; me: Me }

function validationError(issues: { message: string; path: PropertyKey[] }[]): ApiError {
  const details = Object.fromEntries(issues.map((i) => [String(i.path[0] ?? 'form'), i.message]));
  return new ApiError(ERR.VALIDATION, issues[0]?.message ?? 'Formulaire invalide.', 400, details);
}

export async function register(input: { phone: string; password: string }): Promise<Me> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const { token, me } = await api<AuthResult>('/auth/register', { method: 'POST', body: parsed.data, auth: false });
  setSession(token, me);
  return me;
}

export async function login(input: { phone: string; password: string }): Promise<Me> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const { token, me } = await api<AuthResult>('/auth/login', { method: 'POST', body: parsed.data, auth: false });
  setSession(token, me);
  return me;
}

/** Révoque la session côté API ; le cookie est effacé même si l'API ne répond pas ou si le jeton a expiré. */
export async function logout(): Promise<void> {
  if (callContext().token) await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
  setSession(null, null);
}

export async function forgotPassword(phone: string): Promise<{ ok: true }> {
  const parsed = registerSchema.shape.phone.safeParse(phone);
  if (!parsed.success) throw new ApiError(ERR.VALIDATION, 'Numéro invalide : 10 chiffres commençant par 01.', 400);
  await api('/auth/forgot-password', { method: 'POST', body: { phone: parsed.data }, auth: false });
  return { ok: true as const };
}

/** Compte connecté, ou null (visiteur, jeton expiré ou révoqué). Une panne de l'API remonte en erreur. */
export function getMe(): Promise<Me | null> {
  return loadSession();
}

export async function updateMe(input: ProfileInput): Promise<Me> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const me = await api<Me>('/auth/me', { method: 'PATCH', body: parsed.data });
  callContext().me = me;
  return me;
}

export async function deleteMe(): Promise<{ ok: true }> {
  await api('/auth/me', { method: 'DELETE' });
  setSession(null, null);
  return { ok: true as const };
}
