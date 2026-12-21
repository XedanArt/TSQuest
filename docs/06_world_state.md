# 06 — État du monde (ECS avec miniplex)

## Qu'est-ce que miniplex ?

Une lib ~1 Ko qui fournit un `World` : un conteneur d'entités avec requêtes. Rien d'autre. Pas de classes, pas de système de plugins : on garde le contrôle.

```ts
import { World } from "miniplex";
type GameWorld = World<Entity>;
```

## Entités & composants

Une entité est un objet JavaScript ; les « composants » sont de simples propriétés optionnelles (typées dans `src/game/types.ts`) :

| Composant | Type | Rôle |
|---|---|---|
| `grid` | `{ x, z }` | Tuile occupée (donnée logique **entière**, jamais de flottant) |
| `moveTarget` | `{ x, z }` | Tuile visée pendant un pas |
| `moveProgress` | `number` (0→1) | Avancement du pas en cours ; `undefined` = immobile |

Le joueur est typé `PlayerEntity = Components & { grid: GridPos }` : un garde de type (`isPlayer`) permet le narrowing dans les systèmes.

## Requêtes

miniplex expose `world.query` : on peut itérer sur les entités possédant un composant :

```ts
for (const e of world.query.moveTarget) { /* ... */ }
```

Aujourd'hui une seule entité (le joueur) ; dès qu'il y aura des NPCs/monstres (P1/P2), les mêmes systèmes parcourront plusieurs entités sans changement de structure.

## Ce que l'ECS garantit (et ne garantit pas)

- ✅ La logique ne dépend pas du rendu (testable en Node sans navigateur).
- ✅ Ajouter une entité = ajouter des composants, pas hériter d'une classe.
- ⚠️ Il n'y a pas de « système de mondes paralelles » ni de threading : tout tient dans une frame unique,Monothread. Pour un jeu solo tour-par-tour/case-par-case, c'est amplement suffisant.