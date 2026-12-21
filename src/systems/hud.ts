/**
 * Petit système d'affichage : met à jour le HUD DOM uniquement lorsque
 * la position du joueur change (pas de re-render inutile à chaque frame).
 */
import type { PlayerEntity, System } from "../game/world";

export function setupHud(player: PlayerEntity, el: HTMLElement): System {
  let last = "";
  return (world, _dt) => {
    void world;
    void _dt;
    const key = `${player.grid.x},${player.grid.z}`;
    if (key !== last) {
      last = key;
      el.textContent = `Position : (${player.grid.x}, ${player.grid.z})`;
    }
  };
}