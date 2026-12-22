# 30 — Vision : descente d'un donjon (idées futures)

> 📌 Document de **vision** — aucune ligne de code derrière, pour l'instant. Noté le 22.12.2026 pour ne pas perdre l'idée. À reprendre quand le multimap et les portails seront stabilisés.

## L'idée

Un jeu du type **« descente dans les profondeurs d'un donjon »** : le joueur progresse **salle par salle, étage par étage**, en descendant. Le donjon n'est pas un couloir linéaire mais un **graphique de salles** :

- Certaines salles sont plus grandes que d'autres (arènes, halles, plazas).
- On peut y croiser des **points de vie** : village, ville, auberge (repos, marchands, quêtes).
- Des **croisements décisifs** : bifurcations où le joueur choisit sa branche de descente, impliquant une **arborescence d'étages complexe** (type Slay the Spire map, ou descente type Rogue/Dofus dungeons).

## Ce que ça implique technologiquement (préparation déjà en place)

| Besoin | Existant ? | Note |
|---|---|---|
| Multimaps + transitions | ✅ v1 (portails, `mapId`, docs/27) | Le donjon serait un vaste réseau de `mapId` reliés par portails/pièges/escaliers. |
| Coordonnées globales ↔ locales | ⏳ noté comme évolution future | Devient **nécessaire** : minimap globale du donjon, sauvegarde « où suis-je dans l'arbre ». |
| Génération procédurale (variété) | ⏳ à concevoir | Seed actuelle suffit pour dériver une génération d'étages (formes de salles, placements, loot) — cohérent avec le déterminisme déjà en place. |
| Graphe d'étages (arborescence) | ❌ nouveau | Table de connexion étage→étages (graphe orienté), pas seulement une pile linéaire. |
| Village/hub entre deux étages | ❌ nouveau | Une « map-hub » avec NPCs services (marchand, auberge) = réutilise le système de dialogues/quêtes. |

## Questions à trancher avant de coder

1. **Descente uniquement, ou aller-retour possible ?** (retour = on garde l'arborescence comme réseau, plus simple conceptuellement avec le multimap existant).
2. **Donjon généré (seed) ou designed à la main ?** Le déterminisme de la seed actuelle pousse vers du procédural ; un village serait sans doute designed.
3. **Profondeur = difficulté scalaire ?** (stats ennemies, loot, palette de la minimap par étage).
4. ** Mort / rogue-like ou save classique ?** Le projet a déjà une sauvegarde `localStorage` ; un donjon « descente » pourrait vouloir une sauvegarde par étage.

## Première marche (quand on l'attaquera)

1. Modéliser le graphe d'étages en données (`game/donjon.ts` : étages, connexions, type de salle).
2. Générer 3–5 étages depuis une seed (formes variées, salle-hub au milieu).
3. Portails descendants entre étages + minimap dédiée par étage (réutilise docs/26/27).
