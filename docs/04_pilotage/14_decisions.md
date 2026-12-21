# Décisions d'architecture (ADR)

Format léger : contexte → décision → conséquences. Numérotées, on n'efface pas une décision, on la marque comme supplantée.

## ADR-001 — Pas de moteur de jeu

- **Contexte** : besoin d'un RPG isométrique ; Phaser, Pixi "pur", Babylon, etc. étaient candidats.
- **Décision** : pas de moteur de jeu ( Phaser, Excalibur, Godot…). On écrit la grille, le rendu iso, l'input et le tri nous-mêmes.
- **Conséquences** : contrôle total, aucune magie implicite, base de code petite et lisible ; en échange, on écrit nous-mêmes pathfinding, tri, camera… (déjà en cours, roadmap P1+).

## ADR-002 — PixiJS plutôt que Babylon.js / Canvas 2D

- **Contexte** : visuel 3D évoqué au départ, puis pivot vers un Dofus-like en vue isométrique stricte.
- **Décision** : PixiJS 8 (WebGL/WebGPU) pour tout le rendu de la carte et des sprites.
- **Conséquences** : très bon perf pour de la 2D massive (mille sprites animés), API bas niveau sans scènes/cameras à apprendre. La projection 2:1 est une fonction de 5 lignes (`gridToScreen`). Babylon a été écarté : surdimensionné pour de la 2D stricte et impose sa propre philosophie de scènes.
- **Note** : si un jour on veut de la vraie 3D (mode "Diapama" 3D, cutscenes), ce sera une nouvelle décision (ADR-XXX) — possiblement avec Three.js ou Babylon en rendu séparé, la logique ECS étant indépendante du renderer.

## ADR-003 — ECS minimal avec miniplex

- **Contexte** : organiser entités et comportements sans classes rigides.
- **Décision** : miniplex 2 (ECS de ~1 Ko) : les entités sont des dictionnaires de composants, les systèmes des fonctions `(world, dt) => void`.
- **Conséquences** : la logique (movement, hud…) ne dépend pas du rendu ; facile d'ajouter des entités (NPCs, monstres, projectiles) ; testable sans navigateur.

## ADR-004 — Déplacement sur grille, sans moteur physique

- **Contexte** : Dofus se déplace case par case ; un moteur physique (Rapier, matter.js) n'apporte rien à une grille.
- **Décision** : collisions = test de praticabilité sur la grille (`isWalkable`), pas de vélocité continue.
- **Conséquences** : déterminisme garanti (indépendant du framerate), pathfinding trivial (A* sur grille), zéro coût physique.

## ADR-005 — UI en DOM par-dessus le canvas

- **Contexte** : HUD, dialogues, inventaire à construire.
- **Décision** : l'UI est en HTML/CSS classique, superposé au canvas Pixi (`index.html` contient déjà le HUD).
- **Conséquences** : accessibilité, texte net, formulaire gratuits ; le canvas reste la couche "monde". Pas de framework UI pour l'instant (P2+) — à réévaluer si l'UI devient complexe.

## ADR-006 — RNG déterministe (mulberry32)

- **Contexte** : génération de map et (plus tard) combat doivent être reproductibles.
- **Décision** : un seul RNG seedé dans `src/game/rng.ts`, jamais `Math.random()` dans la logique.
- **Conséquences** : maps identiques au même seed, tests reproductibles, sauvegarde du seed possible.

## ADR-007 — Clic-déplacer comme contrôle principal (P1)

- **Contexte** : le contrôle actuel est clavier (ZQSD/WASD/flèches) ; Dofus se joue intégralement à la souris.
- **Décision** : le clic devient le mode de déplacement principal : clic → conversion écran→grille → A* sur la grille → le joueur suit le chemin case par case. Le clavier est conservé en confort/secondaire (utile pour le dev et les tests), sans conflit : un clic en cours de marche remplace simplement la destination.
- **Conséquences** : l'input souris rejoint l'input clavier comme source d'intention de déplacement ; la logique « un pas à la fois » (movement.ts) reste unique — peu importe la source, le système de mouvement est identique ; le pathfinding A* devient la pièce maîtresse de la P1.

## ADR-008 — Combat tour par tour 1v1 : moteur pur + UI DOM (P2)

- **Contexte** : il faut un premier système de combat. Risques : mélanger logique et affichage, ou passer par le monde Pixi pour les animations de duel.
- **Décision** : trois couches strictement séparées — bestiaire en données pures (`enemies.ts`), moteur de combat **pur** (`combat.ts` : aucune référence au DOM ni à Pixi, il retourne des `string[]` de log et modifie les entités réelles), UI DOM (`combat_ui.ts` : panneau HTML/CSS comme le reste de l'UI, ADR-005). Le mouvement est gelé pendant le combat via le prédicat `blocked()` passé à `setupMovement`.
- **Conséquences** : le moteur est testable sans navigateur ; l'équilibrage se fait dans les données ; l'UI reste du DOM simple (pas de framework) ; limite assumée : pas de multi-combat ni d'animations monde pendant la phase ennemie.

## ADR-009 — Système de quêtes maison, data-driven (P2)

- **Contexte** : il faut un cycle « PNJ propose → joueur accepte → objectif → remise au donneur → récompense », avec une vue de dialogue Hades-like et un Journal.
- **Décision** : trois couches calquées sur le combat (ADR-008) — définitions de quêtes en données pures (`game/quests.ts`, table `QUESTS`), modèle de conversation en données pures (`game/conversations.ts`), rendu DOM (`systems/dialogue.ts` overlay plein écran + `systems/journal.ts` panneau à onglets). Le `QuestLog` est une fabrique close avec mutations explicites ; la détection d'objectif est déclenchée par les systèmes de jeu (`progresTuer` depuis le hook victoire, `progresParler` depuis interaction.ts), jamais par l'affichage.
- **Conséquences** : ajouter une quête = une entrée de table ; la sauvegarde dresse un `Record<id, {etat, progression}>` optionnel (rétro-compatible) ; limite assumée : pas de chaînes de quêtes ni de prérequis en v1.