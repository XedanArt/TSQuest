/**
 * Carte en tuiles : purement logique, aucun DOM ni rendu.
 * La praticabilité est un simple tableau d'octets (1 = praticable, 0 = bloqué),
 * indexé par `z * width + x`.
 */
import { GRID_HEIGHT, GRID_WIDTH, ROCK_DENSITY } from "./config";
import { mulberry32 } from "./rng";

export interface TileMap {
  width: number;
  height: number;
  walkable: Uint8Array;
}

/**
 * Construit la carte de la zone : herbe + rochers dispersés aléatoirement,
 * avec une zone centrale garantie vide (point d'apparition du joueur).
 */
export function createTileMap(seed: number): TileMap {
  const rng = mulberry32(seed);
  const walkable = new Uint8Array(GRID_WIDTH * GRID_HEIGHT).fill(1);
  const cx = Math.floor(GRID_WIDTH / 2);
  const cz = Math.floor(GRID_HEIGHT / 2);

  for (let z = 0; z < GRID_HEIGHT; z++) {
    for (let x = 0; x < GRID_WIDTH; x++) {
      const central = Math.abs(x - cx) <= 1 && Math.abs(z - cz) <= 1;
      if (!central && rng() < ROCK_DENSITY) {
        walkable[z * GRID_WIDTH + x] = 0;
      }
    }
  }

  return { width: GRID_WIDTH, height: GRID_HEIGHT, walkable };
}

/** Une case est-elle praticable ? (hors limites = non) */
export function isWalkable(map: TileMap, x: number, z: number): boolean {
  if (x < 0 || z < 0 || x >= map.width || z >= map.height) return false;
  return map.walkable[z * map.width + x] === 1;
}