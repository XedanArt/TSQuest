# 09 — Configuration & constantes

**Tout se règle dans `src/game/config.ts`.** Aucune constante magique éparse dans le code.

| Constante | Valeur | Effet |
|---|---|---|
| `GRID_WIDTH` / `GRID_HEIGHT` | 18 / 18 | Taille de la carte en tuiles |
| `TILE_WIDTH` / `TILE_HEIGHT` | 64 / 32 | Taille d'un losange iso (ratio 2:1) |
| `MOVE_DURATION` | 0.16 s | Durée d'un pas (rythme Dofus) |
| `WORLD_SEED` | 20261221 | Graine de la génération de carte |
| `ROCK_DENSITY` | 0.07 | Probabilité qu'une case soit un rocher |
| `BG_COLOR`, `GROUND_A/B`, `ROCK_*`, `PLAYER_*`, `SHADOW_COLOR` | — | Palette |

## Expérimentations rapides

- Carte plus grande : augmenter `GRID_WIDTH/HEIGHT` (le spawn central s'adapte, la camera devra suivre — P3).
- Pas plus nerveux : baisser `MOVE_DURATION`.
- Autre seed : changer `WORLD_SEED` → nouvelle carte deterministic.
- Perspective differente : changer `TILE_HEIGHT` (ex. 40 pour un look plus "vertical").

## Convention

Toute nouvelle constante de jeu (PM, PV, vitesse d'animation, taille d'inventaire…) doit atterrir dans `config.ts`, pas en dur dans un système.