# 25 — Équipement v1 (8 slots, bonus, poids) + interface « sac » 2 volets

## Ce que c'est

Le système d'équipement de l'avatar : **8 slots d'équipement** (coiffe, cape, amulette, arme, armure, anneau, ceinture, botte), des bonus d'objets sur les 4 stats primaires, et un poids total tracé (sans effet en v1). Les équipements entrent par le **butin** des créatures et se gèrent depuis l'interface **« sac »** (bouton 🎒 de la barre inférieure) : un panneau modal unique à deux volets — gauche fin : silhouette + emplacements positionnés sur le corps ; droit large : inventaire groupé par catégorie (Équipements / Ressources / Consommables).

## Où est le code ?

| Élément | Emplacement |
|---|---|
| Types + catalogue d'objets (`SlotId`, `BonusStats`, `ItemDef`) | `src/game/items.ts` |
| Slots, agrégation des bonus, equiper/retirer | `src/game/equipment.ts` |
| `statsEffectives()` : application des bonus en combat | `src/game/stats.ts` |
| `AvatarState.equipement` | `src/game/stats.ts` |
| Champ de sauvegarde `equipement` + validation | `src/game/save.ts` |
| Sac : panneau 2 volets (silhouette + inventaire catégorisé) | `src/systems/character_sheet.ts` |
| Tooltips au survol | `src/systems/tooltip.ts` |
| Butins des créatures | `src/game/enemies.ts` |

## Décision centrale : les bonus ne sont JAMAIS additifs en place

`computeAvatar()` (montée de niveau) **écrase** les stats primaires de l'avatar. Si on additionnait les bonus d'équipement directement dans `avatar.stats`, ils seraient perdus à chaque niveau. D'où :

