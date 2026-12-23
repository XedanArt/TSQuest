/**
 * Vues du décor des zones (couche rendu uniquement).
 *
 * Chaque vue est ancrée aux « pieds » (au centre de sa tuile) et se dessine
 * vers le haut (y négatif), comme les entités. Le zIndex de chaque vue est
 * calé sur y écran (`gridToScreen`) pour s'insérer correctement dans le tri
 * en profondeur du système de rendu.
 *
 * Rendu vectoriel Pixi simple, faute d'assets dédiés : les visuels seront
 * remplacés plus tard par de vrais sprites sans toucher à la logique.
 */
import { Container, Graphics } from "pixi.js";
import {
  BONE_COLOR,
  BUSH_COLOR,
  CAVE_POND,
  CAVE_POND_LIGHT,
  CRYSTAL_COLOR,
  FLOWER_COLORS,
  HOUSE_DOOR,
  HOUSE_ROOF,
  HOUSE_WALL,
  HOUSE_WINDOW,
  LAVA_COLOR,
  LAVA_GLOW,
  LEAF_COLOR,
  LEAF_DARK,
  MUSHROOM_CAP,
  MUSHROOM_STEM,
  POND_COLOR,
  POND_LIGHT,
  STALAG_COLOR,
  STALAG_LIGHT,
  TRUNK_COLOR,
} from "../game/config";
import type { DecorDef, DecorType } from "../game/decor";
import { gridToScreen } from "./iso";

/** Ombre douce au sol, commune à la plupart des décorations. */
function ombre(g: Graphics, rx = 14, ry = 5) {
  g.ellipse(0, 2, rx, ry).fill({ color: 0x000000, alpha: 0.22 });
}

/**
 * Crée la vue d'une décoration. L'ancre est au centre de la tuile ;
 * le sol se trouve à y = 0 et la vue se dessine vers le haut.
 */
export function createDecorView(type: DecorType): Container {
  const view = new Container();
  const g = new Graphics();

  switch (type) {
    // ---- Plaine ----------------------------------------------------
    case "maison": {
      ombre(g, 16, 6);
      g.rect(-14, -26, 28, 26).fill(HOUSE_WALL); // murs
      g.poly([-19, -26, 19, -26, 0, -46]).fill(HOUSE_ROOF); // toit
      g.rect(-4, -12, 8, 12).fill(HOUSE_DOOR); // porte
      g.rect(-11, -21, 5, 5).fill(HOUSE_WINDOW);
      g.rect(6, -21, 5, 5).fill(HOUSE_WINDOW);
      break;
    }
    case "arbre": {
      ombre(g, 12, 4);
      g.rect(-3, -16, 6, 18).fill(TRUNK_COLOR); // tronc
      g.circle(-9, -21, 8).fill(LEAF_DARK);
      g.circle(9, -22, 8).fill(LEAF_DARK);
      g.circle(0, -28, 12).fill(LEAF_COLOR); // feuillage
      break;
    }
    case "buisson": {
      g.circle(-6, -4, 7).fill(BUSH_COLOR);
      g.circle(6, -4, 7).fill(BUSH_COLOR);
      g.circle(0, -9, 8).fill(BUSH_COLOR);
      g.circle(0, -9, 4).fill({ color: 0xffffff, alpha: 0.12 });
      break;
    }
    case "etang": {
      g.ellipse(0, 0, 22, 11).fill({ color: POND_COLOR, alpha: 0.95 });
      g.ellipse(-4, -2, 9, 4).fill({ color: POND_LIGHT, alpha: 0.7 });
      break;
    }
    case "fleur": {
      const pos = [
        [-8, 2],
        [6, -3],
        [0, -7],
        [10, 4],
      ];
      for (let i = 0; i < pos.length; i++) {
        g.circle(pos[i][0], pos[i][1], 2.2).fill(FLOWER_COLORS[i % FLOWER_COLORS.length]);
      }
      break;
    }

    // ---- Caverne ----------------------------------------------------
    case "stalagmite": {
      g.poly([-11, 2, -6, -24, -1, 2]).fill(STALAG_COLOR);
      g.poly([-3, 2, 2, -18, 7, 2]).fill(STALAG_COLOR);
      g.poly([5, 2, 9, -12, 13, 2]).fill(STALAG_COLOR);
      g.poly([-8, 2, -6, -24, -4, 2]).fill({ color: STALAG_LIGHT, alpha: 0.8 });
      break;
    }
    case "cristal": {
      g.circle(0, -8, 13).fill({ color: CRYSTAL_COLOR, alpha: 0.18 }); // lueur
      g.poly([0, -22, 7, -8, 0, 2, -7, -8]).fill({ color: CRYSTAL_COLOR, alpha: 0.95 });
      g.poly([0, -16, 3, -8, 0, 0, -3, -8]).fill({ color: 0xffffff, alpha: 0.35 });
      break;
    }
    case "lave": {
      g.ellipse(0, 0, 24, 12).fill({ color: LAVA_GLOW, alpha: 0.18 }); // halo
      g.ellipse(0, 0, 18, 9).fill({ color: LAVA_COLOR, alpha: 0.95 });
      g.ellipse(-2, -1, 9, 4).fill({ color: LAVA_GLOW, alpha: 0.9 });
      break;
    }
    case "os": {
      // Deux os croisés : rectangles inclinés +molettes aux extrémités.
      osCroise(g, -0.45);
      osCroise(g, 0.45);
      break;
    }
    case "champignon": {
      g.circle(0, -9, 9).fill({ color: MUSHROOM_CAP, alpha: 0.15 }); // lueur
      g.roundRect(-2, -8, 4, 8, 2).fill(MUSHROOM_STEM); // pied
      g.ellipse(0, -9, 7, 4.5).fill(MUSHROOM_CAP); // chapeau
      break;
    }
    case "flaque": {
      g.ellipse(0, 0, 17, 8).fill({ color: CAVE_POND, alpha: 0.95 });
      g.ellipse(-3, -2, 7, 3).fill({ color: CAVE_POND_LIGHT, alpha: 0.6 });
      break;
    }
  }

  view.addChild(g);
  return view;
}

/** Un os : polygone incliné + deux « molettes » à chaque extrémité. */
function osCroise(g: Graphics, angle: number) {
  const demi = 9;
  const co = Math.cos(angle) * demi;
  const so = Math.sin(angle) * demi;
  g.poly([-co + so * 0, -so - 0, co, so]).stroke({ color: BONE_COLOR, width: 3 });
  g.circle(-co, -so, 2.5).fill({ color: BONE_COLOR, alpha: 0.9 });
  g.circle(co, so, 2.5).fill({ color: BONE_COLOR, alpha: 0.9 });
}

/**
 * Ajoute toutes les décorations statiques d'une zone à son conteneur de
 * scène. Chaque vue est triée en profondeur comme les entités (zIndex = y
 * écran), donc un arbre « devant » un personnage le masquera si le joueur
 * passe derrière, et inversement.
 */
export function ajouterDecors(scene: Container, decors: readonly DecorDef[]): void {
  for (const d of decors) {
    const vue = createDecorView(d.type);
    const { x, y } = gridToScreen(d.x, d.z);
    vue.position.set(x, y);
    vue.zIndex = y;
    scene.addChild(vue);
  }
}