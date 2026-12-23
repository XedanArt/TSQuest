# 27 — Multi-maps (trou de caverne → caverne)

> Ajoutée le 22.12.2026. Premier pas vers le multi-maps : deux zones (Plaine, Caverne) reliées par des portails, avec retour possible.

## Ce que c'est

Le monde est désormais découpé en **zones** indépendantes. Chaque zone est une grille 18×18 autonome (même format que la plaine d'origine), générée procéduralement. Deux zones sont en place :

- **Plaine** : la zone historique (couleurs d'herbe), avec son « trou d'entrée de caverne » en (2,2) ;
- **Caverne** : teintes sombres (violettes/grises), portail au centre (9,9).

Marcher sur le portail d'une zone téléporte le joueur à la **case d'arrivée** de la zone destination (toujours adjacente à ce portail → pas de boucle infinie).

Chaque zone porte aussi un drapeau **`combat`** qui définit sa nature :

- **Plaine** (`combat: false`) : zone **paisible** — aucun combat possible, uniquement des PNJ ;
- **Caverne** (`combat: true`) : zone **de combat** — c'est là que vivent les créatures (bestiaire).

Le gating suit la nature de la zone, pas son id : les PNJ sont cherchés seulement en plaine, les créatures seulement dans les zones de combat (`interaction.ts`) ; la mini map dessine les PNJ en plaine et les créatures dans les zones de combat.

## Technique

- **`src/game/maps.ts`** : registre `ZONES` (déclarations de zone : id, nom, couleurs du sol, case du portail, destination, case d'arrivée, **`combat`**), `zoneParId`, `seedDeZone`, `construireMapZone`, `zoneInitiale`.
  - **Convention de seed** : la plaine utilise **exactement** la seed de base → les sauvegardes existantes restent compatibles ; les autres zones en dérivent (`base ^ 0xc4e9`).
  - **Praticabilité forcée** autour du portail de chaque zone (case du portail + ses 4 voisins + case d'arrivée) → le trou est toujours atteignable, même si la génération procédurale posait un rocher.
- **`src/main.ts`** :
  - `walkableParZone` : une Map d'instantanés de `walkable`, pris **après** `placeNpcs` (qui force la praticabilité sous les PNJ). Un seul tableau `map.walkable` est **échangé en place** (`.set(snapshot)`) au changement de zone — la référence vue par les systèmes reste valide.
  - `etatZone: ZoneCourante` : holder **mutable** passé à `interaction` et `minimap`, qui lisent `.id` au moment de l'action (jamais une copie).
  - Scène : un conteneur Pixi par zone (`scenePlaine`, `sceneCaverne`), sols construits avec les teintes propres à chaque zone via `buildGround(map, couleurSolA, couleurSolB)`, portails dessinés par `createPortalView()` (ellipse sombre + anneau violet, `zIndex: -1`). Le conteneur de la zone courante est visible, l'autre masqué.
  - `changerZone(id)` : échange la couche walkable + l'occupancy, met à jour `etatZone`, bascule la visibilité, **détache le joueur de son conteneur et le rattache** à celui de la destination (Pixi fait le détachement automatiquement), replacesur la case d'arrivée, reset du chemin/progression, toast « → Nom », persistance.
- **`src/render/iso.ts`** : `buildGround` paramétré par couleurs ; `createPortalView()` ajouté.
- **`src/game/save.ts`** : champ optionnel `mapId` ajouté à `SaveData` (validation + hydratation). Pas de bump de version : champ optionnel → une sauvegarde sans `mapId` reste en plaine.
- **`src/systems/interaction.ts`** : gating des PNJ sur `zone.id === "plaine"`, gating des créatures sur `zone.combat` (holder mutable lu au moment du clic).
- **`src/main.ts`** : les créatures sont spawnées sur la **caverne** (`mapCaverne` + `occupancyCaverne`, prédicat « case libre » dédié excluant le portail et la case d'arrivée) ; leurs vues Pixi sont ajoutées au conteneur `sceneCaverne`.
- **`src/systems/minimap.ts`** : rebuild du calque statique au changement de zone ; PNJ dessinés en plaine, créatures dans les zones de combat.
- **Boucle principale** : système `portails` — si le joueur se tient sur `etatZone.portail` (hors combat) → `changerZone(etatZone.destination)`.

## Où est le code ?

| Élément | Fichier |
|---|---|
| Registre des zones, seeds, construction des maps | `src/game/maps.ts` |
| Couleurs (caverne, portail) | `src/game/config.ts` |
| Champ `mapId` de la sauvegarde | `src/game/save.ts` |
| Sols paramétrés + vue portail | `src/render/iso.ts` |
| Échange de zone, conteneurs, boucle | `src/main.ts` |
| Gating PNJ (plaine) / créatures (zones de combat) | `src/systems/interaction.ts` |
| Mini map par zone | `src/systems/minimap.ts` |

## Étends futurs (proposés, non implémentés)

- Coordonnées **globales ↔ locales** (une position mondiale unique à travers les zones) — pas en place : chaque zone a ses coordonnées propres (0–17).
- Transitions visuelles (fondu, animation de descente dans le trou).
- Plus d'étages de caverne, ports à triple sens, zones verrouillées par quête/niveau.
- Mini map par zone : déjà fonctionnel (le sol affiché suit la zone courante) ; les points PNJ/créatures suivent la nature de la zone (plaine / combat).
- Ambiance sonore par zone (cf. roadmap audio).