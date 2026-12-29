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

### Validation téléphone (global)
- **Chiffres uniquement** dans tous les champs téléphone (PhoneField, AddVendorSheet, UsersScreen).
- **Maximum 10 caractères** : `maxLength={10}` + filtrage des non-chiffres côté `onChange`.
- `inputMode="numeric"` pour afficher le pavé numérique sur mobile.

### API frontend
- `createVendor()`, `deleteVendor()`, `restoreVendor()` ajoutés dans `lib/api/server/admin-pos.ts` et `lib/api/client.ts`.
- `ActionMenu`, `ActionItem`, `ActionDivider` exportés depuis `UsersScreen` pour réutilisation.

### Fichiers modifiés
| Fichier | Lignes |
|---------|--------|
| `components/dashboard/vendors/AddVendorSheet.tsx` | 67 (nouveau) |
| `components/dashboard/vendors/VendorsScreen.tsx` | 175 |
| `components/dashboard/people/UsersScreen.tsx` | ~430 |
| `components/dashboard/claims/ClaimsScreen.tsx` | ~100 |
| `components/customer/account/ClaimScreen.tsx` | 101 |
| `components/ui/Fields.tsx` | 85 |
| `lib/api/client.ts` | +3 exports |
| `lib/api/server/admin-pos.ts` | +12 lignes |
