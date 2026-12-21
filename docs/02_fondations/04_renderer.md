# 04 — Rendu (PixiJS & isométrique)

## PixiJS 8 : ce qu'on utilise (et ce qu'on ignore)

On n'utilise de Pixi que :

- `Application` + `app.init()` (asynchrone !) pour le canvas WebGL ;
- `Container` pour la hiérarchie de la scène ;
- `Graphics` (API v8 chaînable : `graphics.rect(x, y, w, h).fill(color)`) pour le sol et les rochers ;
- le `Ticker` pour la boucle (voir [05_game_loop.md](./05_game_loop.md)).

Pas de Assets/textures pour l'instant : tout est dessiné en vectoriel (Graphics). Les spritesheets animés arriveront en P3.

## Projection isométrique 2:1

`src/render/iso.ts` :

```ts
gridToScreen(x, z) → { x: (x - z) * TILE_WIDTH/2, y: (x + z) * TILE_HEIGHT/2 }
```

- `(x, z)` : coordonnées de grille (logique).
- Résultat : coordonnées **écran** du centre de la tuile.
- TILE_WIDTH=64, TILE_HEIGHT=32 → ratio 2:1, la perspective "Dofus".

Changer de perspective (ex. 4:3 "Angband") = changer TILE_HEIGHT dans `config.ts`, la projection suit.

## Tri en profondeur

Deux règles simples suffisent :

1. Le sol (damier + rochers) est un `Container` statique construit **une fois** au démarrage (`buildGround`).
2. Chaque entité mobile a un `zIndex` recalculé à chaque frame : plus `y` écran est grand, plus l'entité est devant. Pixi trie automatiquement par zIndex.

Le sprite joueur est **ancré aux pieds** (l'ancre Graphics est placée pour que la position = le centre de la tuile occupée), ce qui simplifie l'interpolation.

## Interpolation du mouvement

Logique et visuelle sont découplées :

- Logiquement, le joueur est **sur** une tuile (composant `grid`) ;
- Quand il entame un pas, `moveTarget` + `moveProgress` (0→1 en `MOVE_DURATION` s) sont ajoutés ;
- `render.ts` calcule `smoothstep(progress)` et interpolate la position écran.

C'est le même principe que Dofus : règles discrètes, animation continue.

## Camera

Aucune camera pour l'instant : la scène est centrée une fois dans `main.ts` (offset = centre écran − centre carte). La camera qui suit le joueur est prévue en P3 (roadmap).