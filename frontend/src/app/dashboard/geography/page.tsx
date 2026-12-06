import { CountriesScreen } from '@/components/dashboard/geography/CountriesScreen';
import { ErrorState } from '@/components/ui/States';
import { getGeography } from '@/lib/api';
import { load } from '@/lib/api/server-page';

export const metadata = { title: 'Pays, villes et quartiers' };

export default async function DashboardGeographyPage() {
  const geo = await load(getGeography());
  if (!geo.data) return <ErrorState message={geo.error ?? ''} />;
  return <CountriesScreen countries={geo.data.countries} cities={geo.data.cities} />;
}
