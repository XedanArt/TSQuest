/**
 * Décor des zones : placement déterministe + impact sur la praticabilité.
 *
 * Principe :
 * - chaque zone reçoit un assortiment de décorations selon son identité
 *   (« reposant » pour la Plaine, « sinistre » pour la Caverne) ;
 * - le placement est aléatoire mais SEMÉ (mulberry32) : la même graine
 *   produit toujours le même décor ;
 * - les décorations dites « bloquantes » marquent la case comme
 *   infranchissable dans `map.walkable` ; les autres (fleurs, os,
 *   champignons…) sont purement visuelles ;
 * - après placement, une vérification de connectivité (BFS) garantit que
 *   le portail, l'arrivée et le centre restent atteignables : si ce n'est
 *   pas le cas, on retire les décorations bloquantes en sens inverse
 *   jusqu'à retrouver la connectivité.
 */
import type { TileMap } from "./map";
import type { ZoneDef } from "./maps";
import { mulberry32 } from "./rng";

export type DecorType =
  // Plaine (côté « map de repos »)
  | "maison"
  | "arbre"
  | "buisson"
  | "etang"
  | "fleur"
  // Caverne (côté sinistre)
  | "stalagmite"
  | "cristal"
  | "lave"
  | "os"
  | "champignon"
  | "flaque";

export interface DecorDef {
  x: number;
  z: number;
  type: DecorType;
}

/** Décorations qui rendent leur case infranchissable. */
const BLOQUANTS: ReadonlySet<DecorType> = new Set<DecorType>([
  "maison",
  "arbre",
  "etang",
  "stalagmite",
  "cristal",
  "lave",
  "flaque",
]);

