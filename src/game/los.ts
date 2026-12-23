import type { GridPos } from "./types";

/**
 * Ligne de vue : la case A est-elle visible depuis la case DE ?
 * Tracé de Bresenham symétrique ; seules les cases INTERMÉDIAIRES bloquent
 * la vue (les deux extrémités, elles, sont toujours considérées visibles).
 */
export function ligneDeVue(
  estObstacle: (x: number, z: number) => boolean,
  de: GridPos,
  a: GridPos,
): boolean {
  let x = de.x;
  let z = de.z;
  const sx = de.x < a.x ? 1 : -1;
  const sz = de.z < a.z ? 1 : -1;
  // Bresenham symétrique : dx/dy négatifs, erreur cumulée.
  const dxE = Math.abs(a.x - de.x);
  const dzE = -Math.abs(a.z - de.z);
  let err = dxE + dzE;
  // Garde-fou : au plus |Δx| + |Δz| + 1 pas suffisent à parcourir la ligne.
  const maxIt = dxE + Math.abs(dzE) + 2;

  for (let i = 0; i < maxIt; i++) {
    // Seules les cases intermédiaires bloquent la vue : extrémités exclues.
    if (!(x === de.x && z === de.z) && !(x === a.x && z === a.z)) {
      if (estObstacle(x, z)) return false;
    }
    if (x === a.x && z === a.z) break;

    const e2 = 2 * err;
    if (e2 >= dzE) {
      err += dzE;
      x += sx;
    }
    if (e2 <= dxE) {
      err += dxE;
      z += sz;
    }
  }
  return true;
}