# 21 — Combat tour par tour 1v1 (P2, étape 3)

Le cœur du RPG : un moteur de combat **pur** (aucun DOM, aucun Pixi), piloté par
une interface DOM. Cette page explique le modèle, le flux, les règles et les limites
assumées de la tranche.

## Le principe en une phrase

Cliquer sur un ennemi **adjacent** prépare un duel 1v1 : pendant la phase
« préparée », le joueur choisit sa **place d'initiative** (1ʳᵉ ou 2ⁿᵈ place,
style Dofus) dans le bloc central ⚔️ de la bottom bar, et le combat ne
démarre qu'au clic sur « Prêt ». Ensuite le joueur dépense ses PA
(sort sélectionné dans la barre de sorts → clic sur la carte ennemie pour
cibler, + Frappe) tant que son tour dure, puis l'ennemi joue (pas glouton +
attaque), et ainsi de suite jusqu'à la mort de l'un des deux.

## Les trois fichiers

| Fichier | Rôle | Règle |
|---|---|---|
| `src/game/enemies.ts` | Bestiaire : définitions des ennemis + placement des spawns | **données pures uniquement** (comme `npcs.ts`, `origines.ts`) |
| `src/game/combat.ts` | Moteur de combat : session, sorts, Frappe, IA ennemie | **logique pure** : aucun DOM, aucun Pixi |
| `src/systems/combat_ui.ts` | Contrat `CombatUi` + panneau DOM `#combat` (réduit informatif) | lecture seule de la session : il appelle le moteur puis relit `etat()` |

Le moteur modifie **directement les entités réelles** : `player.avatar.pv/pa`
et `foe.foe.pv`. Les entités restent la source de vérité — pas de copie
d'état à resynchroniser.

## Flux complet

```
clic sur ennemi adjacent (interaction.ts)
        │
        ▼
combat_ui.start(foe)          ← phase « préparée », actif = true
        │                        (slots cliquables : choisir 1ʳᵉ/2ⁿᵈ place)
        ▼
bouton « Prêt » (bottom bar)  ← activé seulement après un choix de place
        │                        session.demarrer(joueurEnPremier)
        │
        ▼
main.ts : blocked() → true    ← movement.ts gèle tout mouvement
        │
  ┌─────┴────────────── tour du joueur ─────────────┐
  │  sort cliqué (barre de sorts) → sélection       │
  │  clic carte ennemie → lance le sort sélectionné │
  │  Frappe (1 PA, portée 0-1, neutre)             │
  │  Fin du tour → phase ennemie → PA restaurés     │
  └─────┬────────────────────────────────────────────┘
        │ pv ≤ 0 d'un côté → terminer(result)
        ▼
onEnd(result, foe)  (main.ts) : victoire → l'ennemi meurt (case libérée)
                                 défaite   → joueur remis à PV max
        │
        ▼
bouton « Continuer » → panneau fermé, actif = false, blocked() → false
```

## Le moteur (`combat.ts`)

### API

```ts
startCombat(opts: CombatOptions): CombatSession
// opts : player, foe, isFree, rng, onEnd
// session : isActive(), demarrer(joueurEnPremier), peutLancerSort(),
//           peutFrapper(), lancerSort(), frappe(), finDuTour(), etat()
```

Chaque action retourne un `string[]` de **lignes de log** : le moteur ne sait
pas afficher, c'est l'UI qui fait `logLigne(...)` pour chaque ligne.

### Règles de la tranche

- **Portée = distance de Manhattan**, sans ligne de vue (pas de LOS en v1).
- **PA du joueur** : chaque sort/Frappe coûte `coutPA` PA ; « Fin du tour »
  restaure `pa = paMax`. Le joueur ne peut donc jamais dépenser ses PA en
  exploration (ils sont restaurés à la fin de chaque tour ET à `terminer()`).
- **Initiative déterministe (style Dofus)** : le joueur choisit sa place
  (1ʳᵉ ou 2ⁿᵈ) pendant la phase préparée ; `demarrer(joueurEnPremier)`
  ordonne les tours en conséquence. La rng seedée ne sert plus qu'aux
  critiques.
