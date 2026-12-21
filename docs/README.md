# Documentation — index

Documentation du projet **TSQuest** (RPG type Dofus-like, TypeScript sans moteur de jeu).

## Comment lire cette doc

- **Nouveau sur le projet ?** → [00_overview.md](00_overview.md) puis [17_onboarding.md](17_onboarding.md) (pédagogique, débutant/junior).
- **Question technique ciblée ?** → utiliser le tableau de [00_overview.md](00_overview.md).
- **Comprendre une décision ?** → [14_decisions.md](14_decisions.md) (ADR).
- **Histoire du projet ?** → [changelogs/](changelogs/) (une date = une session).

## Les documents

| # | Document | Sujet |
|---|---|---|
| 00 | [00_overview.md](00_overview.md) | Vue d'ensemble + index complet |
| 01 | [01_stack_infos.md](01_stack_infos.md) | Stack, versions, pièges TS/Vite/Pixi |
| 02 | [02_architecture.md](02_architecture.md) | Couches, boucle de jeu, ECS |
| 03 | [03_tree.md](03_tree.md) | Arborescence + « où ajouter quoi » |
| 04 | [04_renderer.md](04_renderer.md) | PixiJS, projection iso, tri en profondeur |
| 05 | [05_game_loop.md](05_game_loop.md) | Bootstrap, ticker, dt, ordre des systèmes |
| 06 | [06_world_state.md](06_world_state.md) | ECS miniplex, composants |
| 07 | [07_input.md](07_input.md) | Clavier, mapping ZQSD/WASD/flèches |
| 08 | [08_map_grid.md](08_map_grid.md) | TileMap, génération seedée, collisions |
| 09 | [09_config.md](09_config.md) | Constantes de jeu |
| 10 | [10_build_and_release.md](10_build_and_release.md) | Build, GitHub, conventions |
| 11 | [11_dev_commands.md](11_dev_commands.md) | Commandes npm, reflexes |
| 12 | [12_troubleshooting.md](12_troubleshooting.md) | Problèmes fréquents |
| 13 | [13_roadmap.md](13_roadmap.md) | Roadmap P0 → P3 |
| 14 | [14_decisions.md](14_decisions.md) | ADR : décisions d'architecture |
| 15 | [15_save_and_determinism.md](15_save_and_determinism.md) | Déterminisme, future sauvegarde |
| 16 | [16_user_flows.md](16_user_flows.md) | Contrôles et parcours joueur |
| 17 | [17_onboarding.md](17_onboarding.md) | Guide pédagogique complet, couche par couche |
| 18 | [18_stats_classes.md](18_stats_classes.md) | Stats, AvatarState, formules, sauvegarde |
| 19 | [19_origines.md](19_origines.md) | Catalogue des Origines (lore Vesper → code) |
| 20 | [20_sorts.md](20_sorts.md) | Sorts signature (talents d'Origine, lore Vesper → code) |
| 21 | [21_combat.md](21_combat.md) | Combat tour par tour 1v1 (moteur pur, bestiaire, UI) |
| 22 | [22_voie_progression.md](22_voie_progression.md) | Voies, XP, montée de niveau, butin, HUD hors combat |
| 23 | [23_ui_bottom_bar.md](23_ui_bottom_bar.md) | Barre inférieure hors combat (orbe PV, slots rapides, sorts, boutons système) |
| 24 | [24_quetes.md](24_quetes.md) | Système de quêtes, dialogue Hades-like, Journal (onglets Quêtes/Informations) |

## Convention de maintenance (à respecter à chaque session)

1. **Toute modification de comportement ou d'architecture met à jour la doc correspondante** dans la même session (pas de « doc plus tard »).
2. Chaque session de développement ajoute son fichier `docs/changelogs/jj.mm.aaaa.md` : ce qui a été fait, les décisions prises, la doc touchée.
3. Une décision structurante (nouvelle dépendance, changement de pattern) = une nouvelle ADR dans [14_decisions.md](14_decisions.md) — on n'efface jamais une décision, on la marque « supplantée par ADR-XXX ».
4. La roadmap ([13_roadmap.md](13_roadmap.md)) est mise à jour au fil de l'eau : cases cochées quand c'est fait, nouveautés ajoutées là où elles se rangent.