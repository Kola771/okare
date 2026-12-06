import { notFound } from 'next/navigation';
import { NeighborhoodsScreen } from '@/components/dashboard/geography/NeighborhoodsScreen';
import { ErrorState } from '@/components/ui/States';
import { getGeography } from '@/lib/api';
import { load } from '@/lib/api/server-page';

export const metadata = { title: 'Quartiers' };

export default async function DashboardNeighborhoodsPage({ params }: { params: Promise<{ countryId: string; cityId: string }> }) {
  const { countryId, cityId } = await params;
  const geo = await load(getGeography());
  if (!geo.data) return <ErrorState message={geo.error ?? ''} />;
  const country = geo.data.countries.find((c) => c.id === countryId);
  const city = geo.data.cities.find((c) => c.id === cityId && c.countryId === countryId);
  if (!country || !city) notFound();
  const zones = geo.data.zones.filter((z) => z.cityId === cityId);
  const neighborhoods = geo.data.neighborhoods.filter((n) => n.cityId === cityId);
  return <NeighborhoodsScreen country={country} city={city} zones={zones} neighborhoods={neighborhoods} />;
}