- **Dégâts** : `computeSpellDamage` (stats.ts) avec la résistance de l'élément
  de l'ennemi (ou du joueur pour son attaque) ; critique `rng()*100 <
  critChance(agilite)` → dégâts ×2.
- **Frappe** : attaque basique toujours disponible (neutre, puissance 5,
  1 PA, portée 0-1). Ce n'est pas un sort d'Origine.
- **Sorts de soutien** (puissance 0) : désactivés en v1 — bouton grisé, log
  explicite si appelé par la logique.
- **IA ennemie** : jusqu'à `pm` pas gloutons (Meilleur des 4 voisins
  orthogonaux, case praticable et libre, jamais la case du joueur), puis
  attaque si le joueur est à portée. Ennemi encerclé → il « rôde ».
- **Mort** : PV à 0 → `terminer(result)` appelé UNE fois (`actif` garde),
  PA du joueur restaurés pour l'exploration.

### Ce qui est volontairement hors périmètre (limites assumées)

- Pas de XP, pas de butin, pas de persistance des morts.
- Un seul ennemi à la fois (pas de multi-combat, pas de zones de sorts
  effectives : les zones sont décoratives en 1v1).
- Pas de système de Voie : le joueur connaît TOUS les sorts de son Origine
  (cf. question ouverte dans `docs/03_systemes_jeu/20_sorts.md`).
- L'ennemi « se téléporte » case par case pendant sa phase (pas d'animation
  de déplacement dans le monde — le panneau DOM couvre l'écran).

## Le bestiaire (`enemies.ts`)

Trois ennemis **placeholder**, données pures typées (`EnemyDef`) :

| Ennemi | PV | PA | PM | Force | Agilité | Résistances | Attaque |
|---|---|---|---|---|---|---|---|
| Rongeur des Tunnels | 40 | 3 | 3 | 2 | 3 | eau 10 | Morsure (8, neutre, portée 0-1) |
| Flamme Sauvage | 55 | 3 | 2 | 3 | 2 | feu 25 | Éclat de braise (10, feu, portée 0-1) |
| Ombre Rampante | 70 | 4 | 4 | 4 | 4 | tous 10 | Croc de Néant (12, neutre, portée 0-1) |

`createFoeSpawns(...)` place les ennemis sur des cases libres et praticables,
à distance de Manhattan 3-7 du centre, via la rng seedée (déterministe).
Chaque ennemi vivant **occupe sa case** (`occupancy`) : il bloque le passage.
À sa mort, `occupancy.free(x, z)` libère la case.

**Ajouter un ennemi** = une entrée dans `ENEMIES`. Rien d'autre à changer :
le spawn, l'IA et le panneau suivent les données.

## L'UI (`combat_ui.ts` + CSS dans `index.html`)

- Panneau DOM `#combat`, pur HTML/CSS (cohérent avec ADR-005 : l'UI ne passe
  pas par Pixi). **Depuis le 23.12.2026 : une section DANS la bottom bar**
  (entre la barre de sorts et les boutons système ; ordre garanti par des
  règles CSS `order`, le panneau étant le premier enfant du HTML).
- **Panneau restructuré en deux lignes (23.12.2026)** : `ligneInit`
  (bloc esthétique central ⚔️ : deux emplacements d'initiative `.combat-slot`
  séparés par un ornement) puis `ligne2` (phase | distance | « Continuer »).
- **Emplacements d'initiative** : pendant la phase préparée, ce sont des
  placeholders cliquables (« 1ʳᵉ place » / « 2ᵉ place », classe
  `.slot-cliquable`) ; une fois le combat commencé, les **cards** de
  combattants y sont logées selon l'ordre d'initiative. Les noms ne sont pas
  affichés (choix Dofus/BG3 : image seule ; infobulle au survol).
- **Flow « cible » 2 temps** : clic sur un sort de la barre de sorts →
  sélection (lueur dorée `.sort-selectionne`) → clic sur la carte ennemie
  (`.combat-card-cible`) → le sort est lancé sur elle, puis la sélection est
  retirée. Sans sort sélectionné, le clic ennemi affiche un rappel dans le log.
