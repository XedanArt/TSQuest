# 00 — Vue d'ensemble

## Le projet en une phrase

**TSQuest** est un RPG type **Dofus-like** : vue isométrique 2:1, déplacement case par case sur une grille, écrit en TypeScript **sans moteur de jeu**.

## Objectifs

- Apprendre en construisant : chaque pièce (grille, collisions, rendu iso, input) est écrite maison, lisible et modifiable.
- Garder une base **léger** et **performante** : pas de framework lourd, rendu WebGL via PixiJS, logique ECS découplée.
- Viser le gameplay Dofus : pas sur grille, combat tour par tour (roadmap P2), multi-maps.

## État actuel (P0)

- Carte 18×18 générée de façon déterministe (seed fixe) : herbe praticable, rochers bloquants.
- Un joueur se déplace de case en case, avec interpolation visuelle douce.
- Clavier ZQSD / WASD / flèches mappé sur les 4 directions isométriques.
- HUD DOM (position du joueur) + build de production fonctionnel.

Détails dans [13_roadmap.md](../04_pilotage/13_roadmap.md).

## Lire la suite

| Doc | Sujet |
|---|---|
| [01_stack_infos.md](../02_fondations/01_stack_infos.md) | Stack choisie et justifications |
| [02_architecture.md](../02_fondations/02_architecture.md) | Architecture globale, boucle de jeu, ECS |
| [03_tree.md](../02_fondations/03_tree.md) | Arborescence du projet |
| [04_renderer.md](../02_fondations/04_renderer.md) | PixiJS, projection isométrique, tri en profondeur |
| [05_game_loop.md](../02_fondations/05_game_loop.md) | Bootstrap, ticker, dt |
| [06_world_state.md](../02_fondations/06_world_state.md) | ECS miniplex, composants |
| [07_input.md](../02_fondations/07_input.md) | Clavier, mapping ZQSD/WASD |
| [08_map_grid.md](../02_fondations/08_map_grid.md) | TileMap, génération procédurale, collisions |
| [09_config.md](../02_fondations/09_config.md) | Constantes et palette |
| [10_build_and_release.md](../04_pilotage/10_build_and_release.md) | Build, dépôt GitHub |
| [11_dev_commands.md](./11_dev_commands.md) | Commandes npm |
| [12_troubleshooting.md](./12_troubleshooting.md) | Problèmes fréquents |
| [13_roadmap.md](../04_pilotage/13_roadmap.md) | Roadmap P0 → P3 |
| [14_decisions.md](../04_pilotage/14_decisions.md) | Décisions d'architecture (ADR) |
| [15_save_and_determinism.md](../02_fondations/15_save_and_determinism.md) | Déterminisme, sauvegarde (à venir) |
| [16_user_flows.md](../04_pilotage/16_user_flows.md) | Contrôles et parcours joueur |
| [17_onboarding.md](./17_onboarding.md) | Guide pédagogique débutant/junior |
| [18_stats_classes.md](../03_systemes_jeu/18_stats_classes.md) | Stats, AvatarState, formules |
| [19_origines.md](../03_systemes_jeu/19_origines.md) | Catalogue des Origines (lore Vesper → code) |
| [20_sorts.md](../03_systemes_jeu/20_sorts.md) | Sorts signature (lore Vesper → code) |
| [21_combat.md](../03_systemes_jeu/21_combat.md) | Combat tour par tour 1v1 |
| [22_voie_progression.md](../03_systemes_jeu/22_voie_progression.md) | Voies, XP, progression, butin, HUD |
| [23_ui_bottom_bar.md](../03_systemes_jeu/23_ui_bottom_bar.md) | Barre inférieure hors combat |
| [24_quetes.md](../03_systemes_jeu/24_quetes.md) | Système de quêtes, dialogue Hades-like, Journal |
| [changelogs/](../changelogs/) | Journal des sessions |