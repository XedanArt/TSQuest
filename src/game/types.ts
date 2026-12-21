/**
 * Types de la couche « jeu » : composants ECS et entités.
 *
 * Rappel ECS (Entity-Component-System) :
 * - une entité n'est rien de plus qu'un sac de composants ;
 * - les composants sont des données pures (pas de méthodes, pas de rendu) ;
 * - les systèmes (src/systems) lisent et écrivent ces données à chaque frame.
 */

/** Position sur la grille. Coordonnées logiques : pas de flottants ici. */
export interface GridPos {
  x: number;
  z: number;
}

/** Ensemble des composants disponibles. Une entité = un sous-ensemble de ceux-ci. */
export interface Components {
  /** Tuile occupée par l'entité (toujours présent pour un personnage). */
  grid?: GridPos;
  /** Tuile visée pendant un déplacement ; sa présence = animation en cours. */
  moveTarget?: GridPos;
  /** Progression de l'animation de déplacement, de 0 à 1. */
  moveProgress?: number;
  /** Pont vers le rendu : l'objet visuel, opaque pour la logique (voir src/render). */
  view?: { object: unknown };
}

/** Une entité du jeu est simplement un objet « Components ». */
export type Entity = Components;