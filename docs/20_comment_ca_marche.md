# Comment ça marche techniquement ? (débutant / junior)

Ce document explique le fonctionnement du jeu **sans hypothèse de connaissance préalable**, couche par couche, de l'appui sur une touche jusqu'au pixel à l'écran.

## 1. La grande image : une boucle de jeu

Un jeu est avant tout une **boucle** qui tourne ~60 fois par seconde. À chaque tour (une "frame") :

```
1. LIRE les entrées        (touches enfoncées ?)
2. METTRE À JOUR la logique (le joueur bouge-t-il ? un combat avance-t-il ?)
3. DESSINER l'état courant  (Pixi affiche la scène)
```

Dans `src/main.ts`, c'est le `ticker` de PixiJS qui déclenche cette boucle, avec un `dt` (delta time = secondes écrites depuis la frame précédente). `dt` est borné à 0,1 s pour éviter les sauts absurdes si l'onglet est mis en arrière-plan.

**Idée clé** : le jeu est découpé en **systèmes** — de petites fonctions indépendantes qui font chacune une chose. Ajouter une fonctionnalité = ajouter un système, pas modifier dix fichiers.

## 2. L'ECS : Entités, Composants, Systèmes (miniplex)

C'est le cœur de l'organisation du code.

- **Entité** : rien de plus qu'un dictionnaire `{ id }`. Un joueur, un NPC, un rocher animé sont tous des entités.
- **Composant** : une donnée posée sur une entité (`grid`, `moveTarget`, `moveProgress`… voir `src/game/types.ts`). Pas de méthode, pas de classe : juste des données.
- **Système** : une fonction `(world, dt) => void` qui parcourt les entités possédant certains composants et réagit.

```ts
// Exemple réel : le système de mouvement parcourt les entités avec une cible de mouvement
world.query.moveTarget = () => { /* ... */ };
```

**Pourquoi ?** Parce que la logique ne connaît pas le rendu : `movement.ts` manipule des nombres de grille, `render.ts` transforme ça en pixels. On pourrait changer de moteur de rendu sans toucher à la logique.

## 3. Le monde : carte, grille, praticabilité

- `src/game/map.ts` : la carte est un `Uint8Array` de 18×18 octets. Un octet = une tuile (vide ou rocher). C'est tout — pas de sprites, pas d'objets lourds.
- `isWalkable(x, z)` : la collision tient en une fonction qui regarde si la case est praticable. Pas de moteur physique : sur une grille, c'est trivial et déterministe.
- `src/game/rng.ts` : `mulberry32` est un générateur pseudo-aléatoire **seedé**. Même seed → même carte, toujours. Indispensable pour les tests et les sauvegardes futures.

## 4. L'isométrique : dugrid aux pixels

`src/render/iso.ts` contient la projection, en une fonction :

```ts
screenX = (x - z) * (TILE_WIDTH / 2)
screenY = (x + z) * (TILE_HEIGHT / 2)
```

- `(x, z)` = coordonnées de grille ; `(screenX, screenY)` = pixels écran.
- Tuile 64×32 pixels : ratio 2:1, le standard "Dofus/Angband" qui donne cette perspective diagonale.
- Le **tri en profondeur** est automatique : un sprite placé plus bas à l'écran (`y` grand) est devant. On règle simplement le `zIndex` de chaque sprite.

## 5. Le mouvement : logique discrète, rendu fluide

Le subterfuge le plus important du projet :

- **Logiquement**, le joueur est sur UNE case (composant `grid`). Il ne peut pas être "entre deux cases" — c'est ce qui rend collisions, pathfinding et combat simples.
- **Visuellement**, on interpole : quand le joueur quitte une case, on stocke `moveTarget` + `moveProgress` (0 → 1 sur `MOVE_DURATION` secondes). Le système `render.ts` calcule la position écran interpolée avec un smoothstep.

Résultat : des clics/pas nets côté règles, mais une animation douce à l'écran. C'est exactement ce que fait Dofus.

## 6. L'input clavier

`src/input/keyboard.ts` maintient un `Set` des touches enfoncées, avec gestion du `blur` (quand la fenêtre perd le focus, on relâche tout — sinon le joueur continue de "marcher" dans le vide). Le mapping dans `movement.ts` traduit ZQSD **et** WASD **et** flèches vers les 4 axes iso :

| Touche | Axe grille | Direction écran |
|---|---|---|
| W / Z / ↑ | x −1 | ↖ |
| S / ↓ | x +1 | ↘ |
| A / Q / ← | z +1 | ↙ |
| D / → | z −1 | ↗ |

## 7. Le HUD : du DOM par-dessus le canvas

Le canvas Pixi affiche le monde ; le texte (position, dialogues futurs) est en HTML classique superposé (voir `index.html`). Le système `hud.ts` ne touche le DOM que quand la position **change** — mettre à jour le DOM à chaque frame serait=gaspillage.

## 8. Vite & TypeScript : l'outillage

- **TypeScript strict** (`strict`, `noUnusedLocals`, `verbatimModuleSyntax`) : erreurs attrapées à la compilation, pas à l'exécution. `npm run typecheck` avant chaque commit, c'est le réflexe.
- **Vite** : serveur de dev avec rechargement à chaud, bundler de prod. `vite.config.ts` utilise `base: "./"` pour que le build fonctionne où qu'il soit hébergé.
- **Build** : `npm run build` fait `tsc --noEmit` (vérif des types) **puis** bundling. Si le build passe, le code compile.

## 9. Où regarder pour ajouter X ?

| Je veux… | Ouvrir |
|---|---|
| Ajouter une donnée (ex. `hp` au joueur) | `src/game/types.ts` + `src/game/world.ts` |
| Ajouter un comportement (ex. régénération) | Nouveau fichier dans `src/systems/` + branchement dans `main.ts` |
| Changer la taille/rendement de la carte | `src/game/config.ts` et `src/game/map.ts` |
| Changer les couleurs, la taille des tuiles | `src/game/config.ts`, puis `src/render/iso.ts` |
| Ajouter un NPC | `src/game/world.ts` (création d'entité) + un système qui le parcourt |