# 07 — Input clavier

## `src/input/keyboard.ts` : l'état bas niveau

Trois fonctions exposées :

| Fonction | Sémantique |
|---|---|
| `isDown(code)` | touche actuellement enfoncée (Set de `code`) |
| `wasPressed(code)` | touche enfoncée **depuis la dernière frame** (edge détecting) |
| `endFrame()` | vidage de l'état « pressé », appelé en fin de boucle |

Utilise `event.code` (position physique de la touche), **pas** `event.key` : Indépendant de la disposition logicielle et de la casse → ZQSD et WASD fonctionnent simultanément sans configuration.

### Gestion du focus (piège classique)

Un `blur` sur `window` vide le Set des touches. Sans ça, alt-tab en maintenant une touche = le joueur continue de marcher éternellement.

## Mapping vers les axes isométriques

Le mapping vit dans `src/systems/movement.ts`. L'écran iso a 4 directions visibles ; chaque touche logique pilote un axe de grille :

| Touches | Axe grille | Direction écran |
|---|---|---|
| W / Z / ↑ | x −1 | ↖ |
| S / ↓ | x +1 | ↘ |
| A / Q / ← | z +1 | ↙ |
| D / → | z −1 | ↗ |

Conséquette agréable : **ZQSD et WASD marchent "normalement"** par rapport à leur disposition physique, et les flèches font la même chose que ZQSD sur un clavier AZERTY.

## Rythme de pas

Un pas ne peut être entamé que si le précédent est **terminé** (`moveProgress === undefined`). C'est volontaire : c'est ce qui donne le caractère « un pas = une décision » de Dofus, et ce qui simplifiera le pathfinding (P1) et le combat (P2).