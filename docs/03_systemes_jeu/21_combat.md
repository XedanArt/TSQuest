# 21 — Combat tour par tour 1v1 (P2, étape 3)

Le cœur du RPG : un moteur de combat **pur** (aucun DOM, aucun Pixi), piloté par
une interface DOM. Cette page explique le modèle, le flux, les règles et les limites
assumées de la tranche.

## Le principe en une phrase

Cliquer sur un ennemi **adjacent** prépare un duel 1v1 : pendant la phase
« préparée », le joueur choisit sa **place d'initiative** (1ʳᵉ ou 2ⁿᵈ place,
style Dofus) dans le bloc central ⚔️ de la bottom bar, se **replace librement
sur la carte** (mouvement gratuit en préparation) ; le combat ne démarre
qu'au clic sur « Prêt ». Ensuite le joueur dépense ses PA (sort sélectionné
dans la barre de sorts → clic sur la carte ennemie pour cibler, + Frappe) et
ses **PM pour se déplacer** (chaque pas coûtant 1 PM), avec obligation de
**ligne de vue** vers la cible ; l'ennemi joue (pas glouton + attaque), et
ainsi de suite jusqu'à la mort de l'un des deux. Tout se passe **sur la map
d'exploration** (plus de scène d'arène dédiée).

> ⚔️ **Où combat-on ?** Les créatures ne peuplent que les **zones de combat**
> (`combat: true` dans `maps.ts` — actuellement la **Caverne**) ; la Plaine est
> une zone **paisible** (aucun combat possible, PNJ uniquement). Le gating est
> fait par la nature de la zone (`zone.combat`), pas par son id — toute future
> zone marquée `combat: true` recevra automatiquement son bestiaire.

## Les trois fichiers

| Fichier | Rôle | Règle |
|---|---|---|
| `src/game/enemies.ts` | Bestiaire : définitions des ennemis + placement des spawns | **données pures uniquement** (comme `npcs.ts`, `origines.ts`) |
| `src/game/combat.ts` | Moteur de combat : session, sorts, Frappe, IA ennemie | **logique pure** : aucun DOM, aucun Pixi |
| `src/systems/combat_ui.ts` | Contrat `CombatUi` + panneau DOM `#combat` (réduit informatif) | lecture seule de la session : il appelle le moteur puis relit `etat()` |
| `src/game/los.ts` | Ligne de vue : tracé de Bresenham symétrique (`ligneDeVue`) | **logique pure** : aucune dépendance au DOM ou à Pixi |

Le moteur modifie **directement les entités réelles** : `player.avatar.pv/pa`
et `foe.foe.pv`. Les entités restent la source de vérité — pas de copie
d'état à resynchroniser.

## Flux complet

```
clic sur ennemi adjacent (interaction.ts)
        │   ← en phase préparée, les clics au sol restent autorisés
        ▼
combat_ui.start(foe)          ← phase « préparée », actif = true
        │                        (slots cliquables : choisir 1ʳᵉ/2ⁿᵈ place)
        │                        (clic au sol → déplacement GRATUIT)
        ▼
bouton « Prêt » (bottom bar)  ← activé seulement après un choix de place
        │                        session.demarrer(joueurEnPremier)
        ▼
  ┌─────┴───────────── tour du joueur ────────────────┐
  │  clic au sol → pas vers case voisine : -1 PM      │
  │  (hook `autoriserPas` de movement.ts → `depenserPM`) │
  │  sort cliqué (barre de sorts) → sélection          │
  │  clic carte ennemi → lance le sort (LOS requis)   │
  │  Frappe (1 PA, portée 0-1, neutre, LOS)           │
  │  Fin du tour → phase ennemie → PA restaurés       │
  └─────┬──────────────────────────────────────────────┘
        │ pv ≤ 0 d'un côté → terminer(result)
        ▼
onEnd(result, foe)  (main.ts) : victoire → l'ennemi meurt (case libérée)
                                 défaite   → joueur remis à PV max, PM restaurés
        │
        ▼
bouton « Continuer » → panneau fermé, actif = false
```

## Le moteur (`combat.ts`)

### API

```ts
startCombat(opts: CombatOptions): CombatSession
// opts : player, foe, isFree, rng, onEnd, estObstacle?
// session : isActive(), aCommence(), estFinie(), demarrer(joueurEnPremier),
//           peutLancerSort(), peutFrapper(), lancerSort(), frappe(),
//           depenserPM(), finDuTour(), etat()
// etat() : expose aussi pmJoueur / pmMaxJoueur (pips ambres dans l'UI)
```

Chaque action retourne un `string[]` de **lignes de log** : le moteur ne sait
pas afficher, c'est l'UI qui fait `logLigne(...)` pour chaque ligne.

### Règles de la tranche

- **Portée = distance de Manhattan** + **ligne de vue** (Bresenham symétrique
  via `los.ts` / `ligneDeVue`) : une cible non adjacente cachée derrière un
  obstacle infranchissable est hors de vue ; `attaquer()` retourne une ligne de
  log explicite et `peutLancerSort()` grise le sort. ⚠️ v1 : les seuls
  obstacles reconnus sont les **cases infranchissables de la carte** — ni les
  PNJ, ni les autres ennemis ne bloquent la vue.
- **PA du joueur** : chaque sort/Frappe coûte `coutPA` PA ; « Fin du tour »
  restaure `pa = paMax`. Le joueur ne peut donc jamais dépenser ses PA en
  exploration (ils sont restaurés à la fin de chaque tour ET à `terminer()`).
