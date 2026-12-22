# 05 — Boucle de jeu & bootstrap

## `src/main.ts` : le point d'entrée

Déroulé du bootstrap :

1. Récupération des éléments DOM (`#app`, `#fiche-perso`, …) — plantage explicite si absent (`mustPresent`).
2. Création du `TileMap` (seedé) et du `GameWorld` (miniplex) + du joueur au centre.
3. `await app.init({ background: BG_COLOR, resizeTo: window })` — **obligatoirement await** en Pixi 8.
4. `app.stage.addChild(...)` : sol statique, vue du joueur.
5. Construction de la liste des systèmes **dans l'ordre d'exécution** : `[movement, render, hud]`.
6. `app.ticker.add(...)` : à chaque frame, `dt` borné à 0,1 s, puis exécution des systèmes en séquence, puis `endFrame()` (vidage de l'état clavier "wasPressed").

## Pourquoi borner `dt` ?

`ticker.deltaMS` peut valoir plusieurs secondes si l'onglet a été inactif (le navigateur throttle les requestAnimationFrame). Sans bornage, le joueur « teleporterait » à travers la carte. `Math.min(dt, 0.1)` = au pire 100 ms de jeu par frame.

## L'ordre des systèmes est un contrat

```ts
const systems: System[] = [
  setupMovementSystem(map, player),
  setupRenderSystem(player, view),
  setupHud(player, hudEl),
];
```

- `movement` écrit dans `grid`/`moveProgress` ;
- `render` lit ces composants et pose des pixels ;
- `hud` lit `grid` et met à jour le DOM.

Inverser l'ordre = un frame de latence ; garder cet ordre est la règle.

## Ajout d'un système

1. Créer `src/systems/mon_systeme.ts` exportant `(world, dt) => void`.
2. L'ajouter au tableau `systems` dans `main.ts`, **après** movement si il dépend de la position.
3. Documenter dans [02_architecture.md](./02_architecture.md) + changelog.