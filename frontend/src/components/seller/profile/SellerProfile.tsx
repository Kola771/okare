'use client';

/** Profil vendeur — écran 16 (mobile) et VD6 (desktop). Gauche : infos perso. Droite : fiche vendeur modifiable. */
import { LogOut, MapPin, Phone, Store, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, updateMe, updateVendorProfile, type VendorHome } from '@/lib/api';
import { btn, PageHead, Panel } from '@/components/admin/AdminParts';
import { useSession } from '@/components/providers/SessionProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { Switch, TextField } from '@/components/ui/Fields';

export function SellerProfile({ home }: { home: VendorHome }) {
  const router = useRouter();
  const toast = useToast();
  const { me, logout } = useSession();
  const [notif, setNotif] = useState({ evening: true, reminder: true });

  return (
    <>
      <PageHead kicker={<span className="hidden lg:inline">Espace vendeur › Profil</span>} title="Profil"
        sub={`${home.contactName ?? home.displayName} · vendeur depuis ${home.vendorAgeDays} jours · ${home.points.length} point${home.points.length > 1 ? 's' : ''} de vente`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <PersonalInfo me={me} logout={logout} router={router} toast={toast} />
        <VendorProfilePanel home={home} toast={toast} router={router} />
      </div>
      <Panel title="Notifications">
        <label className="flex min-h-12 items-center justify-between gap-3 text-[15px]"><span>Résumé du soir<span className="block text-xs text-ardoise">contacts de la journée, vers 18h</span></span>
          <Switch checked={notif.evening} onChange={(x) => setNotif({ ...notif, evening: x })} label="Résumé du soir" /></label>
        <label className="flex min-h-12 items-center justify-between gap-3 text-[15px]"><span>Rappel plat du jour<span className="block text-xs text-ardoise">si rien n'est publié à 9h</span></span>
          <Switch checked={notif.reminder} onChange={(x) => setNotif({ ...notif, reminder: x })} label="Rappel plat du jour" /></label>
      </Panel>
      <Panel title={`Ton agent OKARE : ${home.agentName ?? 'à venir'}`}
        sub="Ton agent peut t'aider à créer ou mettre à jour tes points de vente. Tu peux aussi lui envoyer ton menu sur WhatsApp.">
        <div className="flex flex-wrap gap-2">
          {home.agentPhone && (
            <>
              <a href={`tel:${home.agentPhone}`} className={btn.secondary}><Phone size={16} /> Appeler l'agent</a>
              <a href={`https://wa.me/${home.agentPhone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={btn.secondary}>WhatsApp de l'agent</a>
            </>
          )}
          <button type="button" className={`${btn.secondary} text-ardoise`} onClick={async () => { await logout(); router.push('/login'); }}>
            <LogOut size={16} /> Me déconnecter</button>
        </div>
      </Panel>
    </>
  );
}

type Toast = (msg: string, type: 'success' | 'error') => void;
type Me = { phoneMasked: string; fullName: string | null; email: string | null };

function PersonalInfo({ me, logout, router, toast }: { me: Me | null; logout: () => Promise<void>; router: ReturnType<typeof useRouter>; toast: Toast }) {
  const [fullName, setFullName] = useState(me?.fullName ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [saving, setSaving] = useState(false);
  const dirty = fullName !== (me?.fullName ?? '') || email !== (me?.email ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await updateMe({ fullName: fullName || undefined, email: email || undefined });
      toast('Informations mises à jour', 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Mes informations personnelles">
      <TextField label="Nom complet" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      <TextField label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
        hint="Facultatif — pour recevoir tes rapports par e-mail." />
      <p className="text-sm text-ardoise"><Phone size={14} className="mr-1 inline" />{me?.phoneMasked ?? '—'} <span className="text-xs">(pour le changer, contacte ton agent)</span></p>
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Link href="/login?forgot=1" className={btn.secondary}>Changer le mot de passe</Link>
          <button type="button" className={`${btn.secondary} text-ardoise`} onClick={async () => { await logout(); router.push('/login'); }}>
            <LogOut size={16} /> Me déconnecter</button>
        </div>
        <button type="button" className={btn.primary} disabled={!dirty || saving}
          onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </Panel>
  );
}

function VendorProfilePanel({ home, toast, router }: { home: VendorHome; toast: Toast; router: ReturnType<typeof useRouter> }) {
  const [name, setName] = useState(home.displayName);
  const [contact, setContact] = useState(home.contactName ?? '');
  const [vendorEmail, setVendorEmail] = useState(home.vendorEmail ?? '');
  const [saving, setSaving] = useState(false);
  const dirty = name !== home.displayName || contact !== (home.contactName ?? '') || vendorEmail !== (home.vendorEmail ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await updateVendorProfile({ displayName: name, contactName: contact || undefined, email: vendorEmail || undefined });
      toast('Fiche vendeur mise à jour', 'success');
      router.refresh();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Ma fiche vendeur">
      <TextField label="Nom affiché" value={name} onChange={(e) => setName(e.target.value)} />
      <TextField label="Nom du responsable" value={contact} onChange={(e) => setContact(e.target.value)}
        hint="Facultatif — ton nom réel si différent du nom affiché." />
      <TextField label="E-mail de la fiche" type="email" value={vendorEmail} onChange={(e) => setVendorEmail(e.target.value)}
        hint="Visible par les clients sur ta fiche." />
      {home.vendorPhone && (
        <p className="text-sm text-ardoise"><Phone size={14} className="mr-1 inline" />{home.vendorPhone}</p>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <Stat icon={<Users size={14} />} label="Contacts aujourd'hui" value={home.contactsToday} />
        <Stat icon={<Users size={14} />} label="Contacts hier" value={home.contactsYesterday} />
        <Stat icon={<Store size={14} />} label="Points de vente" value={home.points.length} />
        <Stat icon={<MapPin size={14} />} label="Zones" value={home.zones.length} />
      </dl>
      {home.zones.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-ardoise">Zones et quartiers</p>
          {home.zones.map((z) => (
            <p key={z.id} className="text-sm">
              <span className="font-medium">{z.name}</span>
              {z.neighborhoods.length > 0 && <span className="text-ardoise"> — {z.neighborhoods.join(', ')}</span>}
            </p>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <button type="button" className={btn.primary} disabled={!dirty || saving}
          onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </Panel>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-ardoise">{icon}</span>
      <div>
        <dt className="text-xs text-ardoise">{label}</dt>
        <dd className="text-lg font-semibold">{value}</dd>
      </div>
    </div>
  );
}