- Cartes de combattants : **emoji portrait seul**, barre de PV fine (5px),
  pips de PA (losanges CSS `rotate(45deg)`, remplis = disponibles) sur la
  carte du joueur.
- Boutons de sorts accentués par élément (`data-element` → bordure gauche
  colorée : feu/air/eau/terre/neutre) ; tooltip natif via `title` :
  effet, coût PA, portée, zone, Voie.
- Toutes les actions passent par le helper privé `agir()` : capture les PV
  avant/après l'action et notifie `deps.onDamage` si des PV ont baissé —
  c'est le SEUL point de sortie du feedback visuel (pas de parsing du log).
- `refresh()` relit `session.etat()` après chaque action : barres de PV en %,
  pips de PA, boutons activés/désactivés selon `peutLancerSort` / `peutFrapper`.
- Log limité à 40 lignes (les plus anciennes décalées).
- rng **dédié par combat** : `mulberry32((0xc0ffee + n*0x9e37) >>> 0)` —
  chaque combat est reproductible et indépendant du RNG de la map.
- La bottom bar **reste visible** pendant le combat : sa section `.bb-combat`
  (boutons Prêt / Frappe / Fin du tour + mini-log scrollable) prend le relais
  des actions ; le bouton « Prêt » est grisé tant qu'aucune place d'initiative
  n'a été choisie (`peutPreter`). Les cases de sorts de la barre restent
  cliquables : elles sélectionnent un sort (flow « cible », voir ci-dessus).
  Le panneau `#combat` montre cartes PV, phase, pips PA, distance,
  « Continuer ».
- `isActive()` est consommé par `main.ts` pour geler le mouvement
  (`setupMovement(player, isFree, blocked)`).

## L'arène (`src/render/arena.ts`)

Scène Pixi **parallèle** à la scène monde (même `app.stage`, autre container
root, `visible=false` par défaut). Elle ne touche jamais aux vues du monde :
ce sont de **nouvelles instances** de sprites (leçon du bug ECS orphelin —
un seul parent possible par vue).

- API : `createArena(app)` → `{ enter(foe), leave(), frappe(cote, degats), isVisible() }`.
- Sol damier « pierre » 9×9 dessiné via `gridToScreen` d'iso.ts ; recentré au
  resize comme la scène monde.
- Combattants symétriques par rapport au centre (joueur à gauche, créature à
  droite, même rangée écran).
- `frappe()` : secousse sinusoïdale 220 ms + burst rouge (cercle Graphics
  scale 1→6, alpha fade) + texte de dégâts `-N` qui monte (rAF autonome,
  indépendant du ticker Pixi).
- `leave()` détruit tous les children (`destroy({children:true})`) avant de
  masquer le root : pas de fuite de textures entre deux combats.
- Le moteur de combat (PV, grille, occupancy) n'est PAS dupliqué : l'arène
  n'est qu'un habillage visuel de la même `CombatSession`.

## Câblage (`main.ts`)

1. Spawn des ennemis après les PNJ (`createFoeSpawns`), entités miniplex avec
   composant `foe`.
2. `baseCombatUi = setupCombatUi({ panel, player, isFree, onDamage, onEnd })` ;
   `onDamage: (cote, degats) => arena.frappe(cote, degats)`.
3. Enveloppe `combatUi: CombatUi` dans `main.ts` : `start(foe)` appelle d'abord
   `arena.enter(...)` puis masque la scène monde (`scene.visible = false`) ;
   `onEnd` fait `arena.leave()` + `scene.visible = true` avant le traitement
   victoire/défaite.
4. `interaction.ts` route le clic sur un ennemi vers `combatUi.start(foe)`
   (seulement si adjacent, comme pour les PNJ).
5. `onEnd` : victoire → l'ennemi est retiré du monde et sa case libérée ;
   défaite → `avatar.pv = avatar.pvMax`.

## Pistes d'évolution (quand on sortira de la tranche)

- Ligne de vue réelle (Bresenham sur la grille) pour les portées ≥ 2.
- Choix de Voie → le joueur ne connaît qu'un sort signature (voir docs/20).
- Effets des sorts de soutien (soin, boost, POD…).
- Multi-combat et zones de sorts effectives.
- Butin / XP / persistance des morts ; respawn seedé.
