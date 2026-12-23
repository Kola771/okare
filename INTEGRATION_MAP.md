# OKARE — Plan d'intégration Backend ↔ Frontend

> Document de référence pour l'équipe (3 personnes).
> Chaque section liste les pages, les fonctions mock actuelles et les endpoints backend à créer ou adapter.
>
> **Légende** : ✅ = endpoint CRUD existant · 🔧 = existe mais à adapter/enrichir · ❌ = endpoint manquant à créer
>
> **Date** : 30/11/2026 · **Dernière mise à jour** : 23/12/2026

---

## Changelog

### Branche `fix/corrections-dec-23` — Feed, recherche, favoris, carrousel (23/12/2026)

#### Feed accueil (`/`)
- **Fallback progressif** : quand les filtres stricts (budget, moment, openNow, catégorie) ne donnent aucun résultat et qu'il n'y a pas de recherche textuelle : d'abord relâcher les filtres dans la zone, puis si toujours vide, charger tous les POS publiés avec filtres relâchés. Flag `relaxed: boolean` ajouté à `FeedPage`.
- **Bannière relaxed** : le frontend affiche « Aucun plat ne correspond exactement à tes filtres. Voici d'autres suggestions. » quand `relaxed=true`.
- **Guard zoneId retiré** : `page.tsx` appelle toujours `getFeed` même sans zone sélectionnée. `FeedQuery.zoneId` rendu optionnel côté frontend.
- **Scroll infini** : `IntersectionObserver` (200px rootMargin) remplace le bouton « Voir X autres points ».
- Fichiers : `backend/src/catalog/catalog.service.ts`, `backend/src/catalog/catalog.types.ts`, `frontend/src/app/page.tsx`, `frontend/src/components/customer/home/FeedList.tsx`, `frontend/src/components/customer/home/useFeed.ts`, `frontend/src/lib/api/dto.ts`.

