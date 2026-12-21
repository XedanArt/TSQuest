/**
 * Système de rendu — seul pont entre la logique ECS et PixiJS.
 *
 * Pour chaque entité possédant `grid` + `view` :
 * - on calcule sa position flottante en coordonnées de grille
 *   (interpolation entre la tuile actuelle et la tuile visée) ;
 * - on la projette en coordonnées écran (projection isométrique) ;
 * - on place le Container Pixi correspondant et on l'ordonne en profondeur
 *   (zIndex = y écran) pour que les sprites se masquent correctement.
 */
import type { Container } from "pixi.js";
import type { System } from "../game/world";
import { gridToScreen } from "../render/iso";

/** Interpolation douce (smoothstep) pour un pas plus naturel. */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function setupRender(): System {
  return (world, _dt) => {
    void _dt;
    for (const e of world) {
      if (e.grid === undefined || e.view === undefined) continue;

      let fx = e.grid.x;
      let fz = e.grid.z;
      const target = e.moveTarget;
      if (target !== undefined && e.moveProgress !== undefined) {
        const k = smoothstep(e.moveProgress);
        fx = e.grid.x + (target.x - e.grid.x) * k;
        fz = e.grid.z + (target.z - e.grid.z) * k;
      }

      const { x, y } = gridToScreen(fx, fz);
      const view = e.view.object as Container;
      view.position.set(x, y);
      view.zIndex = y; // tri en profondeur : plus bas à l'écran = devant
    }
  };
}