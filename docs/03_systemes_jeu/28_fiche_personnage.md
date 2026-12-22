# 28 — Fiche Personnage (onglet système 🧙)

> Créée le 22.12.2026. Remplace l'ancien HUD hors combat (`#hud`, haut gauche, supprimé).

## Rôle

L'équivalent côté **personnage** de ce que l'Inventaire est côté **objets** : un panneau modal au dimensionnement **fixe** (`--panneau-largeur` / `--panneau-hauteur`, châssis `.fiche-panel sac-panel` partagé), ouvert par le **premier bouton** de la bottom bar (🧙, placeholder emoji en attendant les vrais assets). Fermeture : Échap, ✕ de l'en-tête ou clic hors du panneau (voile), exactement comme les autres panneaux.

Code : `src/systems/fiche_personnage.ts` (`setupFichePersonnage(container, getAvatar)` → `{ api, system }`, même pattern de `System` que le reste).

## Volet gauche — équipement (lecture seule)

- **Silhouette CSS** (`.silhouette`, `.sil-forme sil-tete/torse/jambes`) : décor pour situer les emplacements sur le corps.
- **8 carrés d'emplacements** (`SLOTS` de `src/game/equipment.ts`) posés sur la silhouette, avec l'icône de l'objet équipé si présent.
- **Volontairement non cliquables** (pas de classe `clicable`, pas d'écouteur clic) : on ne peut **ni équiper ni retirer** depuis ici — c'est le rôle de l'Inventaire. Ce volet est purement informatif.
- Tooltips informatifs par slot (via `tooltipBonusItem` exporté par `character_sheet.ts`).
- **Bloc stats** : les 4 stats avec bonus d'équipement (`+X` dorés), résilience, et le poids équipé dans un encadré (`.sac-encadre`).

## Volet droit — caractéristiques & informations

Encadré (`.sac-encadre`) avec :
- **Origine** (`getOrigine`) et **Voie** (`nomDeVoie`).
- **Niveau**, barre **XP** (`.fiche-barre-xp`, seuil via `xpNeededForLevel`).
- Barre **PV** (`.fiche-barre`), puis ligne **PA · PM**.

Sections suivantes :
- **Sorts connus** (`sortsDeJoueur(origineId, voieId)` : nom, coût PA, tooltip = effet).
- **À venir** : 2 lignes réservées (Hauts faits / Autres informations).

## Classes CSS génériques (index.html)

Le panneau introduit des classes **génériques** réutilisables par tout futur panneau d'information :
`.fiche-ligne` (ligne label → valeur), `.fiche-label`, `.fiche-valeur`, `.fiche-barre`, `.fiche-barre-remplissage`, `.fiche-barre-xp`, `.fiche-separateur`, `.fiche-liste`.

Elles remplacent les anciennes classes `#hud .hud-*` (CSS retiré en même temps que `src/systems/hud.ts`).

## Cas limites

- `player.avatar` peut être `undefined` **avant le choix d'Origine/Voie** : le panneau affiche alors un message `fiche-vide` (« Aucun personnage en cours… »).
- Sauvegarde : non concernée (tout lecture seule, aucune mutation d'état).

## Étends futurs

- Vraie icône par Origine (placeholder 🧙 actuellement).
- Remplir les sections « Hauts faits » / « Autres informations ».
- Eventuellement un aperçu du portrait animé.