# Géographie — Restructuration & CRUD complet

## Ce qui a été fait

- **Navigation hiérarchique** : la page unique Géographie est découpée en 4 pages :
  Pays → Villes → Zones → Quartiers (URLs imbriquées `geography/[countryId]/[cityId]/…`)
- **CRUD sur toutes les entités** (Modifier / Supprimer) : pays, villes, zones, quartiers
- **Zones branchées sur l'API NestJS** : `GET /zones`, `POST`, `PATCH`, `DELETE` (plus de données fictives)
- **Résolution catégorie** : le code A/B/C est converti en UUID via `GET /zone-categories?cityId=xxx` avant création
- **Cache-busting** : paramètre `_t` ajouté pour contourner le cache 5 min du backend sur `GET /zones`
- **Popups de suppression** : `window.confirm()` natif remplacé par des Sheet de confirmation sur quartiers et zones
- **Fix curseur** : le curseur ne quitte plus le champ de saisie dans les Sheet (bug `useEffect` / `onClose`)
- **Sidebar** : lien « Zones » retiré (accessible via Pays → Villes → Zones)
- **Tableau zones** : scrollable par défaut, en-têtes sur une seule ligne

## Fichiers créés

- `app/dashboard/geography/[countryId]/page.tsx` — Villes
- `app/dashboard/geography/[countryId]/[cityId]/page.tsx` — Zones
- `app/dashboard/geography/[countryId]/[cityId]/neighborhoods/page.tsx` — Quartiers
- `components/dashboard/geography/CountriesScreen.tsx`
- `components/dashboard/geography/CitiesScreen.tsx`
- `components/dashboard/geography/CityZonesScreen.tsx`
- `components/dashboard/geography/NeighborhoodsScreen.tsx`

## Fichiers supprimés

- `GeographyScreen.tsx`, `CountriesCities.tsx`, `NeighborhoodsCard.tsx`
