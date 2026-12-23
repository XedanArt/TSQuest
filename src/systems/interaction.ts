/**
 * Interaction clic : la « boîte à règles » unique du clic-déplacer.
 *
 * Un seul point d'entrée (`onGridClick`) qui arbitre, dans cet ordre :
 * 1. dialogue ouvert  → le clic avance/ferme le dialogue ;
 * 1bis. combat lancé  → le clic est ignoré (le panneau DOM prend la main) ;
 *         pendant la phase préparée, les clics restent actifs pour se
 *         repositionner sur la carte (combat tactique) ;
 * 2. case d'un PNJ    → adjacent ? conversation (vue Hades) : cheminer ;
 * 2bis. case d'un ennemi → adjacent ? combat : cheminer vers une case voisine ;
 * 3. case hors carte / bloquée / occupée → flash rouge (blocage propre) ;
 * 4. case libre        → A* puis remplissage du composant `path`.
 *
 * La logique « un pas à la fois » reste dans movement.ts : le clic ne fait
 * qu'écrire le chemin, jamais ne déplace le joueur directement (ADR-007).
 */
import type { CombatUi } from "./combat_ui";
import type { FoeEntity } from "../game/enemies";
import type { ZoneCourante } from "../game/maps";
import { construireConversation } from "../game/conversations";
import type { NpcDef } from "../game/npcs";
import type { QuestLog } from "../game/quests";
import type { IsFree } from "../game/pathfinding";
import { findPath } from "../game/pathfinding";
import type { TileMap } from "../game/map";
import type { Occupancy } from "../game/occupancy";
import type { GridPos } from "../game/types";
import type { PlayerEntity } from "../game/world";
import type { DialogueApi } from "./dialogue";
import type { MarkerApi } from "./marker";
import { PORTRAIT_PAR_ORIGINE } from "./bottom_bar";
import { notifier } from "./toasts";

export interface InteractionDeps {
  map: TileMap;
  occupancy: Occupancy;
  player: PlayerEntity;
  /** Zone courante (HOLDER mutable) : sert à filtrer PNJ/ennemis par zone. */
  zone: ZoneCourante;
  npcs: NpcDef[];
  foes: FoeEntity[];
  isFree: IsFree;
  dialogue: DialogueApi;
  marker: MarkerApi;
  combat: CombatUi;
  questLog: QuestLog;
  /** Recevant l'id d'action d'un bouton de conversation (accepter/refuser/valider). */
  onConversationAction: (actionId: string) => void;
}

const manhattan = (ax: number, az: number, bx: number, bz: number): number =>
  Math.abs(ax - bx) + Math.abs(az - bz);

/** Vrais voisins orthogonaux d'une case. */
const NEIGHBORS: readonly { x: number; z: number }[] = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
];

export function setupClickHandler(deps: InteractionDeps): (g: GridPos) => void {
  const { map, player, npcs, foes, isFree, dialogue, marker, combat, questLog, zone, onConversationAction } = deps;

  return (g: GridPos): void => {
    // 1. Dialogue ouvert : le clic avance le texte (prioritaire absolue).
    if (dialogue.isOpen()) {
      dialogue.advance();
      return;
    }

    // 1bis. Combat LANCÉ (« Prêt » cliqué) : le panneau DOM pilote tout,
    //        le clic sur le monde est ignoré. Pendant la phase préparée,
    //        on laisse passer : le joueur se repositionne sur la carte.
    if (combat.isActive() && combat.aCommence()) return;

    // Les PNJ n'existent qu'en plaine ; les créatures uniquement dans les
    // zones de combat (caverne). On filtre chacune selon la zone courante.
    const enPlaine = zone.id === "plaine";

    // 2. Clic sur la case d'un PNJ.
    const npc = enPlaine ? npcs.find((n) => n.x === g.x && n.z === g.z) : undefined;
    if (npc !== undefined) {
      if (manhattan(player.grid.x, player.grid.z, npc.x, npc.z) === 1) {
        // Adjacent : on parle. Objectifs « parler à X » d'abord progressés
        // (pour que la vue de dialogue sache déjà quoi afficher), puis on
        // construit la conversation (vue Hades-like : portraits + rectangle).
        for (const q of questLog.progresParler(npc.id)) {
          notifier(`Objectif atteint : ${q.titre}`);
        }
        const joueur = {
          nom: "Toi",
          emoji: player.avatar !== undefined
            ? (PORTRAIT_PAR_ORIGINE[player.avatar.origineId] ?? "👤")
            : "👤",
        };
        dialogue.start(construireConversation(npc, questLog, joueur), onConversationAction);
        return;
      }
      // Pas adjacent : cheminer vers la case voisine libre la plus proche.
      const target = nearestFreeNeighbor(npc, isFree, player.grid);
      const path = target !== null ? findPath(map, isFree, player.grid, target) : null;
      if (path !== null) {
        player.path = path;
      } else {
        marker.flash(g.x, g.z);
      }
      return;
    }

    // 2bis. Clic sur la case d'un ennemi : adjacent → combat ;
    //        sinon cheminement vers la case voisine libre la plus proche.
    const foe = zone.combat ? foes.find((f) => f.grid.x === g.x && f.grid.z === g.z) : undefined;
    if (foe !== undefined) {
      if (manhattan(player.grid.x, player.grid.z, foe.grid.x, foe.grid.z) === 1) {
        combat.start(foe); // adjacent : on engage le combat
        return;
      }
      const target = nearestFreeNeighbor(foe.grid, isFree, player.grid);
      const path = target !== null ? findPath(map, isFree, player.grid, target) : null;
      if (path !== null) {
        player.path = path;
      } else {
        marker.flash(g.x, g.z);
      }
      return;
    }

    // 3. Hors carte : on ignore silencieusement.
    if (g.x < 0 || g.z < 0 || g.x >= map.width || g.z >= map.height) return;

    // 4. Case bloquée ou occupée : feedback rouge, aucun chemin.
    if (!isFree(g.x, g.z)) {
      marker.flash(g.x, g.z);
      return;
    }

    // 5. Case libre : A*, puis le chemin part dans le composant `path`.
    const path = findPath(map, isFree, player.grid, g);
    if (path === null) {
      marker.flash(g.x, g.z); // cible inaccessible (encerclée)
      return;
    }
    player.path = path;
  };
}

/**
 * Cherche, parmi les voisins orthogonaux d'une case occupée (PNJ), celle
 * qui est libre et la plus proche du joueur. `null` si aucune n'est libre.
 */
function nearestFreeNeighbor(
  cell: GridPos,
  isFree: IsFree,
  from: GridPos,
): GridPos | null {
  let best: GridPos | null = null;
  let bestDist = Infinity;
  for (const d of NEIGHBORS) {
    const nx = cell.x + d.x;
    const nz = cell.z + d.z;
    if (!isFree(nx, nz)) continue;
    const dist = manhattan(from.x, from.z, nx, nz);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: nx, z: nz };
    }
  }
  return best;
}