import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ClaimScreen } from '@/components/customer/account/ClaimScreen';
import { ClientShell } from '@/components/customer/layout/ClientShell';
import { getMe } from '@/lib/api';

export const metadata: Metadata = { title: 'Je suis vendeur', robots: { index: false } };

/** Rattacher sa fiche vendeur à son compte (section 14). Demande un compte connecté. */
export default async function AccountClaimPage() {
  if (!(await getMe())) redirect('/login?next=%2Faccount%2Fclaim');
  return (
    <ClientShell>
      <ClaimScreen />
    </ClientShell>
  );
}
