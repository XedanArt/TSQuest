/**
 * Système de déplacement — logique pure (aucun DOM, aucun rendu).
 *
 * Principe « Dofus-like » : le personnage se déplace de case en case.
 * - une touche pressée déclenche un pas vers la case voisine si elle est
 *   praticable ;
 * - tant que la touche reste enfoncée, les pas s'enchaînent ;
 * - la progression de l'animation est stockée dans l'entité
 *   (`moveProgress`, de 0 à 1) ; le système de rendu s'en sert pour
 *   interpoler visuellement.
 */
import { MOVE_DURATION } from "../game/config";
import type { TileMap } from "../game/map";
import { isWalkable } from "../game/map";
import type { PlayerEntity, System } from "../game/world";
import { isDown } from "../input/keyboard";

/**
 * Mapping touches → directions de la grille.
 * En vue isométrique, les 4 axes de la grille correspondent visuellement
 * aux 4 directions diagonales de l'écran (↖ ↗ ↙ ↘) : c'est exactement
 * le comportement d'un jeu type Dofus.
 */
const DIR_N = { x: -1, z: 0 } as const; // ↖
const DIR_E = { x: 0, z: -1 } as const; // ↗
const DIR_S = { x: 1, z: 0 } as const; // ↘
const DIR_W = { x: 0, z: 1 } as const; // ↙

const KEY_TO_DIR: Record<string, { x: number; z: number }> = {
  KeyW: DIR_N,
  KeyZ: DIR_N,
  ArrowUp: DIR_N,
  KeyS: DIR_S,
  ArrowDown: DIR_S,
  KeyA: DIR_W,
  KeyQ: DIR_W,
  ArrowLeft: DIR_W,
  KeyD: DIR_E,
  ArrowRight: DIR_E,
};

/** Retourne la direction demandée par le joueur, ou undefined. */
function readDirection(): { x: number; z: number } | undefined {
  for (const code of Object.keys(KEY_TO_DIR)) {
    if (isDown(code)) return KEY_TO_DIR[code];
  }
  return undefined;
}

export function setupMovement(map: TileMap, player: PlayerEntity): System {
  return (world, dt) => {
    void world; // réservé aux futurs systèmes (collisions entre entités, etc.)

    // 1. Progression de l'animation de pas en cours.
    if (player.moveTarget !== undefined && player.moveProgress !== undefined) {
      player.moveProgress = Math.min(1, player.moveProgress + dt / MOVE_DURATION);
      if (player.moveProgress >= 1) {
        // Pas terminé : la nouvelle tuile devient la position logique.
        player.grid = { ...player.moveTarget };
        player.moveTarget = undefined;
        player.moveProgress = undefined;
      }
    }

    // 2. Un nouveau pas ne peut démarrer que si le personnage est immobile.
    if (player.moveTarget !== undefined) return;

    const dir = readDirection();
    if (dir === undefined) return;

    const nx = player.grid.x + dir.x;
    const nz = player.grid.z + dir.z;
    if (isWalkable(map, nx, nz)) {
      player.moveTarget = { x: nx, z: nz };
      player.moveProgress = 0;
    }
  };
}