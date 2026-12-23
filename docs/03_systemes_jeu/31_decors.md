# 31 — Décor des zones (maisons/arbres en plaine, caverne sinistre)

Le décor des maps est généré **procéduralement et de façon déterministe** :
aucun asset graphique n'est requis (formes vectorielles Pixi `Graphics`),
le placement est semi (seedé) et la praticabilité de la carte est garantie.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/game/decor.ts` | Logique pure : types, placement, garantie de connectivité (BFS). |
| `src/render/decor.ts` | Vues Pixi : une `Graphics` par type, positionnée via `gridToScreen`, triée par `zIndex = y` écran (même convention que les entités). |
| `src/game/config.ts` | Palettes de couleurs du décor (plaine + caverne). |
| `src/render/iso.ts` | `buildGround` accepte un 4ᵉ paramètre `occulte?: Uint8Array` pour masquer le rocher générique sous une case décorée bloquante. |
| `src/main.ts` | Câblage : `genererDecors` est appelé **avant** l'instantané `walkableParZone` ; les vues sont ajoutées aux scènes de zone. |

## Modèle de données

- `DecorType` : `maison | arbre | buisson | etang | fleur` (plaine) et
  `stalagmite | cristal | lave | os | champignon | flaque` (caverne).
- `DecorDef { x, z, type }` : description purement logique, sérialisable.
- `BLOQUANTS` : les types qui rendent la case infranchissable
  (`maison`, `arbre`, `etang`, `stalagmite`, `cristal`, `lave`, `flaque`).
  Les types non-bloquants (`buisson`, `fleur`, `os`, `champignon`) sont
  purement visuels : ils n'écrivent rien dans `map.walkable`.

## API

```ts
genererDecors(baseSeed: number, def: ZoneDef, map: TileMap, eviter?: {x,z}[]): DecorDef[]
```

- **Seed** : `mulberry32(baseSeed ^ FNV1a(def.id) ^ 0x9e37)` → chaque zone a
  son propre décor, stable entre les rechargements, différent par zone.
- **Mutations** : écrit `map.walkable` en place pour les types bloquants.
  Ne crée jamais d'ouverture : uniquement des blocages.
- **Zones protégées** : 3×3 autour du centre, case d'arrivée, case de portail
  et cases de `eviter` (les cases des PNJ sont passées en `eviter` pour la
  plaine depuis `main.ts`).
- **Contenu de la plaine** : hameau (3 maisons, quadrant bas-gauche),
  7 arbres, 4 buissons, 1 étang, 6 fleurs.
- **Contenu de la caverne** : 9 stalagmites, 4 cristaux, une « rivière de
  lave » (marche aléatoire de 3-5 cases), 4 os, 5 champignons, 2 flaques.
- **Garantie de connectivité** : après placement, un BFS vérifie que
  portail / arrivée / centre restent atteignables ; les décorations
  bloquantes sont retirées jusqu'à rétablir la connexité.

```ts
masqueDecorsBloquants(map, decors): Uint8Array
```

Mask (1 = case décorée bloquante) passé à `buildGround` : le rocher générique
des cases infranchissables n'est plus dessiné là où une décoration le recouvre.

## Rendu

`ajouterDecors(scene: Container, decors)` ajoute chaque vue directement à la
scène de zone, avec `zIndex = y` écran — le tri en profondeur suit donc
automatiquement la même règle que les entités (joueur, PNJ, ennemis).

## Effets de bord assumés

- La minimap affiche les cases praticables : les décorations bloquantes
  apparaissent comme cases sombres (bonus).
- Les spawn d'ennemis de la caverne lisent `walkable` : ils n'apparaissent
  jamais sur une case décorée bloquante.

## Pour aller plus loin

- Ajouter un type : étendre `DecorType`, la table de vue de
  `src/render/decor.ts`, éventuellement `BLOQUANTS`, puis l'invoquer dans
  `genererDecors`.
- Le placement aléatoire dispersé (`disperser`) peut être remplacé par des
  placements manuels authorés (éditeur de décor) sans toucher au rendu.