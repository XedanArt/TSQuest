# 08 — Carte, grille & collisions

## La TileMap

`src/game/map.ts` : la carte est un `Uint8Array` de `GRID_WIDTH × GRID_HEIGHT` octets (18×18 = 324 octets). Un octet par tuile :

- valeur 0 : praticable (herbe) ;
- valeur ≠ 0 : bloquant (rocher).

Pas d'objets, pas de sprites par tuile : la donnée minimale qui suffit. Le rendu associe une couleur à chaque valeur via la palette de `config.ts`.

## Génération procédurale (seedée)

`createTileMap(seed)` utilise `mulberry32` (`src/game/rng.ts`) :

1. Chaque case a une probabilité `ROCK_DENSITY` (0.07) d'être un rocher.
2. La zone centrale (où spawn le joueur) est **garantie vide** — sinon le joueur pourrait naître sur un rocher.
3. Les bords ne sont pas murs : la bordure est praticable mais les limites du monde sont vérifiées par `isWalkable` (hors grille = non praticable).

**Même seed ⇒ même carte, toujours.** C'est la propriété qui rendra les sauvegardes triviales (stocker le seed suffit) et les tests reproductibles. Voir [15_save_and_determinism.md](15_save_and_determinism.md).

## Collisions

`isWalkable(map, x, z)` : une fonction. hors grille → false ; roche → false ; sinon true. Pas de moteur physique, pas de hitbox : sur une grille, la collision est **discrète et déterministe** (indépendante du framerate).

## Évolution prévue

- P1 : pathfinding A* sur cette même grille (voisinage 4 directions), clic-déplacer.
- P2 : multi-maps — la TileMap devient un registre de maps + une table de transitions.
- P3 : biomes = valeurs ≠ 0 avec couleurs/textures différentes (la structure `Uint8Array` le permet déjà).