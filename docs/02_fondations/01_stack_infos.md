# 01 — Stack & infos techniques

## Versions

| Outil | Version | Rôle |
|---|---|---|
| Node.js | ≥ 20 (celui installé sur la machine) | Runtime JS |
| TypeScript | ^5.6 | Langage, typage strict |
| Vite | ^6 | Dev server + bundler |
| PixiJS | ^8.6 | Rendu 2D (WebGL/WebGPU, fallback canvas) |
| miniplex | ^2 | ECS minimal (~1 Ko) |

Total : **2 dépendances runtime**, 2 de dev. Volontairement minimal — voir [14_decisions.md](../04_pilotage/14_decisions.md).

## TypeScript : configuration

`tsconfig.json` est strict à outrance :

- `strict: true` — null/undefined traqués partout.
- `verbatimModuleSyntax` — les imports de types **doivent** utiliser `import type` (sinon erreur de compilation).
- `noUnusedLocals` / `noUnusedParameters` — pas de code mort.
- `noEmit` — TS ne compile pas, il vérifie ; c'est Vite (esbuild) qui transpile.

Règle d'or : `npm run typecheck` doit être vert avant chaque commit. Le script `build` l'exécute automatiquement avant le bundling.

## Vite

- `vite.config.ts` : `base: "./"` → le build `dist/` fonctionne partout (serveur statique, ouverture locale).
- Dev server avec HMR (hot reload) : modifier un fichier `.ts` recharge le jeu instantanément.

## PixiJS 8 — points d'attention

- L'initialisation est **asynchrone** : `await app.init({ ... })` avant d'ajouter quoi que ce soit à `app.stage`.
- Le rendu WebGL est piloté par un `Ticker` ; le `deltaMS` fourni est en millisecondes et peut exploser si l'onglet est en arrière-plan → on borne `dt` à 0,1 s dans [05_game_loop.md](./05_game_loop.md).
- Pixi v8 a supprimé `Graphics.beginFill/drawRect` : l'API moderne est `graphics.rect(...).fill(...)` (chaînable).

## Navigateurs cibles

Tout navigateur moderne (WebGL2/WebGPU). Pas de support IE ni de mobile pour l'instant (pas de touch input — roadmap si besoin).