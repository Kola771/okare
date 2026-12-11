/**
 * Tableau de bord (DB1, DM1) — GET /admin/dashboard?from=&to=.
 * Appelle l'API NestJS qui agrège POS, contacts, reviews, audit.
 */
import 'server-only';
import { api } from './http';
import type { TeamFilter } from '@/shared/team-filter';

export interface AdminDashboard {
  greetName: string;
  place: string;
  period: { from: string; to: string; days: number };
  contacts30: number;
  contactsPrev30: number;
  confirmed30: number;
  confirmedPrev30: number;
  rating: { avg: number; count: number } | null;
  publishedPos: number;
  newPos7d: number;
  objectivePos: number;
  byDay: { date: string; contacts: number }[];
  topDishes: { name: string; contacts: number }[];
  watchlist: { posId: string; name: string; type: string; zone: string; problem: string }[];
  activity: { id: string; who: string; what: string; at: string }[];
}

export function getAdminDashboard(f: TeamFilter = {}): Promise<AdminDashboard> {
  return api<AdminDashboard>('/admin/dashboard', {
    query: { from: f.from, to: f.to },
  });
}
