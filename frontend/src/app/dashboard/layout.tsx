import type { Metadata } from 'next';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { requireDashboardAccess } from '@/lib/auth-guard';

export const metadata: Metadata = { title: { default: 'Dashboard', template: '%s · Dashboard OKARE' }, robots: { index: false } };

/** Réservé à l'équipe OKARE (agent terrain, admin, super-admin). */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireDashboardAccess();
  return <DashboardShell>{children}</DashboardShell>;
}
