# 16 — Parcours utilisateur (user flows)

## Démarrage

1. Ouvrir le jeu (dev : `npm run dev`, prod : servir `dist/`).
2. **Aucune sauvegarde valide** : l'écran de choix d'**Origine** s'ouvre, puis l'écran de choix de **Voie** (filtre les sorts, docs/22). La partie démarre avec l'avatar computing depuis ces choix.
3. **Sauvegarde valide** : reprise directe (voie, niveau, XP et inventaire restaurés).
4. L'onglet système **🧙 Personnage** (bottom bar) affiche la fiche personnage (Origine, Voie, Niveau, barre XP, PV, PA·PM, stats, sorts) ; la bottom bar affiche aussi orbe de PV, slots rapides, sorts et les autres boutons système.
5. Le joueur apparaît **à sa position sauvegardée** si une sauvegarde valide existe (case praticable et non occupée), sinon au centre de la carte.

## Clic-déplacer (contrôle principal, ADR-007)

- **Clic sur une case libre** : A* calcule le chemin, un marqueur vert pulsant indique la cible, le joueur marche pas à pas le long du chemin.
- **Clic pendant une marche** : remplace la destination (le chemin précédent est abandonné).
- **Clic sur une case occupée/inaccessible** : flash rouge du marqueur, aucun déplacement.
- **Clic hors carte** : ignoré.
- Toute touche directionnelle **annule le chemin** en cours (le clavier reprend la main).

## Parler aux PNJ (conversation Hades-like, docs/24)

- **Clic sur un PNJ déjà adjacent** (distance Manhattan = 1) : un **overlay plein écran** s'ouvre — portrait de l'interlocuteur en face (haut), portrait du joueur au premier plan (bas), boîte de texte centrale.
- **Clic sur un PNJ distant** : le joueur chemine vers la case libre la plus proche du PNJ.
- Avancement : clic n'importe où sur le canvas, Espace, Entrée ou E. Échap ferme.
- **Si une quête est proposée ou à remettre** : des boutons (Accepter / Refuser / Remettre) apparaissent sous la boîte de texte, sur la dernière ligne.

## Quêtes & Journal (docs/24)

- **Accepter** une quête (bouton dans la conversation) → toast + sauvegarde immédiate ; la quête apparaît dans le Journal (onglet Quêtes, badge « active »).
- **Objectif « tuer »** : chaque victoire de combat progresse les quêtes concernées (toast « Objectif atteint ») ; l'état passe à « a_rendre ».
- **Objectif « parler »** : le simple fait de parler au PNJ visé remplit l'objectif.
- **Rendre la quête** : retourner voir le donneur → bouton « Remettre » → récompenses (XP, éventuel butin, montée de niveau éventuelle) → quête « terminee ».
- **Journal** : bouton 📜 de la barre inférieure → panneau modal à deux onglets (**Quêtes** / **Informations**, cette dernière vide pour l'instant). Fermeture : Échap, clic sur le voile ou bouton ✕.
- Les quêtes sont **sauvegardées** et remises à zéro par « Nouvelle partie ».

## Combat (P2, docs/21)

- **Clic sur un ennemi adjacent** (distance Manhattan = 1) : le panneau de combat DOM s'ouvre, le mouvement est gelé tant qu'il est visible.
- **Boutons sorts** : un par sort de l'Origine du joueur, grisé si PA insuffisants ou cible hors portée (distance de Manhattan).
- **Frappe** : toujours disponible (1 PA, portée 0-1, neutre).
- **Fin du tour** : phase ennemie (pas glouton + attaque), puis le joueur retrouve ses PA.
- **Initiative 50/50** (rng seedée) : si l'ennemi la gagne, il joue avant le joueur.
- **Victoire** : l'ennemi disparaît et sa case est libérée ; **défaite** : le joueur est remis à PV max. Bouton « Continuer » pour fermer le panneau.
- **Victoire = progression** (docs/22) : toasts « +X XP », trophée ajouté à l'inventaire, montée de niveau éventuelle (PV/PM/PA restaurés), puis **sauvegarde immédiate** de l'état (voie/niveau/XP/inventaire).
- Les ennemis vivants **occupent leur case** : ils bloquent le passage comme les PNJ.

## Clavier (confort)

- **ZQSD / WASD / flèches** : un appui = un pas vers l'une des 4 directions iso (↖ ↗ ↙ ↘).
- Maintien de touche = pas enchaînés au rythme de `MOVE_DURATION` (0,16 s), un pas terminé → pas suivant possible.
- Rocheer ou hors carte : le pas est refusé (la touche peut rester enfoncée, le pas sera retenté à la frame suivante).

## Feedback visuel

- Le sprite du joueur est ancré aux pieds et interpolé (smoothstep) entre deux tuiles.
- Le tri en profondeur masque correctement le joueur derrière/derrière les rochers selon sa position.
- La fiche personnage ne se met à jour que lorsque sa signature change (pas de re-render inutile).

## Sauvegarde

- **Automatique** : à chaque changement de case, `seed + position` est écrit dans `localStorage` (clé `tsquest:save:v1`).
- Champs de progression (docs/22) : `voie`, `niveau`, `xp`, `inventaire` — optionnels et validés au chargement, donc rétro-compatibles avec les vieilles sauvegardes.
- Rechargement de la page = reprise exacte (même seed ⇒ même carte).
- **« Nouvelle partie »** (bouton haut droite) : efface la sauvegarde, relance le tunnel Origine → Voie, referme les dialogues, **réinitialise les quêtes**.

## Flows futurs (roadmap)

| Flow | Roadmap | Dépendances |
|---|---|---|
| Clic-déplacer + pathfinding A* | P1 ✅ | — |
| Dialogue NPC | P1 ✅ | — |
| Combat tour par tour 1v1 | P2 ✅ (docs/21) | Ligne de vue, multi-combat = futurs |
| Voie + XP/progression/butin | P2 ✅ (docs/22) | Multi-voies en cours de partie = futur |
| Quêtes + dialogue Hades + Journal | P2 ✅ (docs/24) | Chaînes de quêtes, prérequis = futurs |
| Multi-maps + transitions | P2 | Registre de maps |