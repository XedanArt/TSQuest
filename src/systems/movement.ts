/**
 * Système de déplacement — logique pure (aucun DOM, aucun rendu).
 *
 * Principe « Dofus-like » : le personnage se déplace de case en case.
 * DEUX sources d'ordre, UN SEUL canal de mouvement :
 * - le clavier (confort) déclenche un pas vers la case voisine ;
 * - le clic (principal, ADR-007) écrit un chemin dans `path` (via A*) ;
 * - une touche directionnelle annule le chemin en cours : le clavier
 *   reprend toujours la main.
 * La progression de l'animation est stockée dans l'entité
 * (`moveProgress`, de 0 à 1) ; le système de rendu s'en sert pour
 * interpoler visuellement.
 *
 * Hook `autoriserPas` : appelé juste avant de démarrer chaque pas ; s'il
 * retourne false, le pas est refusé (clic → chemin abandonné, clavier → pas
 * ignoré). Utilisé pour décompter les PM du tour de combat.
 */
import { MOVE_DURATION } from "../game/config";
import type { IsFree } from "../game/pathfinding";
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

export function setupMovement(
  player: PlayerEntity,
  isFree: IsFree,
  blocked?: () => boolean,
  autoriserPas?: () => boolean,
): System {
  return (world, dt) => {
    void world; // réservé aux futurs systèmes (collisions entre entités, etc.)

    // 0. Interface modale active (combat, etc.) : on gèle tout mouvement
    //    et on vide l'état de déplacement pour éviter toute course.
    if (blocked !== undefined && blocked()) {
      player.moveTarget = undefined;
      player.moveProgress = undefined;
      player.path = undefined;
      return;
    }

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

    // 2. Une touche directionnelle annule un chemin clic et donne la main
    //    au clavier (le clic n'est plus « prioritaire »).
    const dir = readDirection();
    if (dir !== undefined && player.path !== undefined) {
      player.path = undefined;
    }

    // 3. Un nouveau pas ne peut démarrer que si le personnage est immobile.
    if (player.moveTarget !== undefined) return;

    // 4. Consommation du chemin (clic-déplacer) : un pas par frame, au même
    //    rythme que le clavier. Si une case du chemin devient inopinément
    //    bloquée (futurs obstacles dynamiques), on abandonne le chemin.
    if (player.path !== undefined) {
      const next = player.path.length > 0 ? player.path[0] : undefined;
      if (next === undefined) {
        player.path = undefined; // chemin vidé : arrivé à destination
        return;
      }
      player.path.shift();
      if (isFree(next.x, next.z)) {
        // Dernier garde-fou avant de démarrer le pas (PM en combat) : un refus
        // abandonne le chemin en cours.
        if (autoriserPas !== undefined && !autoriserPas()) {
          player.path = undefined;
          return;
        }
        player.moveTarget = { ...next };
        player.moveProgress = 0;
      } else {
        player.path = undefined;
      }
      return;
    }

    // 5. Déplacement clavier seul (confort secondaire).
    if (dir === undefined) return;

    const nx = player.grid.x + dir.x;
    const nz = player.grid.z + dir.z;
    if (isFree(nx, nz) && (autoriserPas === undefined || autoriserPas())) {
      player.moveTarget = { x: nx, z: nz };
      player.moveProgress = 0;
    }
  };
}