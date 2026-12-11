'use client';

import { useParams } from 'next/navigation';
import { CreatePosWizard } from '@/components/seller/create/CreatePosWizard';

/** Nouveau point de vente rattaché à un vendeur précis. */
export default function VendorNewPosPage() {
  const { vendorId } = useParams<{ vendorId: string }>();
  return (
    <CreatePosWizard
      vendorId={vendorId}
      title="Nouveau point de vente"
      back={['Vendeur', `/dashboard/vendors/${vendorId}`]}
      byTeam
      afterCreate={(id) => `/dashboard/points/${id}?tab=menu`}
    />
  );
}
