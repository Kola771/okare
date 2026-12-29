# Changelog

## 29/12/2026 — branche `fix/signup-sheet-favorite-message`

### Gestion des vendeurs (dashboard)
- **Bouton « Ajouter un vendeur »** : popup (nom, téléphone, e-mail) pour créer un vendeur unitairement, sans passer par l'import CSV.
- **Menu Actions** sur chaque ligne vendeur (Ouvrir, Rattachement, Supprimer) — même composant que la page Utilisateurs.
- **Rattachement direct** depuis la liste : un clic sur « Rattachement » génère le code 6 chiffres et affiche la popup, sans rediriger vers la page de détail.
- **Suppression d'un vendeur** avec popup de confirmation.
- **Fix ActionMenu** : le menu déroulant se positionne maintenant correctement (mesure réelle du menu au lieu d'une hauteur fixe de 200 px).

### Demandes de rattachement (dashboard)
- **Lien WhatsApp de vérification** : cliquer sur le numéro du demandeur ouvre WhatsApp avec un message pré-défini (en vouvoiement) demandant une preuve d'identité.

### Rattachement client
- **Formulaires masqués quand une demande est en cours** : si le client a une demande PENDING, les formulaires (code + téléphone) sont remplacés par un message « Ta demande est en cours de vérification ».

### Champs téléphone (global)
- **Composant `PhoneField` unifié** : tous les champs téléphone de l'appli utilisent `PhoneField` (+229 visible, chiffres uniquement, max 10, formatage par paires `01 62 12 26 97`).
- **Préfixe +229 envoyé au backend** : tous les formulaires envoient le numéro en E.164 (`+2290156897423`) à la base de données.
- `inputMode="numeric"` pour afficher le pavé numérique sur mobile.
- Formulaires concernés : inscription, connexion, mot de passe oublié, créer utilisateur, ajouter vendeur, rattachement par téléphone, fiche POS (dashboard SheetInfo + vendeur InfoForm), nouveau POS (wizard).

### API frontend
- `createVendor()`, `deleteVendor()`, `restoreVendor()` ajoutés dans `lib/api/server/admin-pos.ts` et `lib/api/client.ts`.
- `ActionMenu`, `ActionItem`, `ActionDivider` exportés depuis `UsersScreen` pour réutilisation.

### Fichiers modifiés
| Fichier | Changement |
|---------|------------|
| `components/ui/Fields.tsx` | `PhoneField` : +229, formatage, `fmtPhone` exporté |
| `components/dashboard/vendors/AddVendorSheet.tsx` | Utilise `PhoneField`, +229 au submit |
| `components/dashboard/vendors/VendorsScreen.tsx` | Actions, rattachement direct, suppression |
| `components/dashboard/people/UsersScreen.tsx` | Utilise `PhoneField`, +229 au submit |
| `components/dashboard/claims/ClaimsScreen.tsx` | Lien WhatsApp de vérification |
| `components/dashboard/points/SheetInfo.tsx` | Utilise `PhoneField`, +229 au submit |
| `components/customer/account/ClaimScreen.tsx` | Masque formulaires si PENDING, +229 |
| `components/customer/auth/PhoneAuthForm.tsx` | +229 au submit |
| `components/customer/auth/ForgotForm.tsx` | +229 au submit |
| `components/seller/manage/InfoForm.tsx` | +229 au submit |
| `lib/api/client.ts` | +3 exports |
| `lib/api/server/admin-pos.ts` | +12 lignes |
