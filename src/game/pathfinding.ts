/**
 * Pathfinding A* sur grille, 4-voisinage.
 *
 * Pourquoi A* plutôt que Dijkstra : l'heuristique de Manhattan (« distance
 * restante estimée pour rejoindre la cible ») guide la recherche vers l'objectif.
 * Sur une grille à 4 voisinages, Manhattan ne surestime jamais la distance
 * réelle (chaque pas coûte 1) : A* reste donc **optimal**, et bien plus
 * rapide que Dijkstra pur car il explore moins de cases.
 *
 * Le prédicat `isFree` encapsule TOUTES les règles de blocage :
 * hors limites, cases bloquées (rochers), cases occupées (PNJ). A* ne connaît
 * que lui : on pourra donc changer les règles (futurs obstacles, sorts…)
 * sans toucher cette fonction.
 */
import type { TileMap } from "./map";
import type { GridPos } from "./types";

/** Prédicat « cette case est-elle libre pour le joueur ? » */
export type IsFree = (x: number, z: number) => boolean;

/** Les 4 voisins orthogonaux (pas de déplacement en diagonale, comme Dofus). */
const DIRS: readonly { x: number; z: number }[] = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
];

const manhattan = (ax: number, az: number, bx: number, bz: number): number =>
  Math.abs(ax - bx) + Math.abs(az - bz);

/**
 * Cherche le chemin le plus court de `from` à `to`.
 * Retourne la liste des cases à parcourir (SANS la case de départ,
 * AVEC la case d'arrivée), ou `null` si aucune route n'existe.
 */
export function findPath(
  map: TileMap,
  isFree: IsFree,
  from: GridPos,
  to: GridPos,
): GridPos[] | null {
  if (!isFree(to.x, to.z)) return null;
  if (from.x === to.x && from.z === to.z) return [];

  const w = map.width;
  const n = w * map.height;
  const idx = (x: number, z: number): number => z * w + x;

  const gScore = new Float64Array(n).fill(Infinity); // coût réel depuis `from`
  const fScore = new Float64Array(n).fill(Infinity); // gScore + heuristique
  const cameFrom = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);

  const startIdx = idx(from.x, from.z);
  gScore[startIdx] = 0;
  fScore[startIdx] = manhattan(from.x, from.z, to.x, to.z);

  // Grille petite (324 cases) : une liste simple suffit, pas de tas binaire.
  const open: number[] = [startIdx];

  while (open.length > 0) {
    // Extraction du meilleur candidat (recherche linéaire : largement assez rapide).
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[best]]) best = i;
    }
    const cur = open.splice(best, 1)[0];
    if (cur === undefined || closed[cur] === 1) continue;
    closed[cur] = 1;

    const cx = cur % w;
    const cz = Math.floor(cur / w);

    if (cx === to.x && cz === to.z) {
      // Reconstruction du chemin en remontant cameFrom jusqu'au départ.
      const path: GridPos[] = [];
      let node = cur;
      while (node !== startIdx && node !== -1) {
        path.push({ x: node % w, z: Math.floor(node / w) });
        node = cameFrom[node] as number;
      }
      path.reverse();
      return path;
    }

    for (const d of DIRS) {
      const nx = cx + d.x;
      const nz = cz + d.z;
      if (!isFree(nx, nz)) continue;
      const ni = idx(nx, nz);
      if (closed[ni] === 1) continue;
      const tentative = (gScore[cur] as number) + 1;
      if (tentative < (gScore[ni] as number)) {
        gScore[ni] = tentative;
        fScore[ni] = tentative + manhattan(nx, nz, to.x, to.z);
        cameFrom[ni] = cur;
        open.push(ni);
      }
    }
  }

  return null; // cible inaccessible (encerclée par des obstacles)
}