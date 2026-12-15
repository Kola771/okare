/** Profil du vendeur — PATCH /vendors/me (nom affiché, nom du responsable, e-mail). */
import 'server-only';
import { ApiError, ERR } from '../errors';
import { api } from './http';

export async function updateVendorProfile(input: { displayName?: string; contactName?: string; email?: string }): Promise<{ ok: true }> {
  const displayName = input.displayName?.trim();
  if (displayName !== undefined && (displayName.length < 2 || displayName.length > 60)) {
    throw new ApiError(ERR.VALIDATION, 'Nom affiché : 2 à 60 caractères.', 400, { displayName: 'Entre 2 et 60 caractères.' });
  }
  const body = { displayName, contactName: input.contactName?.trim(), email: input.email?.trim() };
  return api<{ ok: true }>('/vendors/me', { method: 'PATCH', body });
}
