/**
 * PNJ : définitions statiques (données pures, pas de rendu, pas de DOM).
 *
 * Un PNJ = une donnée : identité, emoji (placeholder de portrait), couleur,
 * position sur la grille, et ses lignes de dialogue. Le dialogue est une simple
 * table de chaînes : pas de JSON chargé. Le lien PNJ → quête se fait par
 * `QuestDef.donneur` (voir `game/quests.ts`), pas par un champ ici.
 */
import type { TileMap } from "./map";
import type { Occupancy } from "./occupancy";

export interface NpcDef {
  /** Identifiant stable (sert de clé si on ajoute des quêtes plus tard). */
  id: string;
  /** Nom affiché dans la vue de dialogue. */
  name: string;
  /** Emoji placeholder de portrait (vue de dialogue Hades-like). */
  emoji: string;
  /** Couleur du corps (rendu). */
  color: number;
  /** Case occupée sur la grille (le joueur ne peut jamais l'entrer). */
  x: number;
  z: number;
  /** Lignes de dialogue, lues une par avancement. */
  lines: string[];
}

/**
 * Crée les PNJ de la map, positionnés par rapport au centre de la grille.
 * Poser les PNJ en relatif au centre (et non en absolu) permet de changer
 * la taille de la carte sans casser leurs placements.
 */
export function createNpcs(cx: number, cz: number): NpcDef[] {
  return [
    {
      id: "aline",
      name: "Aline l'herboriste",
      emoji: "🌿",
      color: 0x6fc3f7,
      x: cx - 3,
      z: cz + 1,
      lines: [
        "Bienvenue, aventurier ! Cette clairière est paisible… pour l'instant.",
        "Les rochers gris sont infranchissables. Je te conseille de les contourner.",
        "Reviens me voir quand tu te sentiras prêt : la suite t'attend.",
      ],
    },
    {
      id: "bruno",
      name: "Bruno le garde",
      emoji: "🛡️",
      color: 0xe06c75,
      x: cx + 3,
      z: cz - 1,
      lines: [
        "Halte-là… enfin, presque. Tu es encore loin d'un vrai danger.",
        "On dit que chaque case a son histoire. Clique dessus et va voir.",
        "Quand tu sauras te déplacer sans y penser, on parlera combat.",
      ],
    },
  ];
}

/**
 * Place les PNJ dans le monde : leur case devient praticable (pour être
 * visible/atteignable visuellement) mais OCCUPÉE (le joueur ne peut pas
 * entrer dessus). Deux couches distinctes, voir occupancy.ts.
 */
export function placeNpcs(map: TileMap, occupancy: Occupancy, npcs: NpcDef[]): void {
  for (const npc of npcs) {
    map.walkable[npc.z * map.width + npc.x] = 1;
    occupancy.occupy(npc.x, npc.z);
  }
}