#### Recherche (`/search?q=`)
- **`search()` connecté au backend** : appelle `GET /catalog/feed` avec paramètre `q` via `catalogGet` quand `backendEnabled()`. Pas de endpoint séparé `/catalog/search` — le feed gère déjà la recherche full-text.
- **Recherche cross-zones** : guard `zoneId` retiré dans `search/page.tsx`. Le backend charge tous les POS publiés quand `q` est présent (pas de filtre zone dans `candidates`).
- **Chip « Budget précis »** ajouté sur la page recherche (même popup `PriceFilterSheet` que l'accueil).
- Fichiers : `frontend/src/lib/api/server/catalog.ts`, `frontend/src/app/search/page.tsx`, `frontend/src/components/customer/home/SearchScreen.tsx`.

#### Favoris (`/favorites`)
- **`setFavoritesDigest` connecté au backend** : appelle `PATCH /auth/me` avec `{ notifyFavorites: enabled }` quand `backendEnabled()`.
- **Toggle notifications masqué** : « Recevoir leurs plats du jour vers 10h15 » caché (mobile + desktop) car les notifications push ne sont pas encore implémentées.
- Fichiers : `frontend/src/lib/api/server/favorites.ts`, `frontend/src/components/customer/favorites/FavoritesScreen.tsx`.

#### Carrousel POS
- **CSS scroll-snap** avec autoplay (3s) pour les photos de couverture des POS sur la fiche détail.
- Fichiers : `frontend/src/components/customer/pos/PosCarousel.tsx`.

### Branche `feat/api-integrations` — Profil vendeur, claims, signalements (15/12/2026)

#### Profil vendeur (`/seller/profile`)
- **Persistance corrigée** : `repo.save(vendor)` remplacé par `repo.update(vendor.id, patch)` dans `VendorsService.updateMe()` (le save ne détectait pas les changements).
- **Mise en page refaite** : deux colonnes — informations personnelles (gauche, `PATCH /auth/me`) et fiche vendeur (droite, `PATCH /vendors/me`).
- **Champ email** ajouté au DTO `UpdateMyVendorDto` et au service backend.
- **Téléphone et email** affichés sur la carte vendeur.
- Fichiers : `backend/src/vendors/vendors.service.ts`, `backend/src/vendors/dto/update-my-vendor.dto.ts`, `frontend/src/components/seller/profile/SellerProfile.tsx`, `frontend/src/lib/api/server/vendor-profile.ts`, `frontend/src/lib/api/seller-dto.ts`.

#### Demandes de rattachement (`/dashboard/claims`)
- **`listClaims()`** : appelle `GET /claim-requests` via `api()` quand `backendEnabled()`. Le backend renvoie `AdminClaimRow[]` enrichi (infos demandeur, points du vendeur, `samePhone`, nom du valideur).
- **`reviewClaim()`** : appelle `PATCH /claim-requests/:id/review` via `api()`. Le backend lie `vendor.userId`, promeut le rôle CLIENT→VENDOR, rejette les autres demandes en attente.
- **Repositories injectés** : `User` et `PointOfSale` ajoutés au `ClaimRequestsModule`.
- Fichiers : `backend/src/claim-requests/claim-requests.service.ts`, `backend/src/claim-requests/claim-requests.controller.ts`, `backend/src/claim-requests/claim-requests.module.ts`, `frontend/src/lib/api/server/claims.ts`.

#### Signalements (`/dashboard/reports`)
- **`listReports()`** : appelle `GET /reports` via `api()`. Le backend retourne `AdminReportRow[]` enrichi (POS name + type + zone via jointure, `effect` calculé par motif).
- **`resolveReport()`** : appelle `PATCH /reports/:id/resolve` via `api()`. Le backend enregistre un audit log `report.resolved` / `report.rejected`.
- **Panneau de droite** : largeur augmentée (50/50 au lieu de 60/40).
- Fichiers : `backend/src/reports/reports.service.ts`, `backend/src/reports/reports.controller.ts`, `backend/src/reports/reports.module.ts`, `frontend/src/lib/api/server/admin-people.ts`, `frontend/src/components/dashboard/people/ReportsScreen.tsx`.

#### Correctif RPC (`rpc.ts`)
- **Duck-typing pour `ApiError`** : ajout d'un fallback `e.name === 'ApiError'` en plus de `instanceof ApiError` dans le catch de `rpc()`. Turbopack peut créer des instances de classe depuis des compilations différentes, cassant `instanceof`.
- **Message d'erreur visible** : le fallback générique inclut désormais `e.message` au lieu du message fixe.

### Branche `feat/vendor-space` — Espace vendeur, étapes 1 à 5 (15/12/2026)

- **Périmètre** (`backend/src/scope/`) : le vendeur n'agit que sur ses points, l'agent que sur ceux de ses zones. Appliqué aux points, plats, plats du jour, exceptions d'horaires, photos, avis, statistiques, contacts et liens de partage. **Reste à faire** : paiements, commandes, abonnements, liste d'attente.
- **Comptes** : `passwordHash` et `totpSecret` ne sont plus jamais chargés par défaut, donc plus renvoyés par l'API.
- **Avis** : masquer ou republier demande `review.moderate` (admins).
- **Vendeur** : `GET /vendors/me`, `PATCH /vendors/me`, `GET /points-of-sale/:id/managed`.
- **Points** : `POST /points-of-sale/check-duplicates`, `POST /points-of-sale/:id/moderate`, contrôle de version, slug et QR code générés par l'API.
- **Menu** : 3 plats du jour au plus, un plat supprimé peut être recréé, une modification du menu met à jour `pricesCheckedAt`.
- **Photos** : photo de l'entrée distincte des autres ; les photos envoyées s'affichent côté client (le catalogue lisait une variante jamais créée).
- **Encore fictif** : avis (2.11), statistiques et partage (2.10), enregistrement des contacts.

### `integration-staging` — Catalog, maintenance, perf (11–14/12/2026)

#### CatalogController — routes publiques client (sans auth)

| Endpoint | Page frontend | Statut |
|---|---|---|
| `GET /catalog/feed` | `/` (accueil) | ✅ fait + intégré |
| `GET /catalog/map` | `/map` | ✅ fait + intégré |
| `GET /catalog/pos/:slug` | `/p/[slug]` | ✅ fait + intégré |
| `GET /catalog/pos/:slug/dish/:dishSlug` | `/p/[slug]/dish/[dishSlug]` | ✅ fait + intégré |
| `GET /catalog/zones` | sélecteur de zone client | ✅ fait + intégré |
| `GET /catalog/locate?lat=&lng=` | géolocalisation client | ✅ fait + intégré |
| `GET /dish-categories` (public, sans auth) | accueil + menu | ✅ fait |

Fichiers backend : `backend/src/catalog/` (controller, service, types, DTOs, rules/).
Frontend : `frontend/src/lib/api/server/catalog.ts` — appelle l'API quand `OKARE_API_URL` est défini, sinon mocks.

#### Maintenance — purge planifiée

| Service | Cron | Logique |
|---|---|---|
| `PosPurgeService` | chaque nuit à 3 h (Africa/Porto-Novo) | Supprime définitivement les POS dont `deletedAt` >= 30 j. Supprime en cascade : stats, signalements, médias (fichiers inclus), plats, favoris, contacts, avis. Conserve la fiche vendeur et le journal d'audit (`pos.purge`). |
| `UserPurgeService` | chaque nuit à 3 h 30 | Compte bloqué >= 60 j → soft-delete + révocation sessions. Compte supprimé >= 30 j → purge définitive (avis, signalements, médias, claims). Notes POS recalculées. |

Scripts manuels : `npm run purge:pos [-- --dry-run]` · `npm run purge:users [-- --dry-run]`.
Env : `POS_PURGE_ENABLED`, `POS_PURGE_AFTER_DAYS` dans `.env.example`.

#### Performance frontend

- `loading.tsx` (racine, vendeur, dashboard) : écrans de chargement instantanés au clic
- `GET /auth/me` mémorisé via React `cache()` : un seul aller-retour par page
- Icône de profil (en-tête + barre mobile) au lieu de LogIn

#### Corrections catalog

- Fix « Zone introuvable » : `getZones()` / `locate()` frontend passaient des UUIDs mock au backend
- Fix POS fermé aujourd'hui : le feed exclut les POS fermés (CLOSED_TODAY, CLOSED_EXCEPTIONALLY, MAYBE_CLOSED)
- Fix confidentialité position : `publicPoint` décalé ~300 m pour les Particuliers sans lieu public

---

### Branche `fix/dashboard-corrections-audit-log` (10/12/2026)

### Corrections dashboard

| Correctif | Fichiers | Détail |
|---|---|---|
| Prix non vérifiés « 99 j » | `admin-dashboard.service.ts`, `admin-pos.ts` | Fallback sur `createdAt` au lieu du magic number 99 quand `pricesCheckedAt` est null. |
| Double pagination `/dashboard/audit` | `ControlScreens.tsx` | `DataTable` utilise sa pagination intégrée (desktop) ; `Pager` uniquement sur les cartes mobiles. |
| Export CSV `/dashboard/audit` | `ControlScreens.tsx` | Ajout de la fonction `exportCsv()` sur le bouton « Exporter CSV » (BOM UTF-8, séparateur `;`). |
| Rechargement après modification POS | `points-of-sale.service.ts`, `SheetInfo.tsx` | Backend incrémente `version` sur PATCH ; frontend sync via `useEffect` sur changement de version. |

### Intégration APIs journal d'audit

| Page / Onglet | Fonction mock remplacée | Endpoint API | Fichiers |
|---|---|---|---|
| `/dashboard/audit` | `listAudit()` | `GET /audit-logs` (enrichi : résolution noms acteurs) | `admin-people.ts`, `audit-logs.service.ts`, `audit-logs.module.ts` |
| `/dashboard/points/:id?tab=history` | `getPosHistory()` | `GET /audit-logs/entity/PointOfSale/:posId` | `admin-pos.ts`, `DetailTabs.tsx` |

### Audit logging — toutes les actions POS et entités liées

Chaque service injecte `AuditLog` repo et enregistre les mutations avec before/after JSON.

| Service | Actions auditées | entityType |
|---|---|---|
| `points-of-sale.service.ts` | create, update, delete, restore | `PointOfSale` |
| `media.service.ts` | upload, update, delete | `Media` |
| `dishes.service.ts` | create, update, delete | `Dish` |
| `dish-categories.service.ts` | create, update, delete | `DishCategory` |
| `daily-specials.service.ts` | create, update, delete | `DailySpecial` |

Pattern : chaque contrôleur passe `User` (et non `user.id`) au service. Le service appelle `this.audit(caller, action, entityId, before, after)` après chaque mutation.

### Affichage de tous les POS (y compris supprimés)

| Changement | Fichier | Détail |
|---|---|---|
| Paramètre `includeDeleted` | `points-of-sale.controller.ts`, `points-of-sale.service.ts` | `GET /points-of-sale?includeDeleted=1` utilise `withDeleted()` dans le QueryBuilder. |
| Nouveaux filtres frontend | `PointsList.tsx`, `admin-pos.ts` | Filtres « Archivés » et « Supprimés » ajoutés. `PosFilter` étendu avec `'archived'` et `'deleted'`. |
| Statut « Supprimé » | `PointsList.tsx` | Pill rouge « Supprimé » affiché quand `deletedAt` est non null. |

---

## 0. AUTH — BLOQUEUR PRINCIPAL

> Tout le reste dépend de l'authentification. À faire en premier.

| Endpoint | Statut | Description |
|---|---|---|
| `POST /api/v1/auth/register` | ✅ INTÉGRÉ | Inscription (phone + password, argon2). `PASSWORD_RULES` appliquées. |
| `POST /api/v1/auth/login` | ✅ INTÉGRÉ | Connexion. Retourne `Me` + cookie JWT httpOnly. |
| `POST /api/v1/auth/logout` | ✅ INTÉGRÉ | Déconnexion. Session révoquée. |
| `GET /api/v1/auth/me` | ✅ INTÉGRÉ | Profil utilisateur connecté. |
| `PATCH /api/v1/auth/me` | 🔧 | Modifier : fullName, email, homeZoneId, budgetMaxXof, notifyFavorites, askFollowUp, notifyNews. |
| `DELETE /api/v1/auth/me` | ❌ | Soft-delete du compte + suppression favoris + déconnexion. |
| `POST /api/v1/auth/forgot-password` | ❌ | Phase 2 (simuler `{ ok: true }`). |
| `GET /api/v1/auth/google` | ❌ | OAuth Google. Phase 2 (bouton affiché mais non cliquable). |

**Vues concernées** : `/login`, `/account`, toutes les pages authentifiées.

**Type `Me`** (retourné par login/register/getMe) :
```ts
{ id, fullName, phoneMasked, role, email, homeZoneId, homeZoneName,
  budgetMaxXof, notifyFavorites, askFollowUp, notifyNews, hasGoogle,
  stats: { contacts, favorites, reviews } }
```

---

## 1. CLIENT (visiteur / connecté)

### 1.1 — `/` (Accueil client)

**Page** : `app/page.tsx` → `HomeScreen`
**Fonctions mock** :
- `getFeed(query: FeedQuery)` → liste paginée de plats/POS triés par pertinence
- `getDishCategories()` → catégories de plats actives

**Backend** :
| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getFeed` | `GET /api/v1/catalog/feed?zoneId=&lat=&lng=&budgetMin=&budgetMax=&openNow=&moment=&categoryId=&type=&q=&bbox=&limit=&cursor=` | ✅ | Fait : `backend/src/catalog/` (`CatalogController` + `CatalogService`). Retourne `FeedPage { items: FeedItem[], total, nextCursor }`. |
| `getDishCategories` | `GET /api/v1/dish-categories` | ✅ | Fait : public, ne retourne que `isActive = true`. |

**Adaptations** :
- Le `FeedItem` est une vue calculée (POS + plat du jour + distance + statut d'ouverture + classe de visibilité). Ce n'est pas un CRUD — c'est une **requête composée** avec jointures POS/dishes/dailySpecials/zones + calcul de distance + tri.
- Les règles pures (`time`, `open-status`, `visibility`) sont copiées de `frontend/src/shared/` dans `backend/src/catalog/rules/` : **garder les deux copies alignées**.
- Le centre d'une zone (position par défaut du client) est calculé depuis `boundaryGeoJson` ; sans contour, pas de distance ni de « points proches ».
- Frontend : `getFeed`, `getDishCategories`, `getZones` et `locate` appellent l'API quand `OKARE_API_URL` est défini, sinon les mocks. `zoneId` est désormais optionnel dans `FeedQueryDto` : sans zone, le service résout automatiquement depuis lat/lng ou prend la première zone active.

---

### 1.2 — `/p/[slug]` (Fiche point de vente)

**Page** : `app/p/[slug]/page.tsx` → `PosScreen`
**Fonctions mock** :
- `getPos(slug, viewer?)` → `PosPage` (pos + menu + avis récents)

**Backend** :
| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getPos(slug)` | `GET /api/v1/catalog/pos/:slug?lat=&lng=` | ✅ | Fait : `CatalogController.getPos`. Retourne `PosPage` : infos POS (sans adresse exacte si Particulier), menu visible (plats PUBLISHED + plats du jour marqués), 3 derniers avis PUBLISHED, note moyenne, photo de couverture. |

**Adaptations** :
- Le slug est l'identifiant public (pas l'UUID). L'endpoint doit chercher par `slug`, pas par `id`.
- `distanceM` est calculé côté serveur à partir du `viewer` (lat/lng).
- `openStatus` est calculé en temps réel à partir de `openingHours` + `posDayOverrides` + `publicHolidays`.
- `publicPoint` : si `hasPublicPlace = false`, renvoyer un point décalé (~300 m), jamais la vraie position.
- Le menu ne montre que les plats `status = PUBLISHED` et non supprimés, avec `isSpecial` et `isSoldOut` calculés du jour.

