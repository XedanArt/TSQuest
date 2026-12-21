# 16 — Parcours utilisateur (user flows)

## Démarrage

1. Ouvrir le jeu (dev : `npm run dev`, prod : servir `dist/`).
2. Le HUD (haut gauche) affiche la position grille du joueur ; le hint (bas) rappelle les commandes.
3. Le joueur apparaît **à sa position sauvegardée** si une sauvegarde valide existe (case praticable et non occupée), sinon au centre de la carte.

## Clic-déplacer (contrôle principal, ADR-007)

- **Clic sur une case libre** : A* calcule le chemin, un marqueur vert pulsant indique la cible, le joueur marche pas à pas le long du chemin.
- **Clic pendant une marche** : remplace la destination (le chemin précédent est abandonné).
- **Clic sur une case occupée/inaccessible** : flash rouge du marqueur, aucun déplacement.
- **Clic hors carte** : ignoré.
- Toute touche directionnelle **annule le chemin** en cours (le clavier reprend la main).

## Parler aux PNJ

- **Clic sur un PNJ déjà adjacent** (distance Manhattan = 1) : sa boîte de dialogue s'ouvre.
- **Clic sur un PNJ distant** : le joueur chemine vers la case libre la plus proche du PNJ.
- Avancement : clic n'importe où sur le canvas, Espace, Entrée ou E. Échap ferme.

## Clavier (confort)

- **ZQSD / WASD / flèches** : un appui = un pas vers l'une des 4 directions iso (↖ ↗ ↙ ↘).
- Maintien de touche = pas enchaînés au rythme de `MOVE_DURATION` (0,16 s), un pas terminé → pas suivant possible.
- Rocheer ou hors carte : le pas est refusé (la touche peut rester enfoncée, le pas sera retenté à la frame suivante).

## Feedback visuel

- Le sprite du joueur est ancré aux pieds et interpolé (smoothstep) entre deux tuiles.
- Le tri en profondeur masque correctement le joueur derrière/derrière les rochers selon sa position.
- Le HUD ne se met à jour que lorsque la case change (pas de re-render inutile).

## Sauvegarde

- **Automatique** : à chaque changement de case, `seed + position` est écrit dans `localStorage` (clé `tsquest:save:v1`).
- Rechargement de la page = reprise exacte (même seed ⇒ même carte).
- **« Nouvelle partie »** (bouton haut droite) : efface la sauvegarde, replace le joueur au centre, referme les dialogues.

## Flows futurs (roadmap)

| Flow | Roadmap | Dépendances |
|---|---|---|
| Clic-déplacer + pathfinding A* | P1 ✅ | — |
| Dialogue NPC | P1 ✅ | — |
| Combat tour par tour | P2 | Stats, initiative, portée/ligne de vue |
| Multi-maps + transitions | P2 | Registre de maps |