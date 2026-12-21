/**
 * Marqueurs de clic (rendu Pixi uniquement) :
 * - surbrillance pulsante de la case CIBLE d'un chemin en cours ;
 * - flash rouge bref sur une case invalide (blocage propre, étape 2).
 *
 * Le système observe l'entité joueur : le marqueur de cible suit
 * automatiquement la dernière case du chemin (composant `path`).
 */
import { Container, Graphics } from "pixi.js";
import { FLASH_COLOR, TARGET_COLOR, TILE_HEIGHT, TILE_WIDTH } from "../game/config";
import { gridToScreen } from "../render/iso";
import type { PlayerEntity, System } from "../game/world";

/** Durée du flash rouge, en secondes. */
const FLASH_DURATION = 0.4;

export interface MarkerApi {
  /** Déclenche un flash rouge sur la case (x, z). */
  flash(x: number, z: number): void;
}

export function setupMarker(player: PlayerEntity): { system: System; api: MarkerApi } {
  const root = new Container();
  root.zIndex = -0.5; // au-dessus du sol (-1), sous les entités (zIndex = y ≥ 0)

  const targetG = new Graphics();
  const flashG = new Graphics();
  root.addChild(targetG, flashG);

  let flashTimer = -1; // < 0 = pas de flash
  let flashCell: { x: number; z: number } | null = null;
  let time = 0;

  const drawDiamond = (g: Graphics, sx: number, sy: number): void => {
    g.moveTo(sx, sy - TILE_HEIGHT / 2);
    g.lineTo(sx + TILE_WIDTH / 2, sy);
    g.lineTo(sx, sy + TILE_HEIGHT / 2);
    g.lineTo(sx - TILE_WIDTH / 2, sy);
    g.closePath();
  };

  const api: MarkerApi = {
    flash(x: number, z: number): void {
      flashTimer = 0;
      flashCell = { x, z };
    },
  };

  const system: System = (_world, dt) => {
    void _world;
    time += dt;

    // --- Marqueur de cible : suit la fin du chemin du joueur. ---
    targetG.clear();
    const path = player.path;
    if (path !== undefined && path.length > 0) {
      const last = path[path.length - 1];
      if (last !== undefined) {
        const { x: sx, y: sy } = gridToScreen(last.x, last.z);
        targetG.stroke({ width: 2, color: TARGET_COLOR, alpha: 0.65 + 0.3 * Math.sin(time * 6) });
        drawDiamond(targetG, sx, sy);
      }
    }

    // --- Flash rouge : décroît puis disparaît. ---
    flashG.clear();
    if (flashTimer >= 0 && flashCell !== null) {
      flashTimer += dt;
      const t = flashTimer / FLASH_DURATION;
      if (t >= 1) {
        flashTimer = -1;
        flashCell = null;
      } else {
        const { x: sx, y: sy } = gridToScreen(flashCell.x, flashCell.z);
        flashG.fill({ color: FLASH_COLOR, alpha: 0.55 * (1 - t) });
        drawDiamond(flashG, sx, sy);
      }
    }
  };

  return { system, api };
}