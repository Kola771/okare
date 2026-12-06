import { VendorDetail } from '@/components/dashboard/vendors/VendorsScreen';
import { ErrorState } from '@/components/ui/States';
import { getVendor, getVendorPos } from '@/lib/api';
import { load } from '@/lib/api/server-page';

/** Écran 9 « Un vendeur et ses points » — rendu serveur, données API. */
export default async function DashboardVendorPage({ params }: { params: Promise<{ vendorId: string }> }) {
  const { vendorId } = await params;
  const [v, pos] = await Promise.all([load(getVendor(vendorId)), load(getVendorPos(vendorId))]);
  if (!v.data || !pos.data) return <ErrorState message={v.error ?? pos.error ?? ''} />;
  return <VendorDetail vendor={v.data} points={pos.data} />;
}
