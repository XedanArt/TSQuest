# 18 — Stats & classes (P2)

Système de stats data-driven + catalogue d'Origines. Mis en place en P2, étape 1.

## Fichiers concernés

| Fichier | Rôle |
|---|---|
| `src/game/origines.ts` | **Catalogue des 6 Origines** : données pures (stats base/croissance, résistances, voies). Source de vérité technique du lore Vesper. |
| `src/game/stats.ts` | **Modèle + formules** : `AvatarState`, `computeAvatar`, dégâts/crit (placeholders documentés). |
| `src/game/spells.ts` | **Catalogue des 18 sorts signature** (6 Origines × Voies) : données pures typées. Voir [20_sorts.md](./20_sorts.md). |
| `src/game/types.ts` | Composant ECS `avatar?: AvatarState` sur l'entité joueur. |
| `src/ui/origin_chooser.ts` | Écran de choix d'origine (DOM, modal one-shot, `chooseOrigine(): Promise<OrigineId>`). |
| `src/main.ts` | Câblage : au boot, origine de la sauvegarde si valide, sinon `await chooseOrigine()`. |
| `index.html` | CSS de l'overlay `#creation` (grille de cartes `.origin-card`). |

Le détail du catalogue des origines (lore, rôle, voies) est dans [19_origines.md](./19_origines.md), et celui des sorts signature dans [20_sorts.md](./20_sorts.md).

**Note** : les sorts ne sont **pas stockés dans `AvatarState`** — ils sont dérivés de l'Origine via `sortsDeOrigine()` (`spells.ts`), donc jamais désynchronisés d'une sauvegarde à l'autre.

## Modèle de données

`AvatarState` (dans `stats.ts`) est un objet **plat et sérialisable** :

- **Vitals** : `pv`, `pm`, `pa` (courants) + `pvMax`, `pmMax`, `paMax` ;
- **Stats primaires** : `force`, `agilite`, `intelligence`, `chance` (petits entiers, esprit Dofus) ;
- **Résistances** : `feu`, `eau`, `terre`, `air` (0-100 %) ;
- **Identité** : `origineId`, `niveau`.

Règle d'or : **aucune méthode, aucun état global**. Les systèmes lisent/écrivent `player.avatar`. Le jour d'un équipement, il s'ajoutera comme sommeur ici, pas ailleurs.

## Formules

### Croissance des stats (linéaire)

```
valeur(niveau) = base + croissance × (niveau - 1)
```

Le niveau 1 correspond exactement aux valeurs de l'Origine (celles du vault Obsidian). Croissance linéaire = simple à équilibrer et à mentally tracer ; si un jour on veut une courbe (type Dofus avec paliers), on ne touche que `computeAvatar`.

### Dégâts d'un sort (placeholder P2)

```
dégâts = puissance × (1 + statPrincipal / 100) × (1 - résistance / 100)
```

Résistance cible bornée à 75 % (pas d'invulnérabilité). `computeSpellDamage` dans `stats.ts` — à utiliser tel quel au moment du combat, puis rééquilibrer avec les vraies sorts.

### Critique (placeholder)

`critChance(agilite) = min(50, 5 + agilité)` %.

> ⚠️ **Toutes ces valeurs (base, croissance, bornes) sont des choix de premier jet**, pas un design validé. Elles sont volontairement isolées dans `origines.ts` / `stats.ts` pour être retouchées en une seule fois quand l'équilibrage arrivera.

## Sauvegarde & rétro-compatibilité

- `SaveData` a gagné un champ **optionnel** `origine?: string` → une sauvegarde P1 (sans ce champ) reste valide ; le jeu demande alors le choix d'origine au boot.
- `requireOrigine(id)` lève une erreur explicite si un id de sauvegarde est inconnu (mieux qu'un crash opaque).
- « Nouvelle partie » redemande le choix d'origine et réécrit la sauvegarde avec la nouvelle origine.

## Où ajouter quoi ?

| Besoin | Fichier |
|---|---|
| Nouvelle origine | table `ORIGINES` dans `origines.ts` (+ un cas dans `OrigineId`) |
| Changer un équilibrage | `origines.ts` (valeurs) ou `stats.ts` (formules) |
| Nouvelle stat globale | `OrigineStats` + `NEUTRE` + `computeAvatar` (`stats.ts`) |
| Modifier l'écran de choix | `src/ui/origin_chooser.ts` + CSS `#creation` dans `index.html` |