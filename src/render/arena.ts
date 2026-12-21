/**
 * Arène de combat (P2) : scène visuelle dédiée, purement décorative.
 *
 * Principe : au déclenchement d'un combat, le panneau DOM prend le relais
 * (combat_ui.ts) et la scène du monde est masquée ; cette arène affiche une
 * petite grille isométrique 9×9 aux teintes « pierre » avec une vue dédiée
 * du joueur (gauche) et de la créature (droite), symétriques par rapport au
 * centre.
 *
 * Important : les vues Pixi du monde ne peuvent PAS être déplacées ici (une
 * vue n'a qu'un seul parent). L'arène crée donc ses propres instances via
 * createPlayerView()/createNpcView() et les détruit à la sortie (leçon du
 * bug ECS orphelin : ce qu'on détruit doit être retiré des deux mondes).
 *
 * La logique de combat (grille, PV, occupancy, moteur src/game/combat.ts)
 * n'est PAS touchée : c'est un habillage, pas une deuxième simulation.
 */
import { Application, Container, Graphics, Text } from "pixi.js";
import { TILE_HEIGHT, TILE_WIDTH } from "../game/config";
import { createNpcView, createPlayerView, gridToScreen } from "./iso";

/** Côté affecté par une action de combat (pour le feedback visuel). */
export type Cote = "joueur" | "ennemi";

/** Contrôleur d'arène : cycle de vie + feedback sur les coups. */
export interface ArenaView {
  /** Masque implicitement la scène monde (géré par main.ts) et affiche l'arène. */
  enter(foe: { nom: string; couleur: number }): void;
  /** Détruit le contenu de l'arène et la masque. */
  leave(): void;
  /** Feedback d'un coup porté : secousse + impact + texte de dégâts. */
  frappe(cote: Cote, degats: number): void;
  isVisible(): boolean;
}

// Palette « pierre » de l'arène, volontairement distincte de l'herbe du monde.
const ARENA_A = 0x3a3550;
const ARENA_B = 0x453f61;
const ARENA_EDGE = 0x241f38;
const ARENA_SIZE = 9; // grille carrée de l'arène (9×9 cases)

export function createArena(app: Application): ArenaView {
  const root = new Container();
  root.sortableChildren = true;
  root.visible = false;
  app.stage.addChild(root);

  let vueJoueur: Container | null = null;
  let vueEnnemi: Container | null = null;

  // Positions des combattants : symétriques par rapport au centre (4,4) →
  // même rangée écran, joueur à gauche, créature à droite (distance 4 cases).
  const posJoueur = gridToScreen(2, ARENA_SIZE - 3); // (2, 6)
  const posEnnemi = gridToScreen(ARENA_SIZE - 3, 2); // (6, 2)

  // Centrage : le centre géométrique de la grille d'arène au centre écran.
  const centre = gridToScreen((ARENA_SIZE - 1) / 2, (ARENA_SIZE - 1) / 2);
  const recentrer = (): void => {
    root.position.set(app.renderer.width / 2 - centre.x, app.renderer.height / 2 - centre.y);
  };
  recentrer();
  window.addEventListener("resize", recentrer);

  // ── Construction / destruction du contenu ────────────────────────────────
  function nettoyer(): void {
    // On détruit tout le contenu (sol + vues) en une passe.
    const aDetruire = [...root.children];
    for (const enfant of aDetruire) {
      root.removeChild(enfant);
      enfant.destroy({ children: true });
    }
    vueJoueur = null;
    vueEnnemi = null;
  }

  function enter(foe: { nom: string; couleur: number }): void {
    nettoyer();
    root.addChild(dessinerSol());

    vueJoueur = createPlayerView();
    vueJoueur.position.set(posJoueur.x, posJoueur.y);
    vueJoueur.zIndex = 1;
    root.addChild(vueJoueur);

    vueEnnemi = createNpcView(foe.couleur);
    vueEnnemi.position.set(posEnnemi.x, posEnnemi.y);
    vueEnnemi.zIndex = 1;
    root.addChild(vueEnnemi);

    root.visible = true;
  }

  function leave(): void {
    nettoyer();
    root.visible = false;
  }

  // ── Feedback sur les coups ───────────────────────────────────────────────
  function frappe(cote: Cote, degats: number): void {
    const cible = cote === "joueur" ? vueJoueur : vueEnnemi;
    if (cible === null || !root.visible) return;

    secouer(cible);
    impact(cible);
    if (degats > 0) texteDegats(cible, degats);
  }

  /** Petit tremblement horizontal de la vue touchée (~200 ms). */
  function secouer(vue: Container): void {
    const baseX = vue.position.x;
    animer(220, (t) => {
      vue.position.x = baseX + Math.sin(t * Math.PI * 8) * 6 * (1 - t);
    }, () => {
      vue.position.x = baseX;
    });
  }

  /** Éclat d'impact : cercle rouge qui grandit et s'efface sur la vue. */
  function impact(vue: Container): void {
    const burst = new Graphics();
    burst.circle(0, 0, 1).fill({ color: 0xff5555, alpha: 0.8 });
    burst.position.set(vue.position.x, vue.position.y - 20);
    burst.zIndex = 2;
    root.addChild(burst);
    animer(300, (t) => {
      burst.scale.set(1 + t * 5);
      burst.alpha = 0.8 * (1 - t);
    }, () => {
      root.removeChild(burst);
      burst.destroy();
    });
  }

  /** Texte de dégâts flottant (« -12 ») qui monte et s'efface. */
  function texteDegats(vue: Container, degats: number): void {
    const texte = new Text({
      text: `-${degats}`,
      style: {
        fontFamily: "Consolas, Menlo, monospace",
        fontSize: 18,
        fontWeight: "bold",
        fill: 0xffd24a,
      },
    });
    texte.anchor.set(0.5, 1);
    texte.position.set(vue.position.x, vue.position.y - 44);
    texte.zIndex = 3;
    root.addChild(texte);
    const baseY = texte.position.y;
    animer(700, (t) => {
      texte.position.y = baseY - 34 * t;
      texte.alpha = 1 - t * t;
    }, () => {
      root.removeChild(texte);
      texte.destroy();
    });
  }

  return { enter, leave, frappe, isVisible: () => root.visible };
}

