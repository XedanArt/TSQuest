# 26 — Mini map (vue de dessus de la carte)

> Ajoutée le 22.12.2026. Placée tout à droite de la bottom bar, volontairement **plus haute qu'elle** (elle déborde vers le haut, comme prévu par le demandeur).

## Ce que c'est

Une vue de dessus simplifiée de la carte de la map principale, affichée dans le coin inférieur droit de l'écran, dans la bottom bar. Contenu :

- **Sol praticable** (fond sombre) vs **rochers** (plus clair) — lus depuis `map.walkable` (couche données pure) ;
- **PNJ** : points or ;
- **Créatures** : points rouge (disparaissent à leur mort) ;
- **Joueur** : point vert.

## Technique

Aucune dépendance de rendu : un simple `<canvas>` de **18×18 pixels logiques** (1 pixel = 1 tuile, cf. `GRID_WIDTH`/`GRID_HEIGHT`), **agrandi par le CSS** avec `image-rendering: pixelated` pour rester net. Le CSS fixe la taille d'affichage : `--bb-case` et `--bb-gap` (mêmes variables que les cases de la barre) → la mini map mesure `4 cases + 3 gaps` de côté, soit plus haut que la barre (126px) — c'est voulu, elle déborde vers le haut (`align-self: flex-end`).

- **Calque statique** (sol + rochers) dessiné **une seule fois** dans un canvas hors écran, puis recopié tel quel (`drawImage`) à chaque rafraîchissement.
- **Dédup par signature** comme tous les systèmes de la barre : le canvas n'est repeint que lorsque la position du joueur ou les positions des créatures vivantes changent — jamais à chaque frame.
- **Masquée pendant un combat** : elle vit dans `#bottom-bar`, donc la classe `.cache` la masque avec le reste.

## Où est le code ?

| Élément | Fichier |
|---|---|
| Construction du DOM + logique de dessin | `src/systems/minimap.ts` |
| CSS (`.bb-minimap`) | `<head>` de `index.html` (convention : tout le CSS y vit) |
| Câblage (ajout au tableau `systems`, après bottom-bar) | `src/main.ts` |

## Pattern suivi

Même pattern que les autres systèmes : `setupMinimap(player, map, el)` construit le DOM une fois et retourne un `System` ajouté au tableau `systems` de `main.ts`.

## Étends futurs (proposés, non implémentés)

- Clic sur la mini map → déplacement ou mise en évidence d'une cible (nécessiterait un mapping pixel→tuile inverse).
- Brouillard (« fog of war ») : ne révéler que les tuiles visitées / à portée du joueur.
- Rotation/centrage sur le joueur si les maps grossissent.
- Points colorés par type de créature, taille variable selon l'importance.