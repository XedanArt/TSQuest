# 16 — Parcours utilisateur (user flows)

## Démarrage

1. Ouvir le jeu (dev : `npm run dev`, prod : servir `dist/`).
2. Le HUD (haut gauche) affiche la position grille du joueur ; le hint (bas) rappelle les touches.
3. Le joueur apparaît au centre de la carte, sur une case garantie praticable.

## Déplacement

- **ZQSD / WASD / flèches** : un appui = un pas vers l'une des 4 directions iso (↖ ↗ ↙ ↘).
- Maintien de touche = pas enchaînés au rythme de `MOVE_DURATION` (0,16 s), un pas terminé → pas suivant possible.
- Rocheer ou hors carte : le pas est refusé (la touche peut rester enfoncée, le pas sera retenté à la frame suivante).

## Feedback visuel

- Le sprite du joueur est ancré aux pieds et interpolé (smoothstep) entre deux tuiles.
- Le tri en profondeur masque correctement le joueur derrière/derrière les rochers selon sa position.
- Le HUD ne se met à jour que lorsque la case change (pas de re-render inutile).

## Flows futurs (roadmap)

| Flow | Roadmap | Dépendances |
|---|---|---|
| Clic-déplacer + pathfinding A* | P1 | TileMap existante |
| Dialogue NPC | P1 | Entités NPC (ECS), UI DOM |
| Combat tour par tour | P2 | Stats, initiative, portée/ligne de vue |
| Multi-maps + transitions | P2 | Registre de maps |