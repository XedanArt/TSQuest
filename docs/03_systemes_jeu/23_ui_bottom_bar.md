# 23 — UI : la barre inférieure (bottom bar)

> Ajoutée en P2 (session du 21.12.2026), mise aux normes fixes le 22.12.2026, enrichie d'une section combat le 22.12.2026. Le panneau `#combat` a été **intégré DANS la barre** le 23.12.2026. Inspirée de **Dofus** et **Baldur's Gate 3**.

## Ce que c'est

Une barre épaisse fixée en bas de l'écran (`#bottom-bar`), visible **en permanence** (y compris en combat : sa section combat prend alors le relais des actions). De gauche à droite :

1. **Orbe de PV** — un cercle avec le portrait du joueur, rempli « à la liquide » par un dégradé rouge dont la hauteur reflète `pv / pvMax`, et le texte `pv/pvMax` en bas.
2. **Grille rapide 2×2** — **4 emplacements vides définitifs** (pointillés, numérotés), réservés aux **potions / consommables**. Les items équipés n'y sont **plus** affichés.
3. **Barre de sorts centrale** — grille **fixe de 3 rangées × 10 colonnes (30 cases)** ; les sorts remplissent la grille de gauche à droite, le reste est complété par des **cases vides visibles** (principe : « plutôt des cases vides que rien »). Chaque carré de sort a une **barre gauche colorée selon l'élément** (palette identique au panneau de combat). Survol = tooltip (nom, coût PA, portée, effet).
4. **Bloc central ⚔️ `#combat`** (23.12.2026 : une section **dans** la barre, entre la barre de sorts et les boutons système ; ordre garanti par des règles CSS `order`) — restructuré en deux lignes : `ligneInit` (deux **emplacements d'initiative** `.combat-slot` encadrant un ornement ⚔️ ; placeholders cliquables en phase préparée, cards de combattants une fois le combat lancé) puis `ligne2` (phase | distance | « Continuer »). Cartes **image-seules** (emoji portrait, style Dofus/BG3 ; le nom se lit en infobulle), barres de PV fines (5px), pips de PA. Thème sombre liseré doré.
5. **Section combat** (masquée hors combat via `.bb-combat.cache`) — boutons `✅ Prêt` (grisé tant qu'aucune place d'initiative n'est choisie) / `🗡️ Frappe` / `⏭️ Fin du tour` **empilés verticalement** à gauche + **mini-log** scrollable (40 lignes) à droite. Les cases de sorts de la barre deviennent cliquables pendant le combat (flow « cible » : sélection du sort → clic sur la carte ennemie). Voir [21_combat.md](21_combat.md).
6. **Boutons système 4×2** — 🧙 Personnage, 🎒 Inventaire, 📜 Journal, 📖 Sorts, ⚙️ Options (**tous câblés** depuis le 22.12.2026) + **3 emplacements réservés** (pointillés, non cliquables) pour anticiper de futurs panneaux.
7. **Mini map** (22.12.2026) — vue de dessus de la carte tout à droite, plus haute que la barre (déborde vers le haut). Voir [26_minimap.md](26_minimap.md).

## Dimensions figées (CSS variables)

`--bb-case` (taille d'une case, 34px) et `--bb-gap` (4px) sont définies sur `#bottom-bar`. **Toutes** les cases (rapides, sorts, système) mesurent exactement `--bb-case`, et la hauteur de la barre en est dérivée : `calc(case×3 + gap×2 + 16px)` ≈ 126px. Aucun élément ne peut changer de taille : la grille est fixée par le CSS, pas par le contenu.

## Où est le code ?

| Élément | Fichier |
|---|---|
| Construction du DOM + logique de mise à jour | `src/systems/bottom_bar.ts` |
| CSS de la barre | `<head>` de `index.html` (convention du projet : tout le CSS y vit) |
| Conteneur `<div id="bottom-bar">` | `<body>` de `index.html` (le HTML ne fournit que le conteneur) |
| Câblage (ajout au tableau `systems`) | `src/main.ts` |
| Section combat (Prêt/Frappe/Fin + log) | contrat `CombatUi` de `src/systems/combat_ui.ts`, affiché/masqué par `bottom_bar.ts` selon `signature()` |

## Pattern suivi

- Même pattern que `src/systems/hud.ts` : un `System` reçu `(player: PlayerEntity, el: HTMLElement)`, mis à jour chaque frame, avec **dédup par signature** (`origineId:voieId:pv/pvMax`) pour ne reconstruire le DOM que lorsque quelque chose change.
- Gère l'absence d'`avatar` (avant le choix d'Origine/Voie) : état « — », portrait 👤, sorts vides.

## Placeholders assumés (à remplacer plus tard)

- **Portrait** : emoji par Origine (`PORTRAIT_PAR_ORIGINE` dans `bottom_bar.ts`). Aucun asset image n'existe encore dans le projet.
- **Icônes système** : emojis 🎒 📜 📖 ⚙️.
- **Slots rapides** : vides, numérotés 1-4.
- **Sorts affichés** : `sortsDeJoueur(origineId, voieId)` ne retourne actuellement qu'**1 sort signature** par joueur — la majorité des cases de la grille resteront vides, c'est attendu et sain (elles se rempliront au fil des voies/sorts).

## Décisions v1 (volontairement minimal)

- **HUD supprimé** (22.12.2026) : l'ancien panneau `#hud` (haut gauche) a été remplacé par l'onglet système **🧙 Personnage** (`src/systems/fiche_personnage.ts`) — voir [28_fiche_personnage.md](28_fiche_personnage.md).
- **La barre reste visible en combat** (22.12.2026) : la section `.bb-combat` (Prêt / Frappe / Fin du tour + mini-log) prend le relais des actions. **Depuis le 23.12.2026**, le panneau `#combat` est lui aussi **dans** la barre (pas de superposition) : cartes image-seules avec emoji portrait, barres de PV fines (5px), le nom des combattants n'est plus affiché (infobulle au survol).
- `#dialogue` positionné à `bottom: 152px` pour ne pas être masqué par la barre.

## Palette des éléments (barre gauche des sorts)

Identique à `#combat .combat-btn[data-element]` : feu `#ff7a5c`, air `#9ad0ff`, eau `#5cc7ff`, terre `#c9a06c`, neutre `#b9bdd8`. Le carré de sort porte `data-element`, donc un nouvel élément n'a qu'une ligne CSS à ajouter.

## Châssis de panneau unifié (22.12.2026)

Les cinq panneaux modaux ouverts depuis les boutons système — **Personnage** (`#fiche-perso`), **Inventaire** (`#fiche`), **Journal** (`#journal`), **Sorts** (`#spellbook`) et **Options** (`#options`) — partagent un même châssis CSS : variables `--panneau-largeur` / `--panneau-hauteur` (taille **fixe**, identique quel que soit le contenu), classes `.panneau-icone` (icône du bouton dans l'en-tête, avant le titre), `.panneau-case` / `.panneau-case-vide`, `.grille-cases`. Le panneau **Sorts** (`src/systems/spellbook.ts`) affiche une grille fixe de **30 cases (3×10)** : sorts connus à gauche, cases vides pointillées ensuite (mêmes données/tooltips que la barre de sorts, réutilisés depuis `bottom_bar.ts`). Panneau **Options** (`src/systems/options.ts`) : placeholder « bientôt ».

Chaque panneau se ferme par **Échap**, le bouton ✕ de son en-tête ou un clic hors du panneau (voile).

**Convention des titres (22.12.2026)** : les titres de panneaux sont **secs** — « Personnage », « Inventaire », « Sorts », « Journal », « Options », sans sous-titre descriptif (même pour les tooltips des boutons système).

**Sorts — deux colonnes (22.12.2026)** : le panneau Sorts suit le même pattern que le Journal. Colonne gauche : grille fixe de 30 cases en **4 par ligne** (classes dédiées `.sorts-colonne-gauche`), cases remplies cliquables pour sélectionner un sort. Colonne droite (`.sorts-detail`) : descriptif du sort sélectionné (nom, élément, coût PA, portée, zone, puissance, effet), ou message d'invite tant qu'aucune sélection n'existe. La sélection est re-validée à chaque rendu et remise à zéro à la fermeture. Les cases affichent l'icône seule (le nom se lit dans le détail), la tooltip partageant `infoBulleSort`.

**Inventaire — icônes seules + vue détail** : les cases des trois colonnes (Équipements / Consommables / Ressources) et les slots d'équipement n'affichent **que l'icône** (+ badge `×N` pour les quantités). Le nom et la description d'un objet se lisent dans la **vue dédiée `.sac-detail`** : bandeau permanent en bas du volet droit (rectangle vide par défaut), rempli au survol d'une case remplie (grande icône, nom, description). Les cases des colonnes utilisent `--sac-case` (44px), plus petit que `--panneau-case` (56px, partagé avec Sorts/bottom bar) ; les slots silhouette mesurent 48px.

## Étends futurs

- Slots rapides fonctionnels (potions / consommables).
- Raccourcis clavier pour lancer les sorts en combat.
- Section combat étendue (historique détaillé des tours, infos combat).
- Vrais réglages dans Options (audio, affichage, contrôles).
- Plus de sorts par joueur (au fil des voies) : les cases vides du grimoire se rempliront d'elles-mêmes.
- Remplacement des emojis par de vrais assets (portrait par Origine, icônes de sorts).
- ~~Réflexion sur la redondance HUD ↔ barre~~ : résolu — le HUD a été supprimé au profit de l'onglet 🧙 Personnage (22.12.2026).