/**
 * Sol de l'arène : damier 9×9 « pierre » + bordure sombre légèrement
 * élargie (effet « plateforme »). Statique pour un combat donné.
 */
function dessinerSol(): Container {
  const sol = new Container();
  sol.zIndex = 0;

  const passA = new Graphics();
  const passB = new Graphics();
  for (let z = 0; z < ARENA_SIZE; z++) {
    for (let x = 0; x < ARENA_SIZE; x++) {
      const { x: sx, y: sy } = gridToScreen(x, z);
      const pass = (x + z) % 2 === 0 ? passA : passB;
      pass.moveTo(sx, sy - TILE_HEIGHT / 2);
      pass.lineTo(sx + TILE_WIDTH / 2, sy);
      pass.lineTo(sx, sy + TILE_HEIGHT / 2);
      pass.lineTo(sx - TILE_WIDTH / 2, sy);
      pass.closePath();
    }
  }
  passA.fill(ARENA_A);
  passB.fill(ARENA_B);

  // Bordure : losange sombre englobant, légèrement plus grand que la grille.
  const marge = 14;
  const nord = gridToScreen(-0.5, -0.5);
  const est = gridToScreen(ARENA_SIZE - 0.5, -0.5);
  const sud = gridToScreen(ARENA_SIZE - 0.5, ARENA_SIZE - 0.5);
  const ouest = gridToScreen(-0.5, ARENA_SIZE - 0.5);
  const bord = new Graphics();
  bord.moveTo(nord.x, nord.y - marge);
  bord.lineTo(est.x + marge, est.y);
  bord.lineTo(sud.x, sud.y + marge);
  bord.lineTo(ouest.x - marge, ouest.y);
  bord.closePath();
  bord.fill(ARENA_EDGE);

  sol.addChild(bord, passA, passB);
  return sol;
}

/**
 * Petite boucle d'animation autonome (requestAnimationFrame), indépendante
 * du ticker Pixi : `f(t)` avec t ∈ [0,1], puis `fin()` à la fin.
 */
function animer(dureeMs: number, f: (t: number) => void, fin?: () => void): void {
  const debut = performance.now();
  const pas = (maintenant: number): void => {
    const t = Math.min(1, (maintenant - debut) / dureeMs);
    f(t);
    if (t < 1) requestAnimationFrame(pas);
    else if (fin !== undefined) fin();
  };
  requestAnimationFrame(pas);
}