/** Hachage FNV-1a d'une chaîne → graine stable par identifiant de zone. */
function hashTexte(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Génère le décor d'une zone et le pose dans sa grille.
 *
 * @param baseSeed graine globale du projet (WORLD_SEED)
 * @param def      définition de la zone (son `id` détermine l'assortiment)
 * @param map      la TileMap de la zone — ses cases infranchissables
 *                  sont MODIFIÉES en place pour les décorations bloquantes
 * @param eviter   cases à protéger (positions des PNJ par exemple)
 */
export function genererDecors(
  baseSeed: number,
  def: ZoneDef,
  map: TileMap,
  eviter: { x: number; z: number }[] = [],
): DecorDef[] {
  const rng = mulberry32((baseSeed ^ hashTexte(def.id) ^ 0x9e37) >>> 0);
  const w = map.width;
  const h = map.height;
  const idx = (x: number, z: number) => z * w + x;

  const decors: DecorDef[] = [];
  const occupe = new Uint8Array(w * h); // une décoration (bloquante ou non) est posée
  const reserve = new Uint8Array(w * h); // cases protégées : on n'y pose jamais rien

  /** Réserve une croix/zone autour d'une case (portails, arrivée, PNJ). */
  const proteger = (x: number, z: number, rayon: number) => {
    for (let dz = -rayon; dz <= rayon; dz++) {
      for (let dx = -rayon; dx <= rayon; dx++) {
        const px = x + dx;
        const pz = z + dz;
        if (px >= 0 && pz >= 0 && px < w && pz < h) reserve[idx(px, pz)] = 1;
      }
    }
  };

  // Cases protégées : portail, arrivée (+ voisins orthogonaux), centre 3×3, cases « eviter ».
  if (def.portail) proteger(def.portail.x, def.portail.z, 1);
  proteger(def.arrivee.x, def.arrivee.z, 1);
  const cx = Math.floor(w / 2);
  const cz = Math.floor(h / 2);
  proteger(cx, cz, 1);
  for (const p of eviter) proteger(p.x, p.z, 0);

  const estLibre = (x: number, z: number): boolean =>
    x >= 0 && z >= 0 && x < w && z < h &&
    map.walkable[idx(x, z)] === 1 &&
    reserve[idx(x, z)] === 0 &&
    occupe[idx(x, z)] === 0;

  /** Pose une décoration si la case le permet ; renvoie true si posée. */
  const poser = (type: DecorType, x: number, z: number): boolean => {
    if (!estLibre(x, z)) return false;
    decors.push({ x, z, type });
    occupe[idx(x, z)] = 1;
    if (BLOQUANTS.has(type)) map.walkable[idx(x, z)] = 0;
    return true;
  };

  /** Disperse `n` décorations d'un type sur des cases libres au hasard. */
  const disperser = (type: DecorType, n: number) => {
    let places = 0;
    let essais = 0;
    while (places < n && essais < 500) {
      essais++;
      const x = Math.floor(rng() * w);
      const z = Math.floor(rng() * h);
      if (BLOQUANTS.has(type) && aVoisinBloquant(decors, x, z)) continue;
      if (poser(type, x, z)) places++;
    }
  };

  /**
   * Place un « hameau » : une maison ancrée dans un quadrant, deux autres
   * juste à côté pour former un petit groupe avec des ruelles entre elles.
   */
  const placerHameau = () => {
    // Ancre : première case libre du quadrant bas-gauche (scan en ligne).
    let ax = -1;
    let az = -1;
    for (let z = h - 4; z >= h - 8 && az < 0; z--) {
      for (let x = 2; x <= 6 && az < 0; x++) {
        if (estLibre(x, z) && estLibre(x + 2, z) && estLibre(x, z + 2)) {
          ax = x;
          az = z;
        }
      }
    }
    if (ax < 0) return;
    poser("maison", ax, az);
    poser("maison", ax + 2, az);
    poser("maison", ax, az + 2);
  };

  /** Place une « rivière de lave » : marche aléatoire de 3 à 5 cases. */
  const placerRiviere = () => {
    let x = Math.floor(rng() * w);
    let z = Math.floor(rng() * h);
    if (!estLibre(x, z)) return;
    const longueur = 3 + Math.floor(rng() * 3);
    let dx = 0;
    let dz = 0;
    for (let i = 0; i < longueur; i++) {
      // Choisit une direction orthogonale, préfère continuer tout droit.
      if (dx === 0 && dz === 0) {
        dx = rng() < 0.5 ? 1 : -1;
      } else if (rng() < 0.35) {
        // tournant : direction perpendiculaire
        if (dx !== 0) dz = rng() < 0.5 ? 1 : -1;
        else dx = rng() < 0.5 ? 1 : -1;
      }
      const nx = x + dx;
      const nz = z + dz;
      if (!estLibre(nx, nz)) break;
      if (!poser("lave", nx, nz)) break;
      x = nx;
      z = nz;
    }
  };

  if (def.id === "plaine") {
    placerHameau();
    disperser("arbre", 7);
    disperser("buisson", 4);
    disperser("etang", 1);
    disperser("fleur", 6);
  } else {
    disperser("stalagmite", 9);
    disperser("cristal", 4);
    placerRiviere();
    disperser("os", 4);
    disperser("champignon", 5);
    disperser("flaque", 2);
  }

  garantirConnectivite(map, w, h, decors, [
    def.arrivee,
    ...(def.portail ? [def.portail] : []),
    { x: cx, z: cz },
  ]);

  return decors;
}

/** Le type `type` est-il posé sur une case orthogonale adjacente ? */
function aVoisinBloquant(
  decors: readonly DecorDef[],
  x: number,
  z: number,
): boolean {
  const voisins = [
    [x - 1, z],
    [x + 1, z],
    [x, z - 1],
    [x, z + 1],
  ];
  return voisins.some(([vx, vz]) =>
    decors.some(
      (d) => BLOQUANTS.has(d.type) && d.x === vx && d.z === vz,
    ),
  );
}

/** BFS depuis le centre : les cibles doivent toutes être atteignables. */
function atteignable(
  map: TileMap,
  w: number,
  h: number,
  from: { x: number; z: number },
  cibles: { x: number; z: number }[],
): boolean {
  const vus = new Uint8Array(w * h);
  const depart = from.z * w + from.x;
  const file: number[] = [depart];
  vus[depart] = 1;
  while (file.length > 0) {
    const i = file.pop() as number;
    const x = i % w;
    const z = Math.floor(i / w);
    const voisins = [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ];
    for (const [vx, vz] of voisins) {
      if (vx < 0 || vz < 0 || vx >= w || vz >= h) continue;
      const j = vz * w + vx;
      if (vus[j] === 0 && map.walkable[j] === 1) {
        vus[j] = 1;
        file.push(j);
      }
    }
  }
  return cibles.every((c) => vus[c.z * w + c.x] === 1);
}

/**
 * Filet de sécurité : si poser des décorations bloquantes a coupé l'accès
 * au portail / à l'arrivée / au centre, on retire les décorations
 * bloquantes en sens inverse jusqu'à rétablir la connectivité.
 */
function garantirConnectivite(
  map: TileMap,
  w: number,
  h: number,
  decors: DecorDef[],
  cibles: { x: number; z: number }[],
): void {
  let connecte = atteignable(map, w, h, cibles[0], cibles);
  for (let i = decors.length - 1; i >= 0 && !connecte; i--) {
    const d = decors[i];
    if (!BLOQUANTS.has(d.type)) continue;
    map.walkable[d.z * w + d.x] = 1;
    decors.splice(i, 1);
    connecte = atteignable(map, w, h, cibles[0], cibles);
  }
}

/**
 * Masque (Uint8Array, 1 = case décorée bloquante) des décorations d'une
 * zone, indexé comme `map.walkable`. Sert à `buildGround` pour ne pas
 * dessiner de rocher générique SOUS une décoration bloquante.
 */
export function masqueDecorsBloquants(
  map: TileMap,
  decors: readonly DecorDef[],
): Uint8Array {
  const m = new Uint8Array(map.width * map.height);
  for (const d of decors) {
    if (BLOQUANTS.has(d.type)) m[d.z * map.width + d.x] = 1;
  }
  return m;
}