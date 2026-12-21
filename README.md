# TSQuest

Un RPG type **Dofus-like** en TypeScript : vue isométrique 2:1, déplacement sur grille (tuiles), le tout **sans moteur de jeu** — une stack maison légère et compréhensible de bout en bout.

## Stack

| Rôle | Choix | Pourquoi |
|---|---|---|
| Outillage / bundler | **Vite 6** | Dev server instantané, build rapide, config minimale |
| Langage | **TypeScript 5 (strict)** | Typage fort, `verbatimModuleSyntax`, `noUnusedLocals`… |
| Rendu 2D | **PixiJS 8** | Renderer WebGL/WebGPU léger et bas niveau : on contrôle tout, zéro magie |
| Logique (ECS) | **miniplex 2** | ECS minimal : `World`, `where()`, itération. La donnée vit dans le monde, pas dans des classes |

Pas de moteur de jeu : la grille, les collisions, l'input, le rendu iso et le tri en profondeur sont écrits ici, lisibles et modifiables.

## Démarrage

```bash
npm install
npm run dev        # serveur de dev avec hot reload
npm run typecheck  # vérification des types
npm run build      # build de production dans dist/
npm run preview    # sert le build de production
```

## Gameplay actuel (P0)

- Carte 18×18 générée de façon déterministe (seed fixe) : herbe praticable, rochers bloquants.
- Un joueur se déplace de **case en case** (pas de mouvement libre), avec interpolation visuelle douce.
- Clavier : **ZQSD / WASD / flèches**, mappés sur les 4 axes isométriques (↖ ↗ ↙ ↘).
- HUD DOM affichant la position grille du joueur.

## Architecture (vue rapide)

```
src/
├── main.ts               Bootstrap : Pixi, boucle, tick, systèmes
├── game/
│   ├── config.ts         Constantes (taille grille, taille tuile, seed, palette)
│   ├── types.ts          Types du domaine + composants ECS
│   ├── rng.ts            RNG déterministe (mulberry32)
│   ├── map.ts            TileMap (Uint8Array), génération, praticabilité
│   └── world.ts          Monde ECS (miniplex) + type du joueur
├── input/
│   └── keyboard.ts       État clavier bas niveau (isDown / wasPressed)
├── systems/
│   ├── movement.ts       Pas sur grille, mapping clavier → axes iso
│   ├── render.ts         Interpolation grid→écran, tri en profondeur
│   └── hud.ts            Mise à jour du HUD DOM au changement de position
└── render/
    └── iso.ts            Projection 2:1, sol, rochers, sprite joueur
```

Le principe ECS : chaque système est une fonction `(world, dt) => void`, exécutée une fois par frame dans `main.ts`. Les entités ne sont que des dictionnaires de composants. Plus de détails dans [docs/02_fondations/02_architecture.md](./docs/02_fondations/02_architecture.md) et [docs/01_demarrage/17_onboarding.md](./docs/01_demarrage/17_onboarding.md).

## Documentation

- [docs/README.md](docs/README.md) — index complet + convention de maintenance
- [docs/01_demarrage/00_overview.md](./docs/01_demarrage/00_overview.md) — vue d'ensemble et tableau de lecture
- [docs/01_demarrage/17_onboarding.md](./docs/01_demarrage/17_onboarding.md) — guide pédagogique débutant/junior, couche par couche
- [docs/04_pilotage/13_roadmap.md](./docs/04_pilotage/13_roadmap.md) — roadmap P0 → P3
- [docs/04_pilotage/14_decisions.md](./docs/04_pilotage/14_decisions.md) — décisions d'architecture (ADR)
- [docs/03_systemes_jeu/21_combat.md](./docs/03_systemes_jeu/21_combat.md) — combat tour par tour 1v1 (moteur, règles, UI)
- [docs/changelogs/](docs/changelogs/) — journal des sessions