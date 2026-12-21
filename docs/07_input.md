# 07 — Input (clavier & souris)

> **Décision ADR-007** : dès la P1, le **clic-déplacer devient le contrôle principal** (comme Dofus). Le clavier reste un mode de confort/secondaire ; les deux alimentent le même système de mouvement, donc aucune logique dupliquée.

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

Conséquence agréable : **ZQSD et WASD marchent "normalement"** par rapport à leur disposition physique, et les flèches font la même chose que ZQSD sur un clavier AZERTY.

## Rythme de pas

Un pas ne peut être entamé que si le précédent est **terminé** (`moveProgress === undefined`). C'est volontaire : c'est ce qui donne le caractère « un pas = une décision » de Dofus, et ce qui simplifiera le pathfinding (P1) et le combat (P2).

## Clic-déplacer (implémenté en P1, ADR-007)

Chaîne réelle : `src/input/mouse.ts` (écoute le clic, ne fait que déléguer) → `screenToGrid` dans `src/render/iso.ts` (inverse exacte de `gridToScreen`, décalage caméra inclus) → `src/systems/interaction.ts` (router : dialogue ouvert ? case PNJ ? case libre ? hors carte ?) → A* (`game/pathfinding.ts`) → chemin posé dans le composant `path` de l'entité → `movement.ts` le consomme pas à pas, exactement comme avec le clavier.

Règles d'interaction (implémentées dans `interaction.ts`) :

- clic sur case libre = nouvelle destination (remplace le chemin en cours) ;
- clic sur case occupée (PNJ) distant = cheminement vers la voisine libre la plus proche ;
- clic sur un PNJ adjacent = dialogue ;
- clic sur case inaccessible = flash rouge du marqueur (`systems/marker.ts`) ;
- clic hors carte = ignoré ;
- dialogue ouvert : tout clic sur le canvas avance le dialogue.

Le clavier reste alimenté par le **même** `isFree` et le **même** système de mouvement : aucune logique dupliquée.