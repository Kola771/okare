import { notFound } from 'next/navigation';
import { CityZonesScreen } from '@/components/dashboard/geography/CityZonesScreen';
import { ErrorState } from '@/components/ui/States';
import { getGeography, getPriceGrid, listZonesAdmin } from '@/lib/api';
import { load } from '@/lib/api/server-page';

export const metadata = { title: 'Zones, tarifs et places' };

export default async function DashboardCityZonesPage({ params }: { params: Promise<{ countryId: string; cityId: string }> }) {
  const { countryId, cityId } = await params;
  const [geo, zones, grid] = await Promise.all([load(getGeography()), load(listZonesAdmin()), load(getPriceGrid())]);
  if (!geo.data || !zones.data || !grid.data) return <ErrorState message={geo.error ?? zones.error ?? grid.error ?? ''} />;
  const country = geo.data.countries.find((c) => c.id === countryId);
  const city = geo.data.cities.find((c) => c.id === cityId && c.countryId === countryId);
  if (!country || !city) notFound();
  return <CityZonesScreen country={country} city={city} zones={zones.data} grid={grid.data} />;
}
