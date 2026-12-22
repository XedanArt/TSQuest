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