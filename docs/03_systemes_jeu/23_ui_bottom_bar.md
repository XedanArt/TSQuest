# 23 — UI hors combat : la barre inférieure (bottom bar)

> Ajoutée en P2 (session du 21.12.2026), mise aux normes fixes le 22.12.2026. Inspirée de **Dofus** et **Baldur's Gate 3**.

## Ce que c'est

Une barre épaisse fixée en bas de l'écran (`#bottom-bar`), visible en permanence hors combat. De gauche à droite :

1. **Orbe de PV** — un cercle avec le portrait du joueur, rempli « à la liquide » par un dégradé rouge dont la hauteur reflète `pv / pvMax`, et le texte `pv/pvMax` en bas.
2. **Grille rapide 2×2** — **4 emplacements vides définitifs** (pointillés, numérotés), réservés aux **potions / consommables**. Les items équipés n'y sont **plus** affichés.
3. **Barre de sorts centrale** — grille **fixe de 3 rangées × 10 colonnes (30 cases)** ; les sorts remplissent la grille de gauche à droite, le reste est complété par des **cases vides visibles** (principe : « plutôt des cases vides que rien »). Chaque carré de sort a une **barre gauche colorée selon l'élément** (palette identique au panneau de combat). Survol = tooltip (nom, coût PA, portée, effet).
4. **Boutons système 4×2** — 🎒 sac, 📜 journal, 📖, ⚙️ (câblés) + **4 emplacements réservés** (pointillés, non cliquables) pour anticiper de futurs panneaux.
5. **Mini map** (22.12.2026) — vue de dessus de la carte tout à droite, plus haute que la barre (déborde vers le haut). Voir [26_minimap.md](26_minimap.md).

## Dimensions figées (CSS variables)

`--bb-case` (taille d'une case, 34px) et `--bb-gap` (4px) sont définies sur `#bottom-bar`. **Toutes** les cases (rapides, sorts, système) mesurent exactement `--bb-case`, et la hauteur de la barre en est dérivée : `calc(case×3 + gap×2 + 16px)` ≈ 126px. Aucun élément ne peut changer de taille : la grille est fixée par le CSS, pas par le contenu.

## Où est le code ?

| Élément | Fichier |
|---|---|
| Construction du DOM + logique de mise à jour | `src/systems/bottom_bar.ts` |
| CSS de la barre | `<head>` de `index.html` (convention du projet : tout le CSS y vit) |
| Conteneur `<div id="bottom-bar">` | `<body>` de `index.html` (le HTML ne fournit que le conteneur) |
| Câblage (ajout au tableau `systems`) | `src/main.ts` |
| Masquage pendant un combat | `src/systems/combat_ui.ts` (classe `.cache`, même mécanisme que `#hint`) |

## Pattern suivi

- Même pattern que `src/systems/hud.ts` : un `System` reçu `(player: PlayerEntity, el: HTMLElement)`, mis à jour chaque frame, avec **dédup par signature** (`origineId:voieId:pv/pvMax`) pour ne reconstruire le DOM que lorsque quelque chose change.
- Gère l'absence d'`avatar` (avant le choix d'Origine/Voie) : état « — », portrait 👤, sorts vides.

## Placeholders assumés (à remplacer plus tard)

- **Portrait** : emoji par Origine (`PORTRAIT_PAR_ORIGINE` dans `bottom_bar.ts`). Aucun asset image n'existe encore dans le projet.
- **Icônes système** : emojis 🎒 📜 📖 ⚙️.
- **Slots rapides** : vides, numérotés 1-4.
- **Sorts affichés** : `sortsDeJoueur(origineId, voieId)` ne retourne actuellement qu'**1 sort signature** par joueur — la majorité des cases de la grille resteront vides, c'est attendu et sain (elles se rempliront au fil des voies/sorts).

## Décisions v1 (volontairement minimal)

- **Pas de lancement de sort depuis la barre** : le combat a son propre panneau (`combat_ui.ts`). La barre est un miroir informatif + tooltips.
- **HUD existant conservé** : la fiche personnage (`#hud`, haut gauche) reste intacte — la liste des sorts y apparaît donc en double pour l'instant (redondance acceptée, à reconsidérer si ça gêne).
- **Barre masquée en combat** (`.cache`), comme le hint : le panneau `#combat` affiche déjà PV/PA, éviter le chevauchement.
- Positions ajustées pour ne pas être masquées : `#hint` remonté à `bottom: 108px`, `#dialogue` à `bottom: 152px`.

## Palette des éléments (barre gauche des sorts)

Identique à `#combat .combat-btn[data-element]` : feu `#ff7a5c`, air `#9ad0ff`, eau `#5cc7ff`, terre `#c9a06c`, neutre `#b9bdd8`. Le carré de sort porte `data-element`, donc un nouvel élément n'a qu'une ligne CSS à ajouter.

## Étends futurs

- Slots rapides fonctionnels (armes équipées, objets utilisables hors combat).
- Boutons système ouvrant réellement les panneaux (inventaire, sorts, fiche).
- Remplacement des emojis par de vrais assets (portrait par Origine, icônes de sorts).
- Réflexion sur la redondance HUD ↔ barre (déplacer la liste des sorts depuis le HUD).