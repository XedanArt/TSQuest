# 03 — Arborescence du projet

```
TSQuest/
├── index.html                  HUD + hint DOM, point d'entrée Vite
├── package.json                Dépendances + scripts npm
├── tsconfig.json               TypeScript strict
├── vite.config.ts              base "./" pour un build portable
├── .gitignore                  node_modules/, dist/
├── docs/                       ← cette documentation
│   ├── README.md               index
│   ├── 00…17_*.md             la doc (voir 00_overview.md)
│   └── changelogs/            une date = une session
└── src/
    ├── main.ts                 bootstrap : Pixi, ticker, ordre des systèmes
    ├── game/
    │   ├── config.ts           constantes (grille, tuiles, seed, palette)
    │   ├── types.ts            GridPos + composants ECS
    │   ├── rng.ts              mulberry32 (déterministe)
    │   ├── map.ts              TileMap, génération, isWalkable
    │   └── world.ts            GameWorld (miniplex), PlayerEntity, createPlayer
    ├── input/
    │   └── keyboard.ts         état clavier (isDown/wasPressed/endFrame)
    ├── systems/
    │   ├── movement.ts         pas sur grille + mapping clavier → axes iso
    │   ├── render.ts           interpolation grid→écran, tri en profondeur
    │   └── hud.ts              mise à jour DOM conditionnelle
    └── render/
        └── iso.ts              projection 2:1, sol, rochers, sprite joueur
```

## Où ajouter quoi ?

| Besoin | Fichier(s) |
|---|---|
| Nouvelle donnée (hp, mana…) | `src/game/types.ts`, puis `src/game/world.ts` |
| Nouveau comportement | nouveau fichier dans `src/systems/` + branchement dans `main.ts` |
| Tailles, couleurs, rythme | `src/game/config.ts` |
| Rendu (sprites, camera) | `src/render/iso.ts`, `src/systems/render.ts` |
| UI (dialogues, inventaire) | `index.html` + nouveau système HUD |