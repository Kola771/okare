/** Profil du vendeur — PATCH /vendors/me (nom affiché, nom du responsable). */
import 'server-only';
import { ApiError, ERR } from '../errors';
import { api } from './http';

export async function updateVendorProfile(input: { displayName?: string; contactName?: string }): Promise<{ ok: true }> {
  const displayName = input.displayName?.trim();
  if (displayName !== undefined && (displayName.length < 2 || displayName.length > 60)) {
    throw new ApiError(ERR.VALIDATION, 'Nom affiché : 2 à 60 caractères.', 400, { displayName: 'Entre 2 et 60 caractères.' });
  }
  return api<{ ok: true }>('/vendors/me', { method: 'PATCH', body: { displayName, contactName: input.contactName?.trim() } });
}
