import { VendorsScreen } from '@/components/dashboard/vendors/VendorsScreen';
import { ErrorState } from '@/components/ui/States';
import { listVendors } from '@/lib/api';
import { load } from '@/lib/api/server-page';
import { filterFromParams, filterToQuery } from '@/shared/team-filter';

type Search = Promise<Record<string, string | string[] | undefined>>;

/** DB8 — rendu serveur, filtré par période d'arrivée du vendeur. */
export default async function DashboardVendorsPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const f = filterFromParams((k) => (typeof sp[k] === 'string' ? (sp[k] as string) : undefined));
  const rows = await load(listVendors(f));
  if (!rows.data) return <ErrorState message={rows.error ?? ''} />;
  return <VendorsScreen key={filterToQuery(f)} initial={rows.data} />;
}
