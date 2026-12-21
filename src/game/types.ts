/**
 * Types de la couche « jeu » : composants ECS et entités.
 *
 * Rappel ECS (Entity-Component-System) :
 * - une entité n'est rien de plus qu'un sac de composants ;
 * - les composants sont des données pures (pas de méthodes, pas de rendu) ;
 * - les systèmes (src/systems) lisent et écrivent ces données à chaque frame.
 */
import type { EnemyDef } from "./enemies";
import type { AvatarState } from "./stats";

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
  /**
   * Chemin de cases à parcourir (clic-déplacer, via A*).
   * `movement.ts` le consomme un pas à la fois ; une touche directionnelle
   * l'annule (le clavier reprend la main). Une case vide = arrivé.
   */
  path?: GridPos[];
  /** Pont vers le rendu : l'objet visuel, opaque pour la logique (voir src/render). */
  view?: { object: unknown };
  /**
   * Stats de l'avatar (P2) : présent uniquement sur le joueur.
   * Données pures calculées depuis l'Origine (voir src/game/stats.ts).
   */
  avatar?: AvatarState;
  /**
   * État d'un ennemi (P2 combat) : présent uniquement sur les entités foe.
   * `def` = données statiques du bestiaire ; `pv` = points de vie courants.
   */
  foe?: { def: EnemyDef; pv: number };
}

/** Une entité du jeu est simplement un objet « Components ». */
export type Entity = Components;