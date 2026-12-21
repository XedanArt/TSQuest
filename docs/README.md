# Documentation TSQuest

Index de la documentation du projet.

| Document | Contenu |
|---|---|
| [10_roadmap.md](10_roadmap.md) | Roadmap : P0 (fait) → P1 → P2 → P3 |
| [11_decisions.md](11_decisions.md) | Décisions d'architecture (ADR) : pourquoi cette stack, pourquoi ce choix |
| [20_comment_ca_marche.md](20_comment_ca_marche.md) | Explication pédagogique pour débutant/junior : comment le jeu fonctionne techniquement, couche par couche |
| [changelogs/](changelogs/) | Journal des sessions de développement (une date = une session) |

## En un paragraphe

TSQuest est un RPG type Dofus-like : vue isométrique 2:1, déplacement case par case sur une grille. Pas de moteur de jeu : **Vite + TypeScript** pour l'outillage, **PixiJS 8** pour le rendu 2D, **miniplex** pour l'ECS. Chaque frame, la boucle exécute les systèmes dans l'ordre : input → movement → render → hud.