- `AvatarState` porte un `equipement: Equipement` léger : `Partial<Record<SlotId, string>>` (slot → id d'objet) ;
- `statsEffectives(avatar)` (`stats.ts`) lit `bonusTotaux(avatar.equipement)` et calcule les stats effectives **à la volée** ;
- `startCombat()` (`combat.ts`) fige `statsEffectives()` en début de combat : l'équipement ne change pas les dégâts en cours de combat.

**Règle à respecter** : toute lecture de stats pour l'affichage ou le combat doit passer par `statsEffectives`, jamais par `avatar.stats` seul.

## Types

```ts
type SlotId = "arme" | "armure" | "amulette" | "coiffe" | "cape" | "anneau" | "ceinture" | "botte";
type Equipement = Partial<Record<SlotId, string>>;   // equipment.ts
type CategorieItem = "equipement" | "ressource" | "consommable";   // items.ts

interface BonusStats { force?: number; agilite?: number; intelligence?: number; chance?: number; }

interface ItemDef {
  id: string; nom: string; description: string;
  icone?: string;                       // emoji provisoire
  slot?: SlotId;                         // présent si l'objet est un équipement
  categorie?: CategorieItem;               // groupe d'inventaire (dérivé si absent)
  bonus?: BonusStats;
  poids?: number;
}
```

**Rétro-compatibilité des sauvegardes** : les 3 ids historiques (`arme`/`armure`/`amulette`) sont conservés ; les 5 nouveaux slots s'ajoutent sans casser les saves existantes (`equipementValide` dans `save.ts` itère dynamiquement sur `SLOTS`).

## API de `equipment.ts`

| Fonction | Rôle |
|---|---|
| `SLOTS` / `SLOT_META` | Les 8 slots v1 + nom/icône d'affichage (ordre « anatomique » : coiffe, cape, amulette, arme, armure, anneau, ceinture, botte) |
| `bonusTotaux(eq)` | Somme des bonus de tous les slots (pur, lit le catalogue) |
| `poidsTotal(eq)` | Poids total (tracé en v1, sans effet) |
| `equiper(avatar, slot, itemId)` | Retire 1 de l'inventaire, équipe, l'ancien objet du slot retourne à l'inventaire. `false` si inconnu / mauvais slot / non possédé |
| `retirer(avatar, slot)` | Détorque → inventaire |

## Objets équipables du jeu (v1)

| id | Slot | Bonus | Poids | Source |
|---|---|---|---|---|
| `plastron_de_croc` | armure | force +8 | 4 | butin (rongeurs) |
| `coiffe_de_croc` | coiffe | intelligence +6 | 2 | butin (rongeurs) |
| `baguette_de_braise` | arme | intelligence +8 | 2 | butin (créatures élémentaires) |
| `cape_de_braise` | cape | force +6 | 1 | butin (Flamme Sauvage) |
| `pendentif_ombre` | amulette | agilite +8 | 1 | butin |
| `anneau_d_ombre` | anneau | chance +6 | 0 | butin (Ombre Rampante) |

## Interface « sac » : 2 volets (`character_sheet.ts`)

Le bouton 🎒 ouvre un panneau modal unique (classes `sac-*` dans `index.html`) :

- **Volet gauche (fin, ~252 px)** : une **silhouette CSS** en filigrane (tête/torse/jambes, `.sil-*`) sur laquelle les 8 carrés d'emplacements (`.sac-slot`) sont positionnés par sélecteurs d'attribut `[data-slot="…"]` (coiffe au-dessus, amulette au cou, cape côté dos, arme côté main gauche, anneau sous la main, armure au torse, ceinture au bassin, botte aux pieds). Sous la silhouette : mini-bloc de stats compact (+ bonus d'équipement en vert).
- **Volet droit (large)** : l'inventaire groupé par catégorie (titres `.sac-categorie-titre`, grilles `.fiche-inv-grid` réutilisées). La catégorie est **dérivée** : `categorie` explicite si renseigné, sinon `slot !== undefined` → « équipements », sinon « ressources ». Aucun consommable n'existe encore en v1 : la section affiche un message « Aucun consommable pour le moment ».

Emplacements vides : bordure pointillée, opacité réduite ; remplis : bordure dorée. Clic sur un slot rempli = déséquiper ; clic sur un objet équipable de l'inventaire = équiper. Échap / clic hors panneau ferment.

**Défilement** : seul le volet DROIT (inventaire) défile (`overflow-y: auto`) — il accueillera beaucoup d'objets. Le volet gauche (équipement) est volontairement **sans scrollbar** (`overflow-y: visible`, `max-height: none`) : tout doit tenir visible d'un coup ; le panneau global est borné à `92vh` (`overflow-x: hidden` élimine la barre horizontale résiduelle).

## Limites v1 assumées

1. **4 stats primaires seulement** (force/agilite/intelligence/chance) — pas de résistances, pas d'effets spéciaux (esquive, PV max…). Le type `BonusStats` est volontairement petit : l'étendre est une évolution data-driven.
2. **Poids tracé sans effet** : `poidsTotal` est affiché dans la fiche mais n'entraîne aucune règle (pas d'encombrement, pas de limitation d'équipement).
3. **Pas de restriction de classe** : n'importe quel avatar peut équiper n'importe quoi.
4. **Usure non implémentée** (roadmap P2 « inventaire enrichi »).
5. **Icônes emoji provisoires** (`SLOT_META`, `icone`) — attendre la P3 spritesheets.

## Sauvegarde

Champ optionnel `equipement?: Equipement` dans le save ; validation stricte à la lecture (`save.ts`) : chaque entrée doit être un slot connu dont l'id d'objet existe dans le catalogue. Un save sans le champ (ancienne version) hydrate `{}`. « Nouvelle partie » repart de `{}`.

## UI : tooltip custom partout

Les éléments d'UI (orbe PV, quick slots, sorts, boutons système, carrés d'équipement du sac, objets d'inventaire) utilisent `brancherTooltip(el, () => string)` (`src/systems/tooltip.ts`) plutôt que l'attribut `title` natif : le contenu est calculé au survol (closure), donc toujours à jour, et le style est homogène (div `#tooltip` fixe, bordure dorée). C'est le pattern retenu pour toute infobulle future.