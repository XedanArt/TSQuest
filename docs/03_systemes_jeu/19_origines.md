# 19 — Catalogue des Origines (lore Vesper → code)

**Source de vérité lore : le vault Obsidian « Vesper »** de l'auteur (`Avatars/Origines`).
`src/game/origines.ts` n'en est que la **traduction technique** : données pures, typées, sans logique de jeu.

Modèle Vesper repris : une **Origine** = un talent signature + un rôle + des **Voies** (spécialisations futures, non jouables pour l'instant).

Chaque talent signature se décline en **un sort par Voie** : les 18 sorts sont traduits dans `src/game/spells.ts` et documentés dans [20_sorts.md](./20_sorts.md).

## Les 6 origines jouables

| id | Origine | Talent | Rôle | Voies (spécialisations) |
|---|---|---|---|---|
| `catalyzer` | Catalyzer | Catalyse élémentaire | DPS distance | Pyroclaste · Voltage · Hydromancien |
| `dorvaal` | Dorvaal | Symbiose | Invocateur | Bêtes primordiales · Esprits liés · Sculpteur |
| `demino` | Demino | Abnégation | Tank | Gardien · Bastion · Colosse |
| `tyran` | Tyran | Trempe | DPS burst | Veines Brisées · Veines Carnage · Veines Roche |
| `sang_dragon` | Sang Dragon | Sang Vicié | Heal | Hémoglobine · Hémototus · Hématomancie |
| `nyraneide` | Nyranéide | Métarachnyde | Assassin double forme | Tisse-Ombre · Prédation |

### Stats de départ (niveau 1)

Les valeurs complètes (base + croissance par niveau + résistances) sont dans `ORIGINES` (`origines.ts`) — c'est la référence, cette page ne les duplique pas pour éviter deux sources de vérité.

Principe d'équilibrage actuel : petites valeurs de départ (PV 75→130 selon le rôle, PA/PM à 3), la spécialisation se lit dans les stats dominantes (le Catalyzer monte l'Int, le Tyran la Force, la Nyranéide l'Agilité…).

## Cas particuliers

- **Paléohydre (Origine7)** : volontairement **absent** du catalogue — la note Obsidian est vide, le concept n'existe pas encore. Dès que le design est écrit dans Vesper, on l'ajoute (voir ci-dessous).
- Les **Voies** sont déclarées (pour documenter le design) mais **pas jouables** : elles le deviendront avec le choix de spécialisation (P2 combat).
- Les **sorts signature** existent déjà en données (voir [20_sorts.md](./20_sorts.md)) ; le HUD liste ceux de l'Origine du joueur.

## Ajouter une nouvelle origine

1. Écrire/ajouter la note dans le vault Obsidian Vesper (source de vérité lore).
2. Ajouter un cas dans `OrigineId` (`src/game/origines.ts`).
3. Ajouter l'entrée dans le tableau `ORIGINES` (base, croissance, résistances, voies).
4. C'est tout : l'écran de choix (`origin_chooser.ts`) itère sur `ORIGINES` et la carte apparaît automatiquement.

## Liens

- Modèle de stats et formules : [18_stats_classes.md](./18_stats_classes.md)
- Sorts signature par Voie : [20_sorts.md](./20_sorts.md)
- Composant ECS `avatar` : [06_world_state.md](../02_fondations/06_world_state.md)