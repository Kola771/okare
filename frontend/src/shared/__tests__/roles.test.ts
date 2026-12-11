import { describe, expect, it } from 'vitest';
import { canOpenDashboardPath, canUseSeller, homeFor, safeNext } from '../roles';

describe('rôle unique → espace (navigation et gardes)', () => {
  it('page d\'accueil après connexion selon le rôle', () => {
    expect(homeFor('CLIENT')).toBe('/');
    expect(homeFor('VENDOR')).toBe('/seller');
    expect(homeFor('FIELD_AGENT')).toBe('/dashboard');
    expect(homeFor('ADMIN')).toBe('/dashboard');
    expect(homeFor('SUPER_ADMIN')).toBe('/dashboard');
  });
  it('espace vendeur : vendeur et équipe, pas le client', () => {
    expect(canUseSeller('CLIENT')).toBe(false);
    expect(canUseSeller('VENDOR')).toBe(true);
    expect(canUseSeller('FIELD_AGENT')).toBe(true);
  });
  it('dashboard : pages selon la permission du rôle', () => {
    expect(canOpenDashboardPath('VENDOR', '/dashboard')).toBe(false);
    expect(canOpenDashboardPath('FIELD_AGENT', '/dashboard/points/abc')).toBe(true);
    expect(canOpenDashboardPath('FIELD_AGENT', '/dashboard/users')).toBe(false);
    expect(canOpenDashboardPath('FIELD_AGENT', '/dashboard/more')).toBe(true);
    expect(canOpenDashboardPath('ADMIN', '/dashboard/users?f=blocked')).toBe(true);
    expect(canOpenDashboardPath('ADMIN', '/dashboard/settings')).toBe(false);
    expect(canOpenDashboardPath('SUPER_ADMIN', '/dashboard/settings')).toBe(true);
  });
  it('next : chemins internes seulement', () => {
    expect(safeNext('/account')).toBe('/account');
    expect(safeNext('//evil.com')).toBeNull();
    expect(safeNext('https://evil.com')).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});
