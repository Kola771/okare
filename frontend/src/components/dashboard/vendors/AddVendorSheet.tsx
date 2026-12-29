'use client';

import { Loader2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { createVendor, errorMessage } from '@/lib/api';
import { btn } from '@/components/admin/AdminParts';
import { Sheet } from '@/components/ui/Sheet';
import { fmtPhone } from '@/components/ui/Fields';
import { useToast } from '@/components/providers/ToastProvider';

export function AddVendorButton({ onCreated }: { onCreated?: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const reset = () => { setName(''); setPhone(''); setEmail(''); };
  const close = () => { if (!busy) { setOpen(false); reset(); } };

  const submit = async () => {
    if (!name.trim() || !phone.trim()) return;
    setBusy(true);
    try {
      await createVendor({ displayName: name.trim(), contactPhone: phone.trim(), email: email.trim() || undefined });
      toast('Vendeur créé avec succès.');
      setOpen(false);
      reset();
      onCreated?.();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={btn.primary} onClick={() => setOpen(true)}>
        <UserPlus size={16} /> Ajouter un vendeur
      </button>
      <Sheet open={open} onClose={close} labelledBy="add-vendor-title">
        <h2 id="add-vendor-title" className="text-[22px] font-bold">Ajouter un vendeur</h2>
        <p className="text-sm text-ardoise">Crée une fiche vendeur sans compte. Tu pourras envoyer un code de rattachement ensuite.</p>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nom affiché <span className="text-xs text-ardoise">(obligatoire)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="rounded-btn border border-trait bg-surface px-3 py-2 text-sm" placeholder="Ex : Maman Afi" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Téléphone <span className="text-xs text-ardoise">(obligatoire)</span>
          <input value={fmtPhone(phone)} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} type="tel" inputMode="numeric" maxLength={14} className="rounded-btn border border-trait bg-surface px-3 py-2 text-sm" placeholder="01 97 00 00 01" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          E-mail <span className="text-xs text-ardoise">(optionnel)</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="rounded-btn border border-trait bg-surface px-3 py-2 text-sm" placeholder="vendeur@exemple.com" />
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={btn.secondary} onClick={close} disabled={busy}>Annuler</button>
          <button type="button" className={btn.primary} disabled={!name.trim() || !phone.trim() || busy} onClick={submit}>
            {busy ? <><Loader2 size={16} className="animate-spin" /> Création...</> : 'Créer'}
          </button>
        </div>
      </Sheet>
    </>
  );
}
