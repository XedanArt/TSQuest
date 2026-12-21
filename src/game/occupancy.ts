/**
 * Occupation des cases : quelle entité occupe quelle tuile ?
 *
 * La praticabilité (« rocher ») est figée par la carte ; l'occupation, elle,
 * est dynamique (PNJ aujourd'hui, monstres/inventaire demain). On les garde
 * séparés : deux couches distinctes, une seule question posée aux systèmes —
 * « cette case est-elle libre ? » (`isWalkable && !isOccupied`).
 */
import type { TileMap } from "./map";

export interface Occupancy {
  /** Marque la case comme occupée (par un PNJ, un monstre…). */
  occupy(x: number, z: number): void;
  /** Libère la case (ex. : un ennemi vaincu ne bloque plus le passage). */
  free(x: number, z: number): void;
  /** La case est-elle occupée ? */
  isOccupied(x: number, z: number): boolean;
}

export function createOccupancy(map: TileMap): Occupancy {
  const cells = new Set<number>();
  return {
    occupy(x: number, z: number): void {
      cells.add(z * map.width + x);
    },
    free(x: number, z: number): void {
      cells.delete(z * map.width + x);
    },
    isOccupied(x: number, z: number): boolean {
      return cells.has(z * map.width + x);
    },
  };
}