'use client';

import { useApi } from '@/components/admin/useApi';
import { getVendorMe } from '@/lib/api';
import { CreatePosWizard } from '@/components/seller/create/CreatePosWizard';

/** Écran 17 (mobile) et VD7 (desktop). */
export default function SellerNewPosPage() {
  const home = useApi(getVendorMe, []);
  // Un vendeur Particulier n'a qu'un seul point : le type est bloqué dès qu'un point existe (l'API vérifie aussi).
  return <CreatePosWizard particulierLocked={!!home.data?.points.length} afterCreate={(id) => `/seller/points/${id}/menu`} />;
}
