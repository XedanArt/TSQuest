# 02 — Architecture

## Les 4 couches

```
┌────────────────────────────────────────────┐
│  UI (DOM)         index.html : HUD, UI   │  ← texte/net, accessible
├────────────────────────────────────────────┤
│  SYSTÈMES          src/systems/           │  ← logique pure (world, dt)
├────────────────────────────────────────────┤
│  MONDE (données)   src/game/              │  ← ECS, grille, RNG seedé
├────────────────────────────────────────────┤
│  RENDU             src/render/, Pixi      │  ← projection iso, sprites
└────────────────────────────────────────────┘
```

Règle de dépendance : les couches du bas ne connaissent pas celles du haut. `movement.ts` (logique) ignore totalement Pixi ; `render.ts` traduit le monde en pixels. On pourrait changer de renderer sans toucher à la logique.

## La boucle de jeu

Chaque frame (~60/s), dans cet ordre (voir [05_game_loop.md](./05_game_loop.md)) :

1. **input** — l'état des touches est lu par les systèmes (pas de système "input" : `isDown` est appelé directement par `movement`).
2. **movement** — décrémente les animations de pas, lance un nouveau pas si une touche est maintenue et que la cible est praticable.
3. **render** — interpole la position logique (grille) vers l'écran, met à jour zIndex.
4. **hud** — met à jour le DOM uniquement si la position a changé.

## ECS (Entity-Component-System)

- **Entité** : un simple objet `{ grid?, moveTarget?, moveProgress?, ... }`. Joueur, futur NPC, futur monstre : même mécanique.
- **Composants** : des données pures, typés dans `src/game/types.ts`.
- **Systèmes** : des fonctions `(world: GameWorld, dt: number) => void`, branchées dans l'ordre dans `main.ts`.

Détails dans [06_world_state.md](./06_world_state.md).

## Isométrique

La conversion grille → écran tient en une fonction (`src/render/iso.ts`) :

```
screenX = (x - z) × TILE_WIDTH/2
screenY = (x + z) × TILE_HEIGHT/2
```

Ratio 2:1 (64×32 px), standard Dofus/Angband. Détail dans [04_renderer.md](./04_renderer.md).