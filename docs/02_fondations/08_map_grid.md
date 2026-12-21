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

**Même seed ⇒ même carte, toujours.** C'est la propriété qui rend les sauvegardes triviales (stocker le seed suffit) et les tests reproductibles. Voir [15_save_and_determinism.md](./15_save_and_determinism.md).

## Collisions — trois niveaux

1. **Praticabilité** : `isWalkable(map, x, z)` — une fonction. Hors grille → false ; roche → false ; sinon true. Pas de moteur physique, pas de hitbox : sur une grille, la collision est **discrète et déterministe** (indépendante du framerate).
2. **Occupation** : `src/game/occupancy.ts` — un `Set<number>` d'indices `z * width + x`. Les PNJ y enregistrent leur case (via `placeNpcs`, qui force aussi leur case praticable). Le prédicat unique `isFree` de `main.ts` combine les deux : `isWalkable && !isOccupied`.
3. **Limites du monde** : `isFree` vérifie aussi les bornes (`0 ≤ x < width`) — aucun chemin A* ne peut traverser hors de la carte.

**Une seule définition de « libre »** : le mouvement, le clic et le pathfinding partagent le même prédicat `isFree`. Changer une règle (futurs obstacles, sorts…) ne touche qu'un seul endroit.

## Pathfinding A* (`src/game/pathfinding.ts`)

`findPath(map, isFree, from, to)` :

- **4-voisinage** uniquement (pas de diagonale, comme Dofus) ;
- **heuristique de Manhattan** : sur une grille à coût uniforme (1 par pas), Manhattan ne surestime jamais → A* reste **optimal** et explore moins de cases que Dijkstra pur ;
- structures typées (`Float64Array`, `Int32Array`, `Uint8Array`) : pas d'objets, pas de GC pendant la boucle ;
- retourne `GridPos[]` **sans** la case de départ, **avec** la case d'arrivée, ou `null` si inaccessible ;
- A* ne connaît que le prédicat `isFree` : il ignore rochers, PNJ, bornes — encapsulés par l'appelant.

Coût réel sur 18×18 : quelques dizaines de microsecondes — largement assez rapide pour être appelé à chaque clic (voire à chaque frame si besoin).

## Évolution prévue

- P2 : multi-maps — la TileMap devient un registre de maps + une table de transitions.
- P3 : biomes = valeurs ≠ 0 avec couleurs/textures différentes (la structure `Uint8Array` le permet déjà).
- Futurs : obstacles dynamiques → l'`occupancy` se généralise (entités mobiles, sorts) sans toucher au pathfinding.