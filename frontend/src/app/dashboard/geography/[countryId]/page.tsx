import { notFound } from 'next/navigation';
import { CitiesScreen } from '@/components/dashboard/geography/CitiesScreen';
import { ErrorState } from '@/components/ui/States';
import { getGeography } from '@/lib/api';
import { load } from '@/lib/api/server-page';

export const metadata = { title: 'Villes' };

export default async function DashboardCitiesPage({ params }: { params: Promise<{ countryId: string }> }) {
  const { countryId } = await params;
  const geo = await load(getGeography());
  if (!geo.data) return <ErrorState message={geo.error ?? ''} />;
  const country = geo.data.countries.find((c) => c.id === countryId);
  if (!country) notFound();
  return <CitiesScreen country={country} geo={geo.data} />;
}
