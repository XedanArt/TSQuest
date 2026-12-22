# Documentation — index

Documentation du projet **TSQuest** (RPG type Dofus-like, TypeScript sans moteur de jeu).

Elle est rangée par **couches du projet** :

```
docs/
├── 01_demarrage/      guides d'entrée (nouveau sur le projet)
├── 02_fondations/     le moteur technique (stack, architecture, rendu, ECS…)
├── 03_systemes_jeu/   les systèmes de gameplay (stats, combat, quêtes…)
├── 04_pilotage/       le pilotage du projet (roadmap, ADR, build…)
└── changelogs/        une date = une session
```

## Comment lire cette doc

- **Nouveau sur le projet ?** → [01_demarrage/00_overview.md](01_demarrage/00_overview.md) puis [01_demarrage/17_onboarding.md](01_demarrage/17_onboarding.md) (pédagogique, débutant/junior).
- **Question technique ciblée ?** → utiliser le tableau de [01_demarrage/00_overview.md](01_demarrage/00_overview.md).
- **Comprendre une décision ?** → [04_pilotage/14_decisions.md](04_pilotage/14_decisions.md) (ADR).
- **Histoire du projet ?** → [changelogs/](changelogs/) (une date = une session).

## 01 — Démarrage (`01_demarrage/`)

| # | Document | Sujet |
|---|---|---|
| 00 | [00_overview.md](01_demarrage/00_overview.md) | Vue d'ensemble + index complet |
| 11 | [11_dev_commands.md](01_demarrage/11_dev_commands.md) | Commandes npm, réflexes de dev |
| 12 | [12_troubleshooting.md](01_demarrage/12_troubleshooting.md) | Problèmes fréquents, gros bugs bloquants |
| 17 | [17_onboarding.md](01_demarrage/17_onboarding.md) | Guide pédagogique complet, couche par couche |

## 02 — Fondations techniques (`02_fondations/`)

| # | Document | Sujet |
|---|---|---|
| 01 | [01_stack_infos.md](02_fondations/01_stack_infos.md) | Stack, versions, pièges TS/Vite/Pixi |
| 02 | [02_architecture.md](02_fondations/02_architecture.md) | Couches, boucle de jeu, ECS |
| 03 | [03_tree.md](02_fondations/03_tree.md) | Arborescence + « où ajouter quoi » |
| 04 | [04_renderer.md](02_fondations/04_renderer.md) | PixiJS, projection iso, tri en profondeur |
| 05 | [05_game_loop.md](02_fondations/05_game_loop.md) | Bootstrap, ticker, dt, ordre des systèmes |
| 06 | [06_world_state.md](02_fondations/06_world_state.md) | ECS miniplex, composants |
| 07 | [07_input.md](02_fondations/07_input.md) | Clavier, mapping ZQSD/WASD/flèches |
| 08 | [08_map_grid.md](02_fondations/08_map_grid.md) | TileMap, génération seedée, collisions |
| 09 | [09_config.md](02_fondations/09_config.md) | Constantes de jeu |
| 15 | [15_save_and_determinism.md](02_fondations/15_save_and_determinism.md) | Déterminisme, future sauvegarde |

## 03 — Systèmes de jeu (`03_systemes_jeu/`)

| # | Document | Sujet |
|---|---|---|
| 18 | [18_stats_classes.md](03_systemes_jeu/18_stats_classes.md) | Stats, AvatarState, formules, sauvegarde |
| 19 | [19_origines.md](03_systemes_jeu/19_origines.md) | Catalogue des Origines (lore Vesper → code) |
| 20 | [20_sorts.md](03_systemes_jeu/20_sorts.md) | Sorts signature (talents d'Origine, lore Vesper → code) |
| 21 | [21_combat.md](03_systemes_jeu/21_combat.md) | Combat tour par tour 1v1 (moteur pur, bestiaire, UI) |
| 22 | [22_voie_progression.md](03_systemes_jeu/22_voie_progression.md) | Voies, XP, montée de niveau, butin, Fiche Personnage |
| 23 | [23_ui_bottom_bar.md](03_systemes_jeu/23_ui_bottom_bar.md) | Barre inférieure hors combat (orbe PV, slots rapides, sorts, boutons système) |
| 24 | [24_quetes.md](03_systemes_jeu/24_quetes.md) | Système de quêtes, dialogue Hades-like, Journal (onglets Quêtes/Informations) |
| 25 | [25_equipement.md](03_systemes_jeu/25_equipement.md) | Équipement v1 (8 slots, bonus, poids, interface « sac » 2 volets) |
| 26 | [26_minimap.md](03_systemes_jeu/26_minimap.md) | Mini map (canvas 1 px/tuile, coin inférieur droit) |
| 27 | [27_multimaps.md](03_systemes_jeu/27_multimaps.md) | Multi-maps : zones (Plaine, Caverne), portails, sauvegarde `mapId` |
| 28 | [28_fiche_personnage.md](03_systemes_jeu/28_fiche_personnage.md) | Fiche Personnage (onglet système 🧙) : équipement en lecture seule, stats, sorts connus |
| 29 | [29_panneaux_deplacables.md](03_systemes_jeu/29_panneaux_deplacables.md) | Panneaux modaux déplaçables à la souris (grab de l'en-tête, clamp écran, mémorisation) |
| 30 | [30_vision_donjon.md](03_systemes_jeu/30_vision_donjon.md) | 🧭 Vision future : descente d'un donjon salle par salle, arborescence d'étages, villages/hubs |

## 04 — Pilotage du projet (`04_pilotage/`)

| # | Document | Sujet |
|---|---|---|
| 10 | [10_build_and_release.md](04_pilotage/10_build_and_release.md) | Build, GitHub, conventions |
| 13 | [13_roadmap.md](04_pilotage/13_roadmap.md) | Roadmap P0 → P3 |
| 14 | [14_decisions.md](04_pilotage/14_decisions.md) | ADR : décisions d'architecture |
| 16 | [16_user_flows.md](04_pilotage/16_user_flows.md) | Contrôles et parcours joueur |

## Convention de maintenance (à respecter à chaque session)

1. **Toute modification de comportement ou d'architecture met à jour la doc correspondante** dans la même session (pas de « doc plus tard »).
2. Chaque session de développement ajoute son fichier `docs/changelogs/jj.mm.aaaa.md` : ce qui a été fait, les décisions prises, la doc touchée.
3. Une décision structurante (nouvelle dépendance, changement de pattern) = une nouvelle ADR dans [04_pilotage/14_decisions.md](04_pilotage/14_decisions.md) — on n'efface jamais une décision, on la marque « supplantée par ADR-XXX ».
4. La roadmap ([04_pilotage/13_roadmap.md](04_pilotage/13_roadmap.md)) est mise à jour au fil de l'eau : cases cochées quand c'est fait, nouveautés ajoutées là où elles se rangent.
5. **Où ranger une nouvelle doc ?** Dans le sous-dossier de sa couche : `01_demarrage/` (pédagogie), `02_fondations/` (moteur), `03_systemes_jeu/` (gameplay), `04_pilotage/` (projet). La numérotation continue (25, 26…) quel que soit le sous-dossier.