---

### 1.3 — `/p/[slug]/dish/[dishSlug]` (Fiche plat)

**Page** : `app/p/[slug]/dish/[dishSlug]/page.tsx` → `DishScreen`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getDish(slug, dishSlug)` | `GET /api/v1/catalog/pos/:slug/dish/:dishSlug?lat=&lng=` | ✅ | Fait : `CatalogController.getDish`. Retourne `DishPage` : le plat + résumé POS + autres plats du même POS + note du plat + photos. |

**Adaptations** :
- 404 si le point n'est pas `PUBLISHED`, ou si le plat n'est pas `PUBLISHED` / est supprimé (« Ce plat n'est plus au menu. »).
- Chargement commun avec 1.2 (`loadPosView`) : même statut d'ouverture, même distance, même tri des plats (plats du jour d'abord, épuisés à la fin) pour `others`.
- `rating` = note **du plat** (avis publiés avec ce `dishId`, 5 avis minimum), pas celle du point.
- `photos` = `[imageUrl]` (variante `card`) pour l'instant, comme le mock. ⚠️ L'upload enregistre `original/large/medium/thumb` (des clés, pas des URL) : à corriger à part, ça touche aussi le fil et la fiche POS.
- Frontend : `getDish` appelle l'API quand `OKARE_API_URL` est défini, sinon les mocks.

---

### 1.4 — `/map` (Carte)

**Page** : `app/map/page.tsx` → `MapScreen` (client-side)

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getMap(query)` | `GET /api/v1/catalog/map?zoneId=&lat=&lng=&bbox=&openNow=&budgetMin=&budgetMax=&moment=&categoryId=&type=&q=` | ✅ | Fait : `CatalogController.getMap`. Même moteur que le feed (`computeFeed`), retourne des `MapMarker[]` (posId, lat, lng, prix, label, openState…). Limité à 200 résultats. |

**Adaptations** :
- Mêmes paramètres et même validation que le feed (`FeedQueryDto`) ; `limit` et `cursor` sont ignorés (pas de pagination).
- `bbox` = `"ouest,sud,est,nord"` : seuls les points visibles sur la carte sont renvoyés (pré-filtre SQL avec marge, puis filtre exact sur la position affichée).
- La position du marqueur est la position **affichée** : décalée (~300 m) pour un Particulier sans lieu public, avec `isApproximate = true`.
- Frontend : `getMap` appelle l'API quand `OKARE_API_URL` est défini, sinon les mocks. ⚠️ Même limite que l'accueil : tant que `getZones` lit les mocks, la `zoneId` envoyée n'existe pas en base → carte vide en mode backend.

---

### 1.5 — `/search` (Recherche)

**Page** : `app/search/page.tsx` → `SearchScreen`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `search(query)` | `GET /api/v1/catalog/feed?q=&lat=&lng=…` | ✅ INTÉGRÉ | Utilise le même endpoint que le feed (`/catalog/feed`) avec le paramètre `q`. Recherche full-text (ILIKE) sur nom du plat, nom du POS, quartier, zone. Cross-zones : pas de filtre zone quand `q` est présent. |

---

### 1.6 — `/login` (Connexion)

Voir **section 0 — AUTH** ci-dessus.

---

### 1.7 — `/account` (Mon compte)

