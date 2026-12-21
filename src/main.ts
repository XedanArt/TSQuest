/**
 * Point d'entrée : assemble le monde et lance la boucle de jeu.
 *
 * Boucle : Vite sert les fichiers, PixiJS fournit le ticker (requestAnimationFrame) ;
 * à chaque frame on exécute les systèmes dans l'ordre, puis on vide l'état
 * « touche pressée » du clavier.
 */
import { Application, Container } from "pixi.js";
import { BG_COLOR, GRID_HEIGHT, GRID_WIDTH } from "./game/config";
import { createTileMap } from "./game/map";
import { createPlayer, createWorld, type GameWorld, type System } from "./game/world";
import { setupKeyboard, endFrame } from "./input/keyboard";
import { setupHud } from "./systems/hud";
import { setupMovement } from "./systems/movement";
import { setupRender } from "./systems/render";
import { buildGround, createPlayerView, gridToScreen } from "./render/iso";

function mustPresent<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Élément #${id} introuvable dans index.html`);
  return el as T;
}

async function main(): Promise<void> {
  // 1. Application PixiJS (rendu).
  const app = new Application();
  await app.init({
    background: BG_COLOR,
    resizeTo: window,
    antialias: true,
  });
  mustPresent<HTMLDivElement>("app").appendChild(app.canvas);

  // 2. Monde logique (ECS) : carte, monde, joueur.
  const map = createTileMap(20261221);
  const world: GameWorld = createWorld();
  const player = createPlayer();
  world.add(player);

  // 3. Scène : sol statique + vue du joueur, triées en profondeur.
  const scene = new Container();
  scene.sortableChildren = true;
  scene.addChild(buildGround(map));

  const playerView = createPlayerView();
  scene.addChild(playerView);
  player.view = { object: playerView }; // pont logique → rendu

  app.stage.addChild(scene);

  // 4. Centrage de la carte : le centre de la grille est au centre de l'écran.
  const centerScene = (): void => {
    const c = gridToScreen((GRID_WIDTH - 1) / 2, (GRID_HEIGHT - 1) / 2);
    scene.position.set(app.renderer.width / 2 - c.x, app.renderer.height / 2 - c.y);
  };
  centerScene();
  window.addEventListener("resize", centerScene);

  // 5. Boucle de jeu : systèmes exécutés dans l'ordre.
  setupKeyboard();
  const systems: System[] = [
    setupMovement(map, player), // logique de déplacement (données pures)
    setupRender(),               // synchronise les vues Pixi avec les données
    setupHud(player, mustPresent<HTMLElement>("hud")),
  ];

  app.ticker.add((ticker) => {
    const dt = Math.min(ticker.deltaMS / 1000, 0.1); // dt borné (onglet inactif, etc.)
    for (const system of systems) system(world, dt);
    endFrame();
  });
}

void main();