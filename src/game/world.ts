/**
 * Monde ECS : création du monde miniplex et du joueur.
 * miniplex est une minuscule bibliothèque ECS : un ensemble d'entités
 * + un utilitaire `where()` pour filtrer par composants.
 */
import { World } from "miniplex";
import { GRID_HEIGHT, GRID_WIDTH } from "./config";
import type { Components, Entity, GridPos } from "./types";

export type GameWorld = World<Entity>;

/** Signature commune à tous les systèmes : exécutés une fois par frame. */
export type System = (world: GameWorld, dt: number) => void;

/** Un joueur est une entité qui possède au minimum une `grid`. */
export type PlayerEntity = Components & { grid: GridPos };

/** Type guard : permet à TypeScript de narrowed le type dans les systèmes. */
export function isPlayer(e: Entity): e is PlayerEntity {
  return e.grid !== undefined;
}

export function createWorld(): GameWorld {
  return new World<Entity>();
}

/**
 * Crée le joueur au centre de la grille (zone garantie vide par createTileMap).
 * La référence est conservée par les systèmes concernés : inutile de
 * rechercher l'entité à chaque frame.
 */
export function createPlayer(): PlayerEntity {
  return {
    grid: { x: Math.floor(GRID_WIDTH / 2), z: Math.floor(GRID_HEIGHT / 2) },
  };
}