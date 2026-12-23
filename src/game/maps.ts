/**
 * Multi-maps : registre des zones du jeu.
 *
 * Chaque zone est une TileMap 18×18 indépendante (même format que la plaine
 * d'origine), générée par `createTileMap(seed)`. Un « portail » (case
 * spéciale, ex. trou d'entrée de caverne) permet de passer d'une zone à
 * l'autre ; chaque zone connaît aussi sa case d'« arrivée » quand le joueur
 * y revient via un portail.
 *
 * Convention de seed : la plaine conserve EXACTEMENT la seed du joueur
 * (`seedDeZone` la renvoie telle quelle) pour rester compatible avec les
 * sauvegardes existantes ; les autres zones dérivent leur seed de celle-ci.
 */
import { CAVE_GROUND_A, CAVE_GROUND_B, GROUND_A, GROUND_B } from "./config";
import { createTileMap, type TileMap } from "./map";

/** Dérive déterministe de la seed d'une zone non-plaine. */
const CAVE_SEED_XOR = 0xc4e9;

/** Définition statique d'une zone. */
export interface ZoneDef {
  /** Identifiant stable (sert aussi de clé de sauvegarde). */
  id: string;
  /** Nom affiché (toast de transition, futures interfaces). */
  nom: string;
  /** Couleurs du damier du sol dans cette zone. */
  couleurSolA: number;
  couleurSolB: number;
  /** Case du portail dans cette zone (null : pas de portail). */
  portail: { x: number; z: number } | null;
  /** Zone atteinte en marchant sur le portail (null : pas de portail). */
  destination: string | null;
  /** Case d'arrivée en entrant dans cette zone via un portail. */
  arrivee: { x: number; z: number };
  /**
   * La zone autorise-t-elle les combats ? Les créatures (ennemis) ne sont
   * cherchées/engagées que dans les zones de combat ; les zones paisibles
   * (plaine) restent sans danger (PNJ uniquement).
   */
  combat: boolean;
}

/**
 * État de la zone courante : HOLDER MUTABLE passé aux systèmes (interaction,
 * minimap) qui lisent `.id` AU MOMENT de l'action — jamais une copie.
 */
export interface ZoneCourante {
  id: string;
  portail: { x: number; z: number } | null;
  destination: string | null;
  /** La zone courante autorise-t-elle les combats ? (voir ZoneDef.combat). */
  combat: boolean;
}

/** Définitions des zones, dans l'ordre d'affichage (éventuel). */
export const ZONES: readonly ZoneDef[] = [
  {
    id: "plaine",
    nom: "Plaine",
    couleurSolA: GROUND_A,
    couleurSolB: GROUND_B,
    // Trou de caverne en haut à gauche de la grille.
    portail: { x: 2, z: 2 },
    destination: "caverne",
    // Case d'arrivée en revenant de la caverne : à côté du portail de la plaine.
    arrivee: { x: 3, z: 2 },
    // Zone paisible : aucun combat possible (PNJ uniquement).
    combat: false,
  },
  {
    id: "caverne",
    nom: "Caverne",
    couleurSolA: CAVE_GROUND_A,
    couleurSolB: CAVE_GROUND_B,
    // Le centre (9, 9) est déjà garanti vide par createTileMap.
    portail: { x: 9, z: 9 },
    destination: "plaine",
    // Case d'arrivée en venant de la plaine : à côté du portail de la caverne.
    arrivee: { x: 9, z: 8 },
    // Zone de combat : c'est ici que vivent les créatures (bestiaire).
    combat: true,
  },
];

/** Cherche une zone par id (undefined si inconnue). */
export function zoneParId(id: string | null | undefined): ZoneDef | undefined {
  if (id === null || id === undefined) return undefined;
  return ZONES.find((z) => z.id === id);
}

/**
 * Seed effective d'une zone. La plaine utilise la seed de base telle quelle
 * (compatibilité avec les sauvegardes existantes) ; les autres zones en
 * dérivent de façon déterministe.
 */
export function seedDeZone(base: number, id: string): number {
  if (id === ZONES[0].id) return base;
  return (base ^ CAVE_SEED_XOR) >>> 0;
}

/** Vrais voisins orthogonaux d'une case (dans les limites de la grille). */
function voisinsOrthogonaux(map: TileMap, x: number, z: number): { x: number; z: number }[] {
  const candidats = [
    { x: x + 1, z },
    { x: x - 1, z },
    { x, z: z + 1 },
    { x, z: z - 1 },
  ];
  return candidats.filter((c) => c.x >= 0 && c.z >= 0 && c.x < map.width && c.z < map.height);
}

/**
 * Construit la TileMap d'une zone et garantit la praticabilité autour de son
 * portail (case du portail + ses 4 voisins + case d'arrivée) : le trou est
 * toujours atteignable, quelle que soit la génération procédurale.
 */
export function construireMapZone(baseSeed: number, def: ZoneDef): TileMap {
  const map = createTileMap(seedDeZone(baseSeed, def.id));
  if (def.portail !== null) {
    const cases = [def.portail, def.arrivee, ...voisinsOrthogonaux(map, def.portail.x, def.portail.z)];
    for (const c of cases) map.walkable[c.z * map.width + c.x] = 1;
  }
  return map;
}

/** État initial (zone de départ d'une nouvelle partie). */
export function zoneInitiale(): ZoneCourante {
  const def = ZONES[0];
  return { id: def.id, portail: def.portail, destination: def.destination, combat: def.combat };
}

