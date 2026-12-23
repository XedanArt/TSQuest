/**
 * Pont de rendu isométrique (seule couche autorisée à importer PixiJS,
 * à part main.ts qui bootstrappe l'application).
 *
 * Projection isométrique 2:1 « classique » (type Dofus) :
 *   screenX = (gx - gz) * TILE_WIDTH / 2
 *   screenY = (gx + gz) * TILE_HEIGHT / 2
 * L'origine (0,0) correspond au CENTRE de la tuile de grille (0,0).
 */
import { Container, Graphics } from "pixi.js";
import {
  GROUND_A,
  GROUND_B,
  PORTAL_COLOR,
  PLAYER_COLOR,
  PLAYER_DARK,
  PLAYER_HEAD,
  ROCK_COLOR,
  SHADOW_COLOR,
  TILE_HEIGHT,
  TILE_WIDTH,
} from "../game/config";
import type { TileMap } from "../game/map";

/** Convertit des coordonnées de grille (flottantes autorisées) en pixels écran. */
export function gridToScreen(gx: number, gz: number): { x: number; y: number } {
  return {
    x: (gx - gz) * (TILE_WIDTH / 2),
    y: (gx + gz) * (TILE_HEIGHT / 2),
  };
}

/**
 * Conversion inverse : pixels écran (relatifs à la scène) → case de grille.
 * En résolvant le système : gx = (x/(TW/2) + y/(TH/2)) / 2, et
 * gz = (y/(TH/2) - x/(TW/2)) / 2. Le `round` attribue la case dont le
 * centre est le plus proche — géométriquement exactement le losange cliqué.
 */
export function screenToGrid(px: number, py: number): { x: number; z: number } {
  const gx = (px / (TILE_WIDTH / 2) + py / (TILE_HEIGHT / 2)) / 2;
  const gz = (py / (TILE_HEIGHT / 2) - px / (TILE_WIDTH / 2)) / 2;
  return { x: Math.round(gx), z: Math.round(gz) };
}

/**
 * Dessine le sol (damier) et les rochers sur les cases bloquées.
 * Statique : construit une seule fois, jamais mis à jour.
 * Les couleurs du sol sont paramétrables (chaque zone a ses teintes).
 */
export function buildGround(
  map: TileMap,
  couleurSolA: number = GROUND_A,
  couleurSolB: number = GROUND_B,
  occulte?: Uint8Array,
): Container {
  const root = new Container();

  // Deux passes (couleur A / couleur B) pour regrouper les fills.
  const passA = new Graphics();
  const passB = new Graphics();
  const rocks = new Graphics();

  for (let z = 0; z < map.height; z++) {
    for (let x = 0; x < map.width; x++) {
      const { x: sx, y: sy } = gridToScreen(x, z);
      const pass = (x + z) % 2 === 0 ? passA : passB;

      pass.moveTo(sx, sy - TILE_HEIGHT / 2);
      pass.lineTo(sx + TILE_WIDTH / 2, sy);
      pass.lineTo(sx, sy + TILE_HEIGHT / 2);
      pass.lineTo(sx - TILE_WIDTH / 2, sy);
      pass.closePath();

      // Rocher générique sur les cases bloquées, SAUF si une décoration
      // bloquante y est posée (`occulte`) : la vue de décor la recouvre.
      if (map.walkable[z * map.width + x] === 0 && (occulte === undefined || occulte[z * map.width + x] === 0)) {
        // Rocher : losange surélevé + petite arête claire.
        rocks.moveTo(sx, sy - TILE_HEIGHT / 2 - 8);
        rocks.lineTo(sx + TILE_WIDTH / 2 - 14, sy - 8);
        rocks.lineTo(sx, sy + TILE_HEIGHT / 2 - 8);
        rocks.lineTo(sx - TILE_WIDTH / 2 + 14, sy - 8);
        rocks.closePath();
        rocks.moveTo(sx, sy - TILE_HEIGHT / 2 - 8);
        rocks.lineTo(sx + 8, sy - 8);
        rocks.lineTo(sx, sy + 2);
        rocks.lineTo(sx - 8, sy - 8);
        rocks.closePath();
      }
    }
  }

  passA.fill(couleurSolA);
  passB.fill(couleurSolB);
  rocks.fill(ROCK_COLOR);

  root.addChild(passA, passB, rocks);
  root.zIndex = -1; // le sol reste toujours derrière les entités
  return root;
}

/**
 * Vue du joueur : ombre au sol + corps + tête.
 * L'ancre du Container est aux « pieds » : le système de rendu place
 * directement le Container sur le centre de la tuile.
 */
export function createPlayerView(): Container {
  const view = new Container();

  const shadow = new Graphics();
  shadow.ellipse(0, 2, 13, 5).fill({ color: SHADOW_COLOR, alpha: 0.3 });

  const body = new Graphics();
  body.roundRect(-9, -26, 18, 26, 6).fill(PLAYER_DARK);
  body.roundRect(-7, -24, 14, 22, 5).fill(PLAYER_COLOR);
  body.circle(0, -31, 8).fill(PLAYER_DARK);
  body.circle(0, -31, 7).fill(PLAYER_HEAD);

  view.addChild(shadow, body);
  return view;
}

/**
 * Vue d'un portail (« trou » de transition entre zones) : ellipse sombre
 * creusée dans le sol, bordée d'un anneau lumineux violet.
 */
export function createPortalView(): Container {
  const view = new Container();

  const hole = new Graphics();
  hole.ellipse(0, 0, 22, 11).fill({ color: 0x05060f, alpha: 0.95 });

  const ring = new Graphics();
  ring.ellipse(0, 0, 22, 11).stroke({ width: 3, color: PORTAL_COLOR, alpha: 0.9 });

  view.addChild(hole, ring);
  return view;
}

/**
 * Vue d'un PNJ : même silhouette que le joueur, teinte fournie par la
 * donnée (NpcDef.color) — un PNJ reste une entité « grid + view », le
 * système de rendu ne fait aucune différence entre joueur et PNJ.
 */
export function createNpcView(color: number): Container {
  const view = new Container();

  const shadow = new Graphics();
  shadow.ellipse(0, 2, 13, 5).fill({ color: SHADOW_COLOR, alpha: 0.3 });

  const body = new Graphics();
  body.roundRect(-9, -26, 18, 26, 6).fill(color);
  body.roundRect(-7, -24, 14, 22, 5).fill({ color, alpha: 0.75 });
  body.circle(0, -31, 8).fill(color);
  body.circle(0, -31, 7).fill(PLAYER_HEAD);

  view.addChild(shadow, body);
  return view;
}