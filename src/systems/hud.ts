/**
 * Petit système d'affichage : met à jour le HUD DOM uniquement lorsque
 * quelque chose pertinent change (position, origine, niveau, PV…).
 * Pas de re-render inutile à chaque frame.
 */
import { getOrigine } from "../game/origines";
import { sortsDeOrigine } from "../game/spells";
import type { PlayerEntity, System } from "../game/world";

export function setupHud(player: PlayerEntity, el: HTMLElement): System {
  let last = "";
  return (world, _dt) => {
    void world;
    void _dt;
    const a = player.avatar;
    const key = a
      ? `${a.origineId}:${a.niveau}:${a.pv}:${player.grid.x},${player.grid.z}`
      : `${player.grid.x},${player.grid.z}`;
    if (key !== last) {
      last = key;
      if (a !== undefined) {
        const origine = getOrigine(a.origineId);
        const sorts = sortsDeOrigine(a.origineId);
        const sortsTxt = sorts.length
          ? sorts.map((s) => `${s.nom} (${s.coutPA} PA)`).join(" · ")
          : "aucun";
        el.textContent =
          `Origine : ${origine?.nom ?? a.origineId} · Niveau ${a.niveau}\n` +
          `PV : ${a.pv}/${a.pvMax} · PA : ${a.pa}/${a.paMax} · PM : ${a.pm}/${a.pmMax}\n` +
          `Force ${a.force} · Agilité ${a.agilite} · Int ${a.intelligence} · Chance ${a.chance}\n` +
          `Sorts signature : ${sortsTxt}\n` +
          `Position : (${player.grid.x}, ${player.grid.z})`;
      } else {
        el.textContent = `Position : (${player.grid.x}, ${player.grid.z})`;
      }
    }
  };
}