**Page** : `app/account/page.tsx` → `AccountScreen`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getMe` | `GET /api/v1/auth/me` | 🔧 | Voir section 0. |
| `updateMe` | `PATCH /api/v1/auth/me` | 🔧 | Voir section 0. |
| `deleteMe` | `DELETE /api/v1/auth/me` | ❌ | Voir section 0. |
| `logout` | `POST /api/v1/auth/logout` | 🔧 | Voir section 0. |

---

### 1.8 — `/account/claim` (Demande de rattachement vendeur)

**Page** : `app/account/claim/page.tsx` → `ClaimScreen`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `claimWithCode(code)` | `POST /api/v1/claim-requests/by-code` | ❌ | **Créer** : vérifier le code 6 chiffres, lier vendor → user, donner le rôle VENDOR. |
| `requestClaim(phone)` | `POST /api/v1/claim-requests/by-phone` | ❌ | **Créer** : cherche le vendeur par `contactPhone`, crée une demande PENDING. |
| `getMyClaims` | `GET /api/v1/claim-requests/mine` | ❌ | **Créer** : retourne les demandes de l'utilisateur connecté avec `vendorName`. |

**Adaptations** :
- Le `ClaimRequestsController` actuel est orienté admin (findAll, findPending). Il faut ajouter les routes CLIENT.
- La logique de rattachement : mettre à jour `vendor.userId`, donner le rôle `VENDOR`, audit log.

---

### 1.9 — `/favorites` (Mes favoris)

**Page** : `app/favorites/page.tsx` → `FavoritesScreen`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getFavoriteIds` | `GET /api/v1/favorites` | ✅ | Existe. **Adapter** : ne retourner que les `posId` pour le client. |
| `addFavorite` | `POST /api/v1/favorites` | ✅ | Existe. |
| `removeFavorite` | `DELETE /api/v1/favorites/:posId` | ✅ | Existe. |
| `getFavoritesToday` | `GET /api/v1/favorites/today?lat=&lng=` | ❌ | **Créer** : pour chaque favori, joindre POS + plat du jour + statut d'ouverture + distance. Vue composée. |
| `getMyContacts` | `GET /api/v1/contact-events/mine?limit=20` | ❌ | **Créer** : 20 derniers contacts du client avec posName, posSlug, dishName, answer, canAnswer. |
| `setFavoritesDigest` | `PATCH /api/v1/auth/me` | 🔧 | Champ `notifyFavorites` sur le profil. |

---

### 1.10 — `/q/[code]` (QR code)

**Page** : `app/q/[code]/page.tsx` — redirection vers `/p/{slug}?src=qr`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `resolveQrCode` | `GET /api/v1/catalog/qr/:code` | ❌ | **Créer** (public, sans auth) : cherche le POS par `qrCode`, incrémente `qrScans` dans `pos_daily_stats` (une fois par appareil/heure via cookie `okare_device`). Retourne `{ slug, unavailable }`. |

---

### 1.11 — `/r/[token]` (Rapport partagé)

**Page** : `app/r/[token]/page.tsx` → `StatsView`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getSharedReport` | `GET /api/v1/catalog/report/:token` | 🔧 | Le CRUD stats-share-links existe mais ne retourne que le lien brut. **Adapter** : vérifier `revokedAt`, calculer le `StatsReport` (30 derniers jours) à partir de `pos_daily_stats` + `pos_dish_daily_stats`. Public (sans auth). |

---

### 1.12 — Contacts (modales, pas de page dédiée)

**Fonctions mock** (appelées depuis la fiche POS / plat / favoris) :

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `createContact` | `POST /api/v1/contact-events` | ✅ | Existe, mais le service doit être **enrichi** : calcul de `isCounted` (dédoublonnage), génération de l'URL WhatsApp/tel, création automatique du `follow_up`, incrément des stats journalières. |
| `getPendingFollowUp` | `GET /api/v1/contact-follow-ups/pending` | ❌ | **Créer** : retourne le suivi le plus récent sans réponse, entre 10 min et 48h, pour l'utilisateur connecté. |
| `getFollowUp` | `GET /api/v1/contact-follow-ups/:contactId` | ✅ | Existe. |
| `answerFollowUp` | `PATCH /api/v1/contact-follow-ups/:contactId/answer` | ✅ | Existe, mais le service doit **créer les `order_items`** quand la réponse est YES. |

---

### 1.13 — Signalements et avis (modales)

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `createReport` | `POST /api/v1/reports` | ✅ | Existe. Vérifier la logique de dédoublonnage (1 signalement/raison/POS/jour). |
| `createReview` | `POST /api/v1/reviews` | ✅ | Existe. Doit vérifier : contact existant, follow-up YES, pas de doublon, dans les 14 jours. |
| `getNotifications` | `GET /api/v1/notifications` | ✅ | Existe. Filtrer par userId connecté. |

---

## 2. VENDEUR

### 2.1 — `/seller` (Accueil vendeur)

**Page** : `app/seller/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getVendorMe` | `GET /api/v1/vendors/me` | ✅ INTÉGRÉ | Retourne `VendorHome` (fiche, points enrichis, contacts du jour et de la veille, zones, téléphone de l'agent). Vue vide si le compte n'a pas de fiche vendeur. |

**Adaptations** :
- `VendorHome` est la vue la plus riche. Le vendeur est identifié par `vendor.userId = currentUser.id`.
- `contactsToday` / `contactsYesterday` : somme des contacts de tous les POS du vendeur, par date.
- `zones` : zones où se trouvent ses POS, avec centres et quartiers.

---

### 2.2 — `/seller/points` (Mes points de vente)

Utilise `getVendorMe()` — même endpoint que 2.1.

---

### 2.3 — `/seller/points/new` (Créer un point)

**Page** : `app/seller/points/new/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getZones` | `GET /api/v1/catalog/zones` | ✅ INTÉGRÉ | Endpoint public dans `CatalogController.getZones`. Retourne zones actives avec centre calculé et quartiers. Frontend branché (`backendEnabled()`). |
| `locate` | `GET /api/v1/catalog/locate?lat=&lng=` | ✅ INTÉGRÉ | Endpoint public dans `CatalogController.locate`. Retourne la zone la plus proche (distance au centre). Frontend branché (`backendEnabled()`). |
| `checkDuplicates` | `POST /api/v1/points-of-sale/check-duplicates` | ✅ INTÉGRÉ | Points avec le même WhatsApp, ou à moins de 50 m avec un nom proche. Simple avertissement. |
| `checkPosName` | `POST /api/v1/points-of-sale/check-name` | ✅ INTÉGRÉ | Nom réservé à un seul vendeur, réutilisable par lui dans une autre zone. Vérifié aux étapes 1 et 2, puis à l'enregistrement (409 `POS_NAME_TAKEN`). |
| `createPos` | `POST /api/v1/points-of-sale` + `POST /api/v1/media/upload/POS/:id` | ✅ INTÉGRÉ | Slug unique et QR code générés par l'API. Vendeur : fiche retrouvée à partir du compte ; équipe : `vendorId` obligatoire. Un Particulier n'a qu'un point (409 `PARTICULIER_SINGLE_POS`). Façade envoyée avec `?cover=1`. |
| `getDishCategories` | `GET /api/v1/dish-categories` | ✅ | Fait : public, ne retourne que `isActive = true`. |

---

### 2.4 — `/seller/points/[posId]` (Vue d'ensemble d'un point)

**Page** : `app/seller/points/[posId]/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getManagedPos` | `GET /api/v1/points-of-sale/:id/managed` | ✅ INTÉGRÉ | Vue composée par `ManagedPosService`. `qrScans7d` reste à 0 tant que `pos_daily_stats` n'est pas alimentée. |

---

### 2.5 — `/seller/points/[posId]/info` (Informations du point)

**Page** : `app/seller/points/[posId]/info/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getPosInfo` | `GET /api/v1/points-of-sale/:id` | ✅ | Vérifier que les champs correspondent à `PosInfo` (name, type, description, landmark, whatsappPhone, callPhone, hasPublicPlace, services, version, zoneName, neighborhood). |
| `updatePosInfo` | `PATCH /api/v1/points-of-sale/:id` | ✅ INTÉGRÉ | Contrôle de version : 409 `VERSION_CONFLICT` si la fiche a changé. Le statut ne passe plus par cette route. |
| `deletePos` | `DELETE /api/v1/points-of-sale/:id` | ✅ INTÉGRÉ | Suppression douce, ouverte au vendeur du point et à l'agent de la zone. Point suspendu : admins seulement (403). |
| `moderatePos` | `POST /api/v1/points-of-sale/:id/moderate` | ✅ INTÉGRÉ | `hold`, `publish`, `archive` ; `suspend` (motif obligatoire) et `reactivate` réservés aux admins. |
| Photos (cover, add, remove) | `GET/POST/DELETE /api/v1/media/…` | ✅ INTÉGRÉ | `?cover=1` à l'envoi : photo de l'entrée (`coverMediaId`). `isCover` la distingue des autres photos. |

---

### 2.6 — `/seller/points/[posId]/menu` (Menu)

**Page** : `app/seller/points/[posId]/menu/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getMenu` | `GET /api/v1/dishes/pos/:posId` + `GET /daily-specials/pos/:posId/date/:date` + `GET /dish-categories` | ✅ INTÉGRÉ | Compose `MenuDish[]` depuis 3 appels API (plats + specials today/yesterday + catégories pour `illustrationKey`). |
| `saveDish` | `POST/PATCH /api/v1/dishes` + `POST/DELETE /api/v1/daily-specials` | ✅ INTÉGRÉ | Crée/modifie le plat puis gère `isSpecial` via daily-specials et `soldOutOn` via le DTO. |
| `dishAction` | `PATCH/DELETE /api/v1/dishes/:id` + `POST/DELETE /api/v1/daily-specials` | ✅ INTÉGRÉ | Compose les bonnes requêtes selon l'action (publish, hold, sold-out, back-in-stock, delete, special-on, special-off). |
| `repeatYesterdaySpecials` | `GET /api/v1/daily-specials/pos/:posId/date/:date` + `POST /api/v1/daily-specials` | ✅ INTÉGRÉ | Reprend les plats d'hier encore au menu, dans la limite de 3 par jour (limite vérifiée aussi par l'API). |
| `markPricesChecked` | `PATCH /api/v1/points-of-sale/:id` (body `{pricesCheckedAt}`) | ✅ INTÉGRÉ | Envoie `pricesCheckedAt: new Date().toISOString()` via le DTO existant. |

---

### 2.7 — `/seller/points/[posId]/menu/[dishId]` (Éditer un plat)

**Page** : `app/seller/points/[posId]/menu/[dishId]/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getDish` | `GET /api/v1/dishes/:id` | ✅ | Existe. |
| `getDishCategories` | `GET /api/v1/dish-categories` | ✅ INTÉGRÉ | Appel API avec fallback mock. Public (pas de auth guard sur GET). |

---

### 2.8 — `/seller/points/[posId]/hours` (Horaires)

**Page** : `app/seller/points/[posId]/hours/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `saveOpeningHours` | `PATCH /api/v1/points-of-sale/:id` (body `{openingHours, holidayPolicy, hoursConfirmedAt}`) | ✅ INTÉGRÉ | Champs ajoutés au DTO. |
| `setDayStatus` | `GET/DELETE/POST /api/v1/pos-day-overrides` | ✅ INTÉGRÉ | Lecture + suppression/création d'override pour la date du jour. |

