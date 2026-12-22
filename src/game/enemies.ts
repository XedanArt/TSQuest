/**
 * Bestiaire : définitions des ennemis (données pures uniquement).
 *
 * Ennemis « placeholder » de la tranche verticale P2 : trois monstres
 * simples. Chaque créature donne de l'XP à sa victoire et dépose un trophée
 * (butin minimal : 1 objet signature, voir src/game/items.ts). Le champ
 * `couleur` suit la même convention que les PNJ : c'est la couleur de la
 * tuile rendue par `createNpcView` (src/render/iso.ts).
 *
 * Règle « données seules » : la logique de combat vit dans
 * src/game/combat.ts, l'affichage dans src/systems/combat_ui.ts.
 */
import type { ElementId, Resistances } from "./origines";
import type { IsFree } from "./pathfinding";
import type { TileMap } from "./map";
import type { Occupancy } from "./occupancy";
import type { Components, GridPos } from "./types";

/** Attaque basique d'un ennemi (pas de système de sorts côté ennemi en v1). */
export interface EnemyAttaque {
  nom: string;
  puissance: number;
  element: ElementId;
  porteeMin: number;
  porteeMax: number;
  coutPA: number;
}

export interface EnemyDef {
  id: string;
  nom: string;
  /** Emoji portrait placeholder (sera remplacé par un asset en fin de projet). */
  emoji: string;
  /** Couleur de la tuile (même convention que les PNJ). */
  couleur: number;
  pvMax: number;
  pa: number;
  pm: number;
  force: number;
  agilite: number;
  resistances: Resistances;
  attaque: EnemyAttaque;
  /** XP accordé à la victoire du joueur ( progression : src/game/progression.ts ). */
  xp: number;
  /** Butin de victoire : id d'objet → quantité déposée (src/game/items.ts). */
  butin: Record<string, number>;
}

/** Composant « ennemi » : données statiques + PV courants. */
export interface FoeState {
  def: EnemyDef;
  pv: number;
}

/** Une entité ennemie (monde + grille + composant foe). */
export type FoeEntity = Components & { grid: GridPos; foe: FoeState };

/** Bestiaire placeholder (tranche verticale P2). */
export const ENEMIES: readonly EnemyDef[] = [
  {
    id: "rongeur_des_tunnels",
    nom: "Rongeur des Tunnels",
    emoji: "🐀",
    couleur: 0x9ad0ff,
    pvMax: 40,
    pa: 3,
    pm: 3,
    force: 2,
    agilite: 3,
    resistances: { feu: 0, eau: 10, terre: 0, air: 0 },
    attaque: {
      nom: "Morsure",
      puissance: 8,
      element: "neutre",
      porteeMin: 0,
      porteeMax: 1,
      coutPA: 3,
    },
    xp: 20,
    butin: { croc_de_rongeur: 1, plastron_de_croc: 1, coiffe_de_croc: 1 },
  },
  {
    id: "flamme_sauvage",
    nom: "Flamme Sauvage",
    emoji: "🔥",
    couleur: 0xff7a4d,
    pvMax: 55,
    pa: 3,
    pm: 2,
    force: 3,
    agilite: 2,
    resistances: { feu: 25, eau: 0, terre: 0, air: 0 },
    attaque: {
      nom: "Éclat de braise",
      puissance: 10,
      element: "feu",
      porteeMin: 0,
      porteeMax: 1,
      coutPA: 3,
    },
    xp: 30,
    butin: { braise_eternelle: 1, baguette_de_braise: 1, cape_de_braise: 1 },
  },
  {
    id: "ombre_rampante",
    nom: "Ombre Rampante",
    emoji: "🌑",
    couleur: 0x8a6fd0,
    pvMax: 70,
    pa: 4,
    pm: 4,
    force: 4,
    agilite: 4,
    resistances: { feu: 10, eau: 10, terre: 10, air: 10 },
    attaque: {
      nom: "Croc de Néant",
      puissance: 12,
      element: "neutre",
      porteeMin: 0,
      porteeMax: 1,
      coutPA: 4,
    },
    xp: 45,
    butin: { essence_d_ombre: 1, pendentif_ombre: 1, anneau_d_ombre: 1 },
  },
];

/**
 * Fait apparaître les ennemis sur des cases libres et praticables, autour du
 * centre de la carte (distance de Manhattan comprise entre 3 et 7). Chaque
 * ennemi occupe sa case : il bloque le passage tant qu'il est vivant
 * (`occupancy.free` libère la case à sa mort).
 *
 * Déterministe : la `rng` seedée garantit les mêmes spawns entre deux
 * parties (règle ADR : `Math.random()` banni de la logique).
 */
export function createFoeSpawns(
  map: TileMap,
  occupancy: Occupancy,
  isFree: IsFree,
  cx: number,
  cz: number,
  rng: () => number,
): FoeEntity[] {
  const candidats: GridPos[] = [];
  for (let z = 0; z < map.height; z++) {
    for (let x = 0; x < map.width; x++) {
      const d = Math.abs(x - cx) + Math.abs(z - cz);
      if (d >= 3 && d <= 7 && isFree(x, z)) candidats.push({ x, z });
    }
  }

  // Mélange déterministe (Fisher-Yates avec la rng seedée).
  for (let i = candidats.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidats[i];
    candidats[i] = candidats[j];
    candidats[j] = tmp;
  }

  const n = Math.min(ENEMIES.length, candidats.length);
  const foes: FoeEntity[] = [];
  for (let i = 0; i < n; i++) {
    const def = ENEMIES[i];
    const cell = candidats[i];
    occupancy.occupy(cell.x, cell.z);
    foes.push({ grid: { x: cell.x, z: cell.z }, foe: { def, pv: def.pvMax } });
  }
  return foes;
}