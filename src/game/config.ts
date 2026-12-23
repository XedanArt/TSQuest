/**
 * Configuration globale du jeu : tailles, couleurs, durées.
 * Toutes les « constantes magiques » sont regroupées ici pour pouvoir
 * ajuster le jeu depuis un seul endroit.
 */

/** Largeur de la grille de tuiles. */
export const GRID_WIDTH = 18;
/** Hauteur de la grille de tuiles. */
export const GRID_HEIGHT = 18;

/** Largeur en pixels d'un losange isométrique (base d'une tuile). */
export const TILE_WIDTH = 64;
/** Hauteur en pixels d'un losange. Ratio 2:1 = isométrique « classique ». */
export const TILE_HEIGHT = 32;

/** Durée en secondes pour parcourir une case (rythme de pas type Dofus). */
export const MOVE_DURATION = 0.16;

/** Graine du générateur procédural de la carte. Graine fixe = carte identique à chaque lancement. */
export const WORLD_SEED = 20261221;
/** Densité d'obstacles (rochers) sur la carte, entre 0 et 1. */
export const ROCK_DENSITY = 0.07;

/** Palette. */
export const BG_COLOR = 0x14162b;
export const GROUND_A = 0x2f6e46;
export const GROUND_B = 0x357a4e;
/** Palette de la caverne : sols sombres (nuancés pour garder le damier). */
export const CAVE_GROUND_A = 0x33304a;
export const CAVE_GROUND_B = 0x3b3856;
/** Couleur de l'anneau d'un portail (trou de caverne). */
export const PORTAL_COLOR = 0xb06bff;
export const ROCK_COLOR = 0x8b8fa3;
export const ROCK_LIGHT = 0xa8acc0;
export const PLAYER_COLOR = 0xf2a03d;
export const PLAYER_DARK = 0xc97f22;
export const PLAYER_HEAD = 0xf2c9a0;
export const SHADOW_COLOR = 0x000000;
export const TARGET_COLOR = 0x7cfc8a;
export const FLASH_COLOR = 0xff5555;

/** Palette du décor de la Plaine (côté « map de repos »). */
export const HOUSE_WALL = 0xd9b98c;
export const HOUSE_ROOF = 0x9c4238;
export const HOUSE_DOOR = 0x5a3a22;
export const HOUSE_WINDOW = 0x9ad1e8;
export const TRUNK_COLOR = 0x6b4a2f;
export const LEAF_COLOR = 0x2e8b57;
export const LEAF_DARK = 0x1f6e42;
export const BUSH_COLOR = 0x3f9e5f;
export const POND_COLOR = 0x3a76c4;
export const POND_LIGHT = 0x7fb2e8;
export const FLOWER_COLORS = [0xffd166, 0xef476f, 0xf7f7f7];

/** Palette du décor de la Caverne (côté sinistre). */
export const STALAG_COLOR = 0x4a4660;
export const STALAG_LIGHT = 0x605c80;
export const CRYSTAL_COLOR = 0x7be8ff;
export const LAVA_COLOR = 0xff5522;
export const LAVA_GLOW = 0xffa63d;
export const BONE_COLOR = 0xe8e4d8;
export const MUSHROOM_CAP = 0x63e6c8;
export const MUSHROOM_STEM = 0xcfc9b8;
export const CAVE_POND = 0x1f3a52;
export const CAVE_POND_LIGHT = 0x3f6f8f;