- **PM du joueur** : en phase préparée, chaque pas est **gratuit**
  (`depenserPM()` retourne toujours true tant que `combatStarted` est faux) ;
  une fois le combat lancé, chaque pas consenti décompte 1 PM et `pmJoueur` est
  restauré en fin de tour et à `terminer()`. Le pas est refusé quand les PM
  sont épuisés → le chemin en cours est abandonné (hook `autoriserPas` de
  `movement.ts`).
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
  de pas dans le monde — ses pas sont visibles en saccades, l'IA joue en une
  seule fois).

## Le bestiaire (`enemies.ts`)

Trois ennemis **placeholder**, données pures typées (`EnemyDef`) :

| Ennemi | PV | PA | PM | Force | Agilité | Résistances | Attaque |
|---|---|---|---|---|---|---|---|
| Rongeur des Tunnels | 40 | 3 | 3 | 2 | 3 | eau 10 | Morsure (8, neutre, portée 0-1) |
| Flamme Sauvage | 55 | 3 | 2 | 3 | 2 | feu 25 | Éclat de braise (10, feu, portée 0-1) |
| Ombre Rampante | 70 | 4 | 4 | 4 | 4 | tous 10 | Croc de Néant (12, neutre, portée 0-1) |

`createFoeSpawns(...)` place les ennemis sur des cases libres et praticables,
via la rng seedée (déterministe). Ils sont spawnés sur la **caverne** (zone de
combat) ; le prédicat « case libre » (`isFreeCaverne`) exclut notamment le
portail et la case d'arrivée de cette zone, pour qu'aucune créature ne les
bloque.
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
- `isActive()` / `estFinie()` sont consommés par `main.ts` : le mouvement
  n'est gelé qu'une fois le combat TERMINÉ ; pendant le combat, chaque pas
  passe par `depenserPM()` (hook `autoriserPas` de `movement.ts`).

## L'arène (`src/render/arena.ts`) — désactivée mais conservée

⚠️ **Depuis le chantier « positionnement tactique » (23.12.2026), l'arène
n'est plus importée par `main.ts`** : le combat se déroule désormais sur la
map d'exploration (placement du joueur par clics, mouvements payants en PM,
flash rouge de case via `marker.api.flash` pour les dégâts). Le fichier reste
sur disque pour une éventuelle revalidation (donjon salle par salle, voir
« pistes d'évolution »).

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

1. Spawn des ennemis sur la **caverne** (`createFoeSpawns(mapCaverne,
   occupancyCaverne, isFreeCaverne, ...)`), entités miniplex avec composant
   `foe` ; leurs vues Pixi sont attachées au conteneur `sceneCaverne`.
2. `baseCombatUi = setupCombatUi({ panel, player, isFree, onDamage, onEnd,
   estObstacle })` ; `estObstacle: (x, z) => !isWalkable(map, x, z)` (la
   source de la LOS) ; `onDamage` déclenche un **flash rouge de case**
   (`marker.api.flash`) sur la case de l'ennemi engagé (`ennemiEngage`) ou sur
   le joueur.
3. Enveloppe `combatUi: CombatUi` : `start(foe)` mémorise simplement la
   créature engagée puis relaie ; `onEnd` remet `ennemiEngage = null`.
4. `interaction.ts` route le clic sur un ennemi vers `combatUi.start(foe)` ;
   en phase préparée (`combat.aCommence()` faux) les clics au sol restent
   autorisés → **placement tactique gratuit** avant « Prêt ».
5. Hook de mouvement : `setupMovement(player, isFree,
   () => combatUi.isActive() && combatUi.estFinie(), peutFaireUnPas)` — le
   mouvement n'est gelé qu'une fois le combat TERMINÉ ; chaque pas pendant le
   combat passe par `peutFaireUnPas` → `combatUi.depenserPM()`.
6. `onEnd` : victoire → l'ennemi est retiré du monde et sa case libérée ;
   défaite → `avatar.pv = avatar.pvMax`, PM restaurés via `terminer()`, et le
   joueur est replacé sur la **case d'arrivée de la zone courante** (plus le
   centre, qui en caverne correspond au portail → téléportation en plaine).
7. `systemPortails` : inactif pendant un combat (`if (combatUi.isActive())
   return;`) — le positionnement tactique a la main sur les portails.

## Pistes d'évolution (quand on sortira de la tranche)

- Élargir la LOS v1 : occultation par les PNJ/ennemis, portées diagonales, obstructions partielles.
- Choix de Voie → le joueur ne connaît qu'un sort signature (voir docs/20).
- Effets des sorts de soutien (soin, boost, POD…).
- Multi-combat et zones de sorts effectives.
- Butin / XP / persistance des morts ; respawn seedé.

## Finalisation automatique (correction « le combat ne se termine pas »)

**Symptôme corrigé** : une fois le mob K.O., le joueur restait bloqué
impossible d'avancer tant qu'il ne cliclait pas « Continuer » (mouvement
gelé par le hook `isActive() && estFinie()`).

**Correction** (`src/systems/combat_ui.ts`) : dès que `fin` est déclaré
(victoire OU défaite), un timer de **1500 ms** appelle automatiquement
`terminerAffichage()` — le monstre disparaît, le joueur retrouve l'état
hors-combat sans aucune intervention. Le bouton « Continuer » reste
affiché pendant ce délai pour finaliser immédiatement si envie. Le timer
est annulé à chaque `start()` et à chaque finalisation (pas de doublon).

Le gel de mouvement ne dure donc plus que ce court délai de lecture, puis
devient permissif mécaniquement (`isActive()` false).
