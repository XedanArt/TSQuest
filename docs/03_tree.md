# 03 — Arborescence du projet

```
TSQuest/
├── index.html                  HUD + dialogue + bouton DOM, point d'entrée Vite
├── package.json                Dépendances + scripts npm
├── tsconfig.json               TypeScript strict
├── vite.config.ts              base "./" pour un build portable
├── .gitignore                  node_modules/, dist/
├── docs/                       ← cette documentation
│   ├── README.md               index
│   ├── 00…23_*.md             la doc (voir 00_overview.md)
│   └── changelogs/            une date = une session
└── src/
    ├── main.ts                 bootstrap : Pixi, ticker, ordre des systèmes
    ├── game/
    │   ├── config.ts           constantes (grille, tuiles, seed, palette)
    │   ├── origines.ts         catalogue des 6 Origines (données pures, lore Vesper)
    │   ├── stats.ts            AvatarState + formules (computeAvatar, dégâts, crit)
    │   ├── spells.ts           catalogue des 18 sorts signature (données pures, lore Vesper)
    │   ├── items.ts            trophées (butin) + recevoirButin (données pures)
    │   ├── enemies.ts          bestiaire placeholder (xp, butin) + placement des spawns
    │   ├── progression.ts      XP, xpNeededForLevel, appliquerXpEtButin
    │   ├── combat.ts           moteur de combat tour par tour 1v1 (logique PURE)
    │   ├── types.ts            GridPos + composants ECS (dont path, avatar)
    │   ├── rng.ts              mulberry32 (déterministe)
    │   ├── map.ts              TileMap, génération, isWalkable
    │   ├── pathfinding.ts      A* 4-voisinage (heuristique Manhattan)
    │   ├── occupancy.ts         occupation des cases (PNJ) — Set<number>
    │   ├── npcs.ts             définitions + placement des PNJ
    │   ├── save.ts             sauvegarde localStorage (seed + position)
    │   └── world.ts            GameWorld (miniplex), PlayerEntity, createPlayer
    ├── input/
    │   ├── keyboard.ts         état clavier (isDown/wasPressed/endFrame)
    │   └── mouse.ts            clic canvas → callback (conversion déléguée)
    ├── ui/
    │   ├── origin_chooser.ts   écran de choix d'origine (DOM, modal one-shot)
    │   └── voie_chooser.ts     écran de choix de voie (même pattern)
    ├── systems/
    │   ├── movement.ts         progression sur grille : chemin A* puis clavier (gel via blocked())
    │   ├── combat_ui.ts        panneau DOM #combat (boutons sorts, barres PV, log)
    │   ├── interaction.ts      router des clics : dialogue / PNJ / déplacement
    │   ├── dialogue.ts         boîte de dialogue DOM (Espace/Entrée/E/Échap)
    │   ├── marker.ts           marqueur de cible pulsant + flash rouge
    │   ├── render.ts           interpolation grid→écran, tri en profondeur
    │   ├── toasts.ts           notifications éphémères (notifier())
    │   ├── hud.ts              fiche personnage DOM (structure unique, dédup clé)
    │   └── bottom_bar.ts       barre inférieure hors combat (orbe PV, slots, sorts, boutons système)
    └── render/
        ├── iso.ts              projection 2:1, sol, rochers, sprites, screenToGrid
        └── arena.ts            scène Pixi dédiée aux combats (damier 9×9, secousses, dégâts flottants)
```

## Où ajouter quoi ?

| Besoin | Fichier(s) |
|---|---|
| Nouvelle donnée (hp, mana…) | `src/game/types.ts`, puis `src/game/world.ts` |
| Nouvelle Origine | table `ORIGINES` dans `src/game/origines.ts` (+ cas `OrigineId`) |
| Nouveau comportement | nouveau fichier dans `src/systems/` + branchement dans `main.ts` |
| Tailles, couleurs, rythme | `src/game/config.ts` |
| Rendu (sprites, camera) | `src/render/iso.ts`, `src/systems/render.ts`, `src/render/arena.ts` |
| UI (dialogues, inventaire) | `index.html` + nouveau système HUD |
| Barre inférieure (PV, sorts, boutons) | `src/systems/bottom_bar.ts` + CSS dans `index.html` (docs/23) |
| Nouveau PNJ | table dans `src/game/npcs.ts` (données pures) |
| Nouvel ennemi | table `ENEMIES` dans `src/game/enemies.ts` (données pures) |
| Nouvelle règle de combat | moteur pur dans `src/game/combat.ts` (jamais dans l'UI) |
| Nouvel objet / trophée | table `ITEMS` dans `src/game/items.ts` (données pures) |
| Nouvelle formule de progression | `src/game/progression.ts` (logique pure, testable) |
| Nouvelle règle de blocage | prédicat `isFree` dans `main.ts` (une seule définition) |