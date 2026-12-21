/**
 * Entrée souris : clic → case de grille.
 *
 * Le canvas écoute le clic, mais il ne sait PAS convertir des coordonnées
 * client en case de grille (il ignore la caméra). C'est le rôle du
 * convertisseur `toGrid`, fourni par main.ts qui, lui, connaît scene.position.
 * Cette séparation garde mouse.ts testable et sans dépendance au rendu.
 */
import type { GridPos } from "../game/types";

/** Convertit des coordonnées client (écran) en case de grille. */
export type ToGrid = (clientX: number, clientY: number) => GridPos;

/**
 * Branches le clic gauche du canvas. Le clic droit est volontairement
 * réservé (contexte futur : annuler un chemin, menu…).
 */
export function setupMouse(
  canvas: HTMLCanvasElement,
  toGrid: ToGrid,
  onGridClick: (g: GridPos) => void,
): void {
  canvas.addEventListener("click", (event: MouseEvent) => {
    onGridClick(toGrid(event.clientX, event.clientY));
  });
}