---

### 2.9 — `/seller/points/[posId]/qr` (QR code)

Lecture seule — utilise `getManagedPos` qui retourne `qrCode`. Pas d'appel API spécifique.

---

### 2.10 — `/seller/points/[posId]/stats` (Statistiques)

**Page** : `app/seller/points/[posId]/stats/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getPosStats` | `GET /api/v1/points-of-sale/:id/stats?from=&to=&days=` | ❌ | **Créer** : le CRUD `pos-stats` retourne des lignes brutes. Il faut un **endpoint agrégé** qui calcule `StatsReport` (sommes, comparaison période précédente, byDay[], byDish[], byPos[]). Le cas `posId='all'` (tous les POS du vendeur) n'existe pas non plus. |
| `createShareLink` | `POST /api/v1/stats-share-links` | ✅ | Existe. Doit générer un token unique et retourner `{ url: /r/{token}, token }`. |

---

### 2.11 — `/seller/points/[posId]/reviews` (Avis)

**Page** : `app/seller/points/[posId]/reviews/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getPosReviews` | `GET /api/v1/reviews/pos/:posId` | ✅ | **Adapter** : retourner `ManagedReview` (avec `author` = nom anonymisé, `dishName` = jointure, `reply` = vendorReply). |
| `replyReview` | `PATCH /api/v1/reviews/:id` | ✅ | Champs : `vendorReply`, `vendorRepliedAt`, `vendorRepliedById`. |

---

### 2.12 — `/seller/profile` (Profil vendeur)

**Page** : `app/seller/profile/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `updateVendorProfile` | `PATCH /api/v1/vendors/me` | ✅ INTÉGRÉ | Met à jour `displayName`, `contactName` et `email` de sa propre fiche. Persistance corrigée (`repo.update` au lieu de `repo.save`). |

---

## 3. AGENT TERRAIN (`FIELD_AGENT`)

L'agent utilise les mêmes vues que le vendeur + le dashboard (accès restreint à ses zones).

### 3.1 — Vues partagées avec le vendeur
Toutes les routes `/seller/points/*` fonctionnent pour l'agent (via la permission `pos.update`).
L'agent peut créer des points pour d'autres vendeurs (`input.vendorId`).

### 3.2 — Dashboard (accès limité à ses zones)
L'agent a accès à `/dashboard` mais filtré par `agent_zones` (table de liaison agent–zone).

**Endpoints spécifiques agent** :
| Fonction | Endpoint | Statut | À faire |
|---|---|---|---|
| `createClaimCode(vendorId)` | `POST /api/v1/claim-requests/claim-code` | ❌ | **Créer** : l'agent/admin génère un code 6 chiffres pour un vendeur, retourne le code + URL WhatsApp. |

**Adaptations** :
- La logique de scope (filtrer les requêtes de l'agent à ses zones) doit être ajoutée dans chaque endpoint de liste du dashboard. Chaque requête vérifie `agent_zones` pour le rôle `FIELD_AGENT`.

---

## 4. ADMIN

### 4.1 — `/dashboard` (Tableau de bord — DB1)

**Page** : `app/dashboard/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getAdminDashboard` | `GET /api/v1/admin/dashboard?from=&to=` | ✅ INTÉGRÉ | `AdminDashboardController` + `AdminDashboardService` : agrège contacts (contact_events), confirmés (pos_daily_stats), note moyenne (reviews), POS publiés/nouveaux 7j, courbe par jour, watchlist (reports + responseRate + pricesCheckedAt), activité récente (audit_logs). `topDishes` reste `[]` (à brancher sur pos_dish_daily_stats). Filtres géographiques pas encore implémentés côté backend. |

---

### 4.1bis — Recherche globale (Ctrl+K dans l'en-tête)

**Composant** : `SearchPalette.tsx` dans `AdminShell`

| Fonction | Endpoint backend | Statut | Détail |
|---|---|---|---|
| `dashboardSearch(q)` | `GET /points-of-sale?q=` + `GET /vendors?q=` + `GET /admin/users?q=` | ✅ INTÉGRÉ | Recherche debounced (300 ms, min 2 chars). Résultats groupés : POS (clic → fiche), Vendeurs (clic → fiche), Utilisateurs (affichage seul, pas de navigation). Max 8 résultats par catégorie. |

---

### 4.2 — `/dashboard/points` (Points de vente — DB2)

**Page** : `app/dashboard/points/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listTeamPos` | `GET /api/v1/points-of-sale` (avec vendor, zone, zone.category) | ✅ INTÉGRÉ | Appelle `GET /points-of-sale`, mappe chaque POS vers `AdminPosRow` via `mapToManagedPos` (calcul `openStatus` côté frontend). Filtres (pending, prices, lowResponse, suspended, inactive, potential) appliqués côté frontend. `contacts7d`, `contacts30`, `qrScans7d`, `qrOrders7d`, `dishCount` restent à 0 (stats pas encore en backend). |
| `moderatePos` | `POST /api/v1/points-of-sale/:id/moderate` | ❌ | **Créer** : cycle de vie (hold, publish, suspend, reactivate, archive). Suspension = admin seulement, motif obligatoire. Reste mock. |

---

### 4.3 — `/dashboard/points/[posId]` (Détail d'un point — DB3)

**Page** : `app/dashboard/points/[posId]/page.tsx` (onglets : info, menu, hours, stats, reviews, ads, qr, history)

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getManagedPos` | `GET /api/v1/points-of-sale/:id` (avec vendor, zone, zone.category) | ✅ INTÉGRÉ | Fiche complète via `mapToManagedPos`. Champs calculés (contacts, specials, overrides) restent aux valeurs par défaut. |
| `getPosSheet` | `GET /api/v1/points-of-sale/:id` (vendor inclus) | ✅ INTÉGRÉ | Infos POS + vendor (nom, hasAccount) depuis l'API. `agentName`, `featuredUntil`, `specialPublishedAt` restent null (données pas encore en backend). |
| `getPosInfo` | `GET /api/v1/points-of-sale/:id` | ✅ INTÉGRÉ | Lecture des infos du POS depuis l'API. |
| `updatePosInfo` | `PATCH /api/v1/points-of-sale/:id` | ✅ INTÉGRÉ | Modification du POS via l'API (name, type, whatsapp, etc.). Validation côté frontend avant appel. |
| `deletePos` | `DELETE /api/v1/points-of-sale/:id` | ✅ INTÉGRÉ | Soft-delete via l'API. |
| `getPosAds` | `GET /api/v1/subscriptions?posId=` | 🔧 | CRUD existe. Reste mock (données d'exemple). |
| `getPosHistory` | `GET /api/v1/audit-logs/entity/PointOfSale/:posId` | ✅ INTÉGRÉ | Branché sur l'API. Résolution noms acteurs. |
| Menu (getMenu, saveDish, dishAction, repeatYesterdaySpecials) | `GET/POST/PATCH/DELETE /dishes` + `/daily-specials` + `/dish-categories` | ✅ INTÉGRÉ | Menu complet branché sur l'API. |
| Horaires (saveOpeningHours, setDayStatus) | `PATCH /points-of-sale/:id` + `GET/POST/DELETE /pos-day-overrides` | ✅ INTÉGRÉ | Horaires, politique jours fériés, overrides intégrés. |
| markPricesChecked | `PATCH /points-of-sale/:id` | ✅ INTÉGRÉ | Envoie `pricesCheckedAt`. |
| Photos | `GET/POST/DELETE /api/v1/media/…` | 🔧 | CRUD media existe. Upload via `StorageService` (Sharp). |

---

### 4.4 — `/dashboard/vendors` (Vendeurs — DB8)

**Page** : `app/dashboard/vendors/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listVendors` | `GET /api/v1/vendors` + `GET /api/v1/points-of-sale` | ✅ INTÉGRÉ | Appelle les 2 endpoints, calcule `points[]`, `hasAccount`, `ageDays`, `mainPosId` côté frontend. `agentName`, `contacts30`, `adLabel` restent à enrichir côté backend. |
| Export CSV | — (côté client) | ✅ INTÉGRÉ | Téléchargement CSV depuis les données affichées (`lib/csv.ts`). |
| Import XLS | `POST /api/v1/vendors/import` | ✅ | Fait. |

---

### 4.5 — `/dashboard/vendors/[vendorId]` (Détail vendeur)

**Page** : `app/dashboard/vendors/[vendorId]/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getVendor` | `GET /api/v1/vendors/:id` + `GET /api/v1/points-of-sale/vendor/:vendorId` | ✅ INTÉGRÉ | Rendu serveur, données API. |
| `getVendorPos` | `GET /api/v1/points-of-sale/vendor/:vendorId` | ✅ INTÉGRÉ | Liste des POS du vendeur avec zone. |
| `createPos` (vendeur) | `POST /api/v1/points-of-sale` | ✅ INTÉGRÉ | Nouveau POS via `/dashboard/vendors/[vendorId]/point/new`, `vendorId` passé au wizard. |
| `createClaimCode` | `POST /api/v1/claim-requests/claim-code` | ❌ | Voir section 3.2. |

---

### 4.6 — `/dashboard/zones` (Zones — DB5)

**Page** : `app/dashboard/zones/page.tsx` + `app/dashboard/geography/[countryId]/[cityId]/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listZonesAdmin` | `GET /api/v1/zones` | ✅ INTÉGRÉ | Branché sur l'API. Cache-busting `_t` ajouté. |
| `createZone` | `POST /api/v1/zones` | ✅ INTÉGRÉ | Résolution catégorie A/B/C → UUID via `GET /zone-categories?cityId=`. |
| `updateZone` | `PATCH /api/v1/zones/:id` | ✅ INTÉGRÉ | Branché sur l'API. |
| `deleteZone` | `DELETE /api/v1/zones/:id` | ✅ INTÉGRÉ | Ajouté avec Sheet de confirmation. |
| `setZoneActive` | `PATCH /api/v1/zones/:id` | ✅ INTÉGRÉ | Via l'update (champ `isActive`). |
| `getPriceGrid` | `GET /api/v1/price-grid` | ⏳ | Encore sur données fictives. |
| `savePriceGrid` | `PATCH /api/v1/price-grid` | ⏳ | Encore sur données fictives. |

---

### 4.7 — `/dashboard/geography` (Pays, villes, quartiers)

**Pages** : `geography/page.tsx` → `[countryId]/page.tsx` → `[countryId]/[cityId]/page.tsx` → `.../neighborhoods/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getGeography` | `GET /api/v1/admin/geography` | ✅ INTÉGRÉ | Vue composée pays + villes + zones + quartiers. |
| `createCountry` | `POST /api/v1/countries` | ✅ INTÉGRÉ | |
| `updateCountry` | `PATCH /api/v1/countries/:id` | ✅ INTÉGRÉ | |
| `deleteCountry` | `DELETE /api/v1/countries/:id` | ✅ INTÉGRÉ | Avec Sheet de confirmation. |
| `createCity` | `POST /api/v1/cities` | ✅ INTÉGRÉ | |
| `updateCity` | `PATCH /api/v1/cities/:id` | ✅ INTÉGRÉ | |
| `deleteCity` | `DELETE /api/v1/cities/:id` | ✅ INTÉGRÉ | Avec Sheet de confirmation. |
| `setCityActive` | `PATCH /api/v1/cities/:id` | ✅ INTÉGRÉ | Via l'update. |
| `saveNeighborhood` | `POST/PATCH /api/v1/neighborhoods` | ✅ INTÉGRÉ | |
| `deleteNeighborhood` | `DELETE /api/v1/neighborhoods/:id` | ✅ INTÉGRÉ | Sheet de confirmation (plus de `confirm()` natif). |

---

### 4.8 — `/dashboard/claims` (Demandes de rattachement)

**Page** : `app/dashboard/claims/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listClaims` | `GET /api/v1/claim-requests` | ✅ INTÉGRÉ | Enrichi : joindre vendor (name, contactName, phone, points), requester (name, phone), samePhone, reviewedBy. |
| `reviewClaim` | `PATCH /api/v1/claim-requests/:id/review` | ✅ INTÉGRÉ | Enrichi : lie vendor → user, promeut CLIENT→VENDOR, rejette les autres demandes en attente. |

---

### 4.9 — `/dashboard/users` (Utilisateurs — DB6)

**Page** : `app/dashboard/users/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listUsers` | `GET /api/v1/admin/users?q=` | ✅ INTÉGRÉ | Liste avec phone, role, scope, lastSeen, blocked. Paramètre `?q=` ajouté (recherche par nom, phone, email). |
| `createUser` | `POST /api/v1/admin/users` | ✅ INTÉGRÉ | |
| `updateUser` | `PATCH /api/v1/admin/users/:id` | ✅ INTÉGRÉ | |
| `deleteUser` | `DELETE /api/v1/admin/users/:id` | ✅ INTÉGRÉ | Super-admin requis pour supprimer un super-admin. |
| `setUserBlocked` | `PATCH /api/v1/admin/users/:id/block` | ✅ INTÉGRÉ | |
| `setUserRole` | `PATCH /api/v1/admin/users/:id/role` | ✅ INTÉGRÉ | Un seul rôle par personne. |

---

### 4.10 — `/dashboard/roles` (Droits par rôle — DB7)

**Page** : `app/dashboard/roles/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getRolePermissions` | `GET /api/v1/role-permissions` | ✅ INTÉGRÉ | Liste plate `{role, permission, granted}[]` transformée en `Record<Permission, Role[]>` (fusion avec `DEFAULT_PERMISSIONS`). |
| `setRolePermission` | `POST /api/v1/role-permissions` | ✅ INTÉGRÉ | Envoie `{role, permission, granted}`. SUPER_ADMIN only. |

---

### 4.11 — `/dashboard/reports` (Signalements — DB9)

**Page** : `app/dashboard/reports/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listReports` | `GET /api/v1/reports` | ✅ INTÉGRÉ | Enrichi : joindre POS (name, type, zone), calculer `effect`. Audit log sur résolution. |
| `resolveReport` | `PATCH /api/v1/reports/:id/resolve` | ✅ INTÉGRÉ | Enrichi : audit log avec before/after. |

---

### 4.12 — `/dashboard/audit` (Journal d'audit — DB10)

**Page** : `app/dashboard/audit/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listAudit` | `GET /api/v1/audit-logs` | ✅ INTÉGRÉ | Enrichi : résolution noms acteurs, detail from `after` JSON. Export CSV côté client. |

---

### 4.13 — `/dashboard/media` (Médiathèque — DB11)

**Page** : `app/dashboard/media/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getMediaLibrary` | `GET /api/v1/admin/media` | ❌ | **Créer** : vue composée (stats + liste enrichie avec POS name, uploadedBy name, state calculé). |
| `reviewMedia` | `PATCH /api/v1/media/:id/review` | ❌ | **Créer** : approve → status READY ; reject → status REJECTED. |
| `assignMedia` | `PATCH /api/v1/media/:id/assign` | ❌ | **Créer** : lier une photo à un POS (façade ou autre). |
| `deleteMedia` | `DELETE /api/v1/media/:id` | ✅ | Existe (soft-delete). |

---

### 4.14 — `/dashboard/settings` (Paramètres — DB12)

**Page** : `app/dashboard/settings/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `getSettings` | `GET /api/v1/settings` | ✅ | Existe. **Adapter** : retourner un objet fusionné au lieu de lignes clé/valeur. |
| `saveSettings` | `PATCH /api/v1/settings` | ✅ | Existe. Accepter un objet et éclater en lignes clé/valeur. |

#### Activation des abonnements (bouton « Activer les abonnements » sur le dashboard)

Le bouton déclenche le passage du mode **lancement gratuit** au mode **abonnements actifs**. Concrètement :
- Tous les vendeurs dont l'ancienneté (date de publication du 1er POS) ≥ seuil choisi (`minVendorAgeDays` : 15/30/60 j) deviennent redevables.
- Un préavis (`noticeDays` : 3/7/14 j) est envoyé avant la baisse de visibilité des POS non payés.
- Le message d'annonce (`announceTemplate`) est envoyé à chaque vendeur concerné (WhatsApp ou e-mail selon `vendorChannel`).

| Endpoint nécessaire | Statut | Description |
|---|---|---|
| `POST /api/v1/subscriptions/activate` | ❌ | **Créer** : passe `subscriptionsEnabled = true` dans les settings, calcule les vendeurs éligibles (ancienneté ≥ seuil), crée un `subscription` par vendeur + un `vendor-notice` (préavis), envoie le message d'annonce. SUPER_ADMIN only. |
| `GET /api/v1/subscriptions/preview` | ❌ | **Créer** : retourne le nombre de vendeurs qui seraient touchés avec le seuil actuel (pour afficher un récap avant activation). |
| `POST /api/v1/vendor-notices` | ❌ | **Créer** : envoi de notifications individuelles aux vendeurs (WhatsApp Business API ou e-mail). |
| `GET /api/v1/subscriptions` | ❌ | **Créer** : liste des abonnements (vendeur, statut, date échéance, paiement). |
| `PATCH /api/v1/subscriptions/:id` | ❌ | **Créer** : modifier un abonnement (prolonger, suspendre). |

---

### 4.15 — `/dashboard/more` (Plus)

**Page** : `app/dashboard/more/page.tsx`

| Fonction mock | Endpoint backend | Statut | À faire |
|---|---|---|---|
| `listAdsOverview` | `GET /api/v1/subscriptions/overview` | ❌ | **Créer** : compter les abonnements actifs et en attente de paiement. |

---

## 5. SUPER-ADMIN

Le super-admin a toutes les permissions de l'admin, plus :

### 5.1 — Droits exclusifs

| Fonction | Endpoint | Statut | Restriction |
|---|---|---|---|
| `setUserRole` | `PATCH /api/v1/admin/users/:id/role` | ✅ INTÉGRÉ | `SUPER_ADMIN` only (permission `role.assign`). |
| `setRolePermission` | `POST /api/v1/role-permissions` | ✅ INTÉGRÉ | `SUPER_ADMIN` only (permission `permission.manage`). |
| `saveSettings` | `PATCH /api/v1/settings` | ✅ | `SUPER_ADMIN` only (permission `settings.manage`). |
| Soft-delete / restore POS | `DELETE/PATCH /api/v1/points-of-sale/:id` | ✅ | Déjà restreint dans le contrôleur. |

### 5.2 — Mêmes vues que l'admin

Le super-admin utilise toutes les vues du dashboard (sections 4.1 à 4.15) sans restriction de zone.

---

## 6. MAINTENANCE (backend uniquement)

### 6.1 — Purge des POS supprimés

**Service** : `backend/src/maintenance/pos-purge.service.ts`
**Cron** : chaque nuit à 3 h (Africa/Porto-Novo) — `POS_PURGE_ENABLED=true`
**Script** : `npm run purge:pos [-- --dry-run]`

| Statut | Détail |
|---|---|
| ✅ FAIT | Supprime définitivement les POS dont `deletedAt` >= `POS_PURGE_AFTER_DAYS` (défaut 30). Transaction par POS. Cascade : plats, stats journalières, signalements, médias (fichiers disque inclus), favoris, contacts, avis. Journal d'audit `pos.purge` conservé. |

### 6.2 — Purge des comptes utilisateurs

**Service** : `backend/src/maintenance/user-purge.service.ts`
**Cron** : chaque nuit à 3 h 30
**Script** : `npm run purge:users [-- --dry-run]`

| Statut | Détail |
|---|---|
| ✅ FAIT | Bloqué >= 60 j → soft-delete + révocation sessions. Supprimé >= 30 j → purge définitive (avis, signalements, médias, claims). Notes POS recalculées après suppression des avis. Journal d'audit `user.purge` conservé. |

---

## RÉSUMÉ — Tous les endpoints à créer ou adapter

### P0 — Bloqueurs (auth)
| # | Endpoint | Type |
|---|----------|------|
| 1 | `POST /auth/register` | 🔧 adapter |
| 2 | `POST /auth/login` | 🔧 adapter |
| 3 | `POST /auth/logout` | 🔧 adapter |
| 4 | `GET /auth/me` | 🔧 adapter |
| 5 | `PATCH /auth/me` | 🔧 adapter |
| 6 | `DELETE /auth/me` | ❌ créer |

### P1 — Routes publiques (CatalogController)
| # | Endpoint | Type |
|---|----------|------|
| 7 | `GET /catalog/feed` | ✅ fait |
| 8 | `GET /catalog/pos/:slug` | ✅ fait |
| 9 | `GET /catalog/pos/:slug/dish/:dishSlug` | ✅ fait |
| 10 | `GET /catalog/map` | ✅ fait |
| 11 | `GET /catalog/feed?q=` (recherche) | ✅ intégré |
| 12 | `GET /catalog/qr/:code` | ❌ créer |
| 13 | `GET /catalog/locate` | ✅ fait + intégré |
| 14 | `GET /catalog/report/:token` | ❌ créer |
| 15 | `GET /dish-categories` (rendre public) | ✅ fait |
| 16 | `GET /catalog/zones` (public, actives + centres + quartiers) | ✅ fait + intégré |

### P2 — Espace vendeur
| # | Endpoint | Type |
|---|----------|------|
| 17 | `GET /vendors/me` | ✅ fait |
| 18 | `PATCH /vendors/me` | ✅ fait |
| 19 | `GET /points-of-sale/:id/managed` | ✅ fait |
| 20 | `GET /points-of-sale/:id/stats` (agrégé) | ❌ créer |
| 21 | `POST /points-of-sale/check-duplicates` | ✅ fait |
| 22 | `POST /dishes/:id/action` | ✅ couvert par `PATCH/DELETE /dishes/:id` + `/daily-specials` |
| 23 | `POST /points-of-sale/:id/repeat-specials` | ✅ couvert par `/daily-specials` |
| 24 | `PATCH /points-of-sale/:id/prices-checked` | ✅ couvert par `PATCH /points-of-sale/:id` |
| 25 | `PUT /points-of-sale/:id/day-status` | ✅ couvert par `/pos-day-overrides` |
| 26 | `POST /claim-requests/claim-code` | ❌ créer |
| 27 | `POST /claim-requests/by-code` | ❌ créer |
| 28 | `POST /claim-requests/by-phone` | ❌ créer |
| 29 | `GET /claim-requests/mine` | ❌ créer |

### P3 — Espace client (enrichissements)
| # | Endpoint | Type |
|---|----------|------|
| 30 | `GET /favorites/today` | ❌ créer |
| 31 | `GET /contact-events/mine` | ❌ créer |
| 32 | `GET /contact-follow-ups/pending` | ❌ créer |

### P4 — Dashboard admin
| # | Endpoint | Type |
|---|----------|------|
| 33 | `GET /admin/dashboard` | ✅ INTÉGRÉ |
| 34 | `GET /admin/pos` (enrichi) | 🔧 adapter |
| 35 | `GET /points-of-sale/:id/sheet` | ❌ créer |
| 36 | `POST /points-of-sale/:id/moderate` | ❌ créer |
| 37 | `GET /vendors` + `GET /points-of-sale` | ✅ INTÉGRÉ |
| 38 | `GET /admin/geography` | ✅ INTÉGRÉ |
| 39 | `GET /admin/users` | ✅ INTÉGRÉ |
| 40 | `POST /admin/users` | ✅ INTÉGRÉ |
| 41 | `PATCH /admin/users/:id` | ✅ INTÉGRÉ |
| 42 | `DELETE /admin/users/:id` | ✅ INTÉGRÉ |
| 43 | `PATCH /admin/users/:id/block` | ✅ INTÉGRÉ |
| 44 | `PATCH /admin/users/:id/role` | ✅ INTÉGRÉ |
| 45 | `GET /admin/media` | ❌ créer |
| 46 | `PATCH /media/:id/review` | ❌ créer |
| 47 | `PATCH /media/:id/assign` | ❌ créer |
| 48 | `GET /subscriptions/overview` | ❌ créer |

### CRUDs existants réutilisables directement (avec enrichissements)
- `GET/POST/DELETE /favorites` → favoris basiques ✅
- `GET/POST/PATCH/DELETE /role-permissions` → droits (adapter la shape) 🔧
- `GET /audit-logs` → journal (enrichi avec user fullName + detail) ✅
- `GET/POST/PATCH /reports` → signalements (enrichir avec posName) 🔧
- `GET/PATCH /claim-requests` → demandes (enrichir avec vendor/requester details) 🔧
- `GET/POST /countries`, `GET/POST /cities`, `GET/POST/PATCH/DELETE /neighborhoods` → géo ✅
- `GET /zones`, `GET/PATCH /price-grid` → lecture/écriture ✅
- `POST /vendors/import` → import en masse XLS ✅
- `GET/POST /stats-share-links` → liens partage ✅
- `POST /contact-events` → contacts (enrichir logique métier) 🔧
- `GET/PATCH /contact-follow-ups` → suivis ✅
- `GET/POST/PATCH /reviews` → avis (enrichir jointures) 🔧
- `GET /notifications` → notifications ✅
- `GET/PATCH /settings` → paramètres (adapter format objet) 🔧

---

## Compteur final (mis à jour 23/12/2026)

| Catégorie | ❌ Créer | 🔧 Adapter | ✅ Fait |
|---|---|---|---|
| Auth (P0) | 1 | 5 | — |
| Catalog public (P1) | 2 | — | 8 |
| Vendeur (P2) | 5 | — | 8 |
| Client enrichi (P3) | 3 | — | — |
| Dashboard admin (P4) | 6 | 1 | 9 |
| CRUDs existants | — | 6 | 8 |
| Maintenance | — | — | 2 |
| **Total** | **17** | **12** | **35** |
