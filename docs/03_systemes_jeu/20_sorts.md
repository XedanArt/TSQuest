# 20 — Sorts signature (talents d'Origine)

**Source de vérité lore : le vault Obsidian « Vesper »** (`Avatars/Origines/SortSignature_Origine*.md`).
`src/game/spells.ts` n'en est que la **traduction technique** : données pures, typées, sans logique de jeu.

## Modèle Vesper

Chaque **Origine** possède un **talent signature**, décliné en **un sort par Voie** (spécialisation) :

- 6 Origines × 3 Voies, sauf **Nyranéide** (2 Voies : Tisse-Ombre, Prédation) → **18 sorts** au total.
- Les **Voies ne sont pas encore jouables** : la table complète existe dès maintenant, le champ `voie` de chaque sort indique à quelle spécialisation il appartient. Le jour du choix de Voie (P2 combat), on filtrera avec `sortsDeVoie()`.

## Modèle de données

```typescript
interface Sort {
  id: string;          // snake_case, stable (futurs effets, sauvegardes)
  nom: string;
  coutPA: number;      // Points d'Action (premier jet d'équilibrage)
  porteeMin: number;   // en cases (0 = soi-même)
  porteeMax: number;   // en cases
  zone: number;        // 0 = cible unique, 1+ = rayon en cases
  effet: string;       // description courte (lore Vesper), affichée telle quelle
  puissance: number;    // puissance du sort (0 = sort de soutien, désactivé en v1) — utilisé par le moteur de combat (docs/21)
  element: ElementId;  // élément du sort (détermine la résistance de la cible) — utilisé par le moteur de combat (docs/21)
  origineId: OrigineId;
  voie: string | null; // spécialisation dont dépend le sort
}
```

> **Note combat (P2)** : les champs `puissance` et `element` alimentent `computeSpellDamage` via le moteur de combat (docs/03_systemes_jeu/21_combat.md). En v1, les sorts de soutien (`puissance === 0`) sont désactivés (bouton grisé + log explicite) ; les zones sont décoratives en 1v1.

Accès : `SORTS` (table complète), `sortsDeOrigine(id)`, `getSort(id)`, `sortsDeVoie(origineId, voie)`.

## Catalogue (premier jet d'équilibrage)

### Catalyzer — Catalyse élémentaire

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Nova Pyrique | Pyroclaste | 5 | 0-2 | 1 | Dégâts de zone + Brûlure au sol |
| Arc Fulgurant | Voltage | 4 | 1-3 | 0 | Dégâts + Électrocution, se propage à 2 ennemis |
| Lance Aqueuse | Hydromancien | 3 | 1-4 | 0 | Dégâts, critique garanti si cible isolée |

### Dorvaal — Symbiose

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Hurlement Alpha | Bêtes primordiales | 4 | 0-0 | 2 | Frénésie : bonus massifs de dégâts aux créatures |
| Chaînes Éthérées | Esprits liés | 4 | 1-3 | 0 | Immobilise, PM à 0 pendant 1 tour |
| Sanctuaire de Pierre | Sculpteur | 5 | 0-2 | 1 | Statue : zone de soin continu + bouclier |

### Demino — Abnégation

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Pacte de Chair | Gardien | 3 | 0-4 | 0 | Transfère 50 % des dégâts d'un allié (2 tours) |
| Mur de Bataille | Bastion | 4 | 0-2 | 1 | Zone : réduit les dégâts des alliés dedans |
| Peau de Roche | Colosse | 3 | 0-0 | 0 | Armure massive + renvoi de dégâts |

### Tyran — Trempe

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Exécution | Veines Brisées | 6 | 0-1 | 0 | Libère la Trempe accumulée, possible one-shot |
| Carnage Croissant | Veines Carnage | 2 | 0-1 | 0 | Dégâts croissants cumulables par attaque |
| Roches Vitales | Veines Roche | 3 | 0-1 | 0 | Vol de PV + résistance croissante |

### Sang Dragon — Sang Vicié

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Transfusion | Hémoglobine | 4 | 0-4 | 0 | Soin massif + purge des malus |
| Bénédiction Draconique | Hémototus | 5 | 0-0 | 2 | Buff de zone : dégâts et soins augmentés |
| Corrompus de Sang | Hématomancie | 5 | 1-3 | 1 | Entités de sang explosant en poison de zone |

### Nyranéide — Métarachnyde

| Sort | Voie | PA | Portée | Zone | Effet |
|---|---|---|---|---|---|
| Toile Funeste | Tisse-Ombre | 4 | 0-2 | 1 | Immobilise, ralentit, poison léger |
| Morsure du Néant | Prédation | 4 | 0-3 | 0 | Bond burst + auto-soin sur % des dégâts |

## Intégration au jeu (état actuel)

- **Fiche Personnage** (`src/systems/fiche_personnage.ts`) : section « Sorts connus » listant les sorts de l'Origine **et** de la Voie avec leur coût PA (tooltip = effet).
- **Sauvegarde** : rien à sauvegarder — les sorts sont **dérivés** de l'Origine (`sortsDeOrigine(origineId)`), donc automatiquement cohérents après chargement (pas de duplication de source de vérité).
- **Combat** : pas encore implémenté — c'est l'étape suivante. La formule de dégâts existe déjà (`computeSpellDamage` dans `stats.ts`).

## Ajouter un sort

1. Écrire la note dans le vault Obsidian Vesper (source de vérité lore).
2. Ajouter l'entrée dans `SORTS` (`src/game/spells.ts`).
3. Mettre à jour ce document (tableau de l'Origine concernée) + le changelog du jour.

## À valider par l'auteur

- **Tous les coûts PA / portées / zones sont des premier jets** : ils suivent la convention Dofus (sorts à 2-6 PA, portées courtes en début de carrière) mais restent à équilibrer une fois le moteur de combat en place.
- Les sorts sont déclarés par **Voie**, pas par Origine : quand le choix de Voie arrivera, un joueur ne pourra connaître qu'**un seul** sort signature (celui de sa Voie), pas trois.

## Liens

- Catalogue des Origines : [19_origines.md](./19_origines.md)
- Stats et formules de dégâts : [18_stats_classes.md](./18_stats_classes.md)
- Roadmap : [13_roadmap.md](../04_pilotage/13_roadmap.md)