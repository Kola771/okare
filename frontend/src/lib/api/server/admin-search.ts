/** Recherche globale dashboard — POS + vendeurs + utilisateurs via GET ?q= */
import 'server-only';
import { api } from './http';
import type { FullPosApi } from './admin-pos';
import type { AdminUserRow } from './admin-people';

interface VendorApi { id: string; displayName: string; contactName: string | null; contactPhone: string }

export interface SearchResult {
  pos: { id: string; name: string; slug: string; zone: string; type: string }[];
  vendors: { id: string; name: string; phone: string }[];
  users: { id: string; name: string; phone: string; role: string }[];
}

export async function dashboardSearch(q: string): Promise<SearchResult> {
  if (!q.trim() || q.trim().length < 2) return { pos: [], vendors: [], users: [] };
  const term = q.trim();
  const [posList, vendorList, userList] = await Promise.all([
    api<FullPosApi[]>('/points-of-sale', { query: { q: term } }).catch(() => []),
    api<VendorApi[]>('/vendors', { query: { q: term } }).catch(() => []),
    api<AdminUserRow[]>('/admin/users', { query: { q: term } }).catch(() => []),
  ]);
  return {
    pos: posList.slice(0, 8).map((p) => ({
      id: p.id, name: p.name, slug: p.slug, zone: p.zone?.name ?? '', type: p.type,
    })),
    vendors: vendorList.slice(0, 8).map((v) => ({
      id: v.id, name: v.displayName || v.contactName || '', phone: v.contactPhone,
    })),
    users: userList.slice(0, 8).map((u) => ({
      id: u.id, name: u.name, phone: u.phone, role: u.role,
    })),
  };
}
