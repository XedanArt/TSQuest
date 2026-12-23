/**
 * Mini map : vue de dessus simplifiée de la carte, affichée à droite de
 * la bottom bar (plus haute qu'elle : elle déborde vers le haut).
 *
 * Principe : un tout petit `<canvas>` de GRID_WIDTH × GRID_HEIGHT pixels
 * (1 pixel = 1 tuile), agrandi par le CSS (`image-rendering: pixelated`) —
 * pas de dépendance de rendu, la mini map reste fidèle à la couche « jeu ».
 *
 * Contenu dessiné :
 *  - tuiles praticables (fond sombre) / bloquées (rochers, plus clair) ;
 *  - le portail de la zone courante (violet) ;
 *  - les PNJ (or) en plaine, les créatures (rouge) dans les zones de combat ;
 *  - le joueur (vert), redessiné à chaque changement de case.
 *
 * Comme les autres systèmes de la bottom bar, le dessin est mis en cache
 * par signature : le canvas n'est repeint que lorsque la position du joueur
 * ou la présence/position des créatures change — jamais à chaque frame.
 */
import { GRID_HEIGHT, GRID_WIDTH } from "../game/config";
import type { ZoneCourante } from "../game/maps";
import type { TileMap } from "../game/map";
import type { GameWorld, PlayerEntity, System } from "../game/world";

/** Couleurs de la mini map (fond sombre cohérent avec la bottom bar). */
const COULEURS = {
  sol: "#1a2038",
  rocher: "#4a5378",
  pnj: "#ffd76b",
  creature: "#ff6b6b",
  joueur: "#7CFC9A",
  portail: "#b06bff",
} as const;

function couleurSol(map: TileMap, x: number, z: number): string {
  return map.walkable[z * map.width + x] === 1 ? COULEURS.sol : COULEURS.rocher;
}

/**
 * Construit la mini map dans `el` (le `<div id="bottom-bar">` du HTML —
 * le canvas y est ajouté en dernier enfant, donc tout à droite) et retourne
 * le système de rafraîchissement (à ajouter à la boucle).
 *
 * Multi-zones : le calque statique (sol + rochers + portail) est repeint
 * dès que la zone courante change (`zone.id !== lastZone`).
 */
export function setupMinimap(
  player: PlayerEntity,
  zone: ZoneCourante,
  map: TileMap,
  el: HTMLElement,
): System {
  // ── Structure : conteneur + canvas 1px/tuile, construits UNE fois ──────
  const conteneur = document.createElement("div");
  conteneur.className = "bb-minimap";
  const canvas = document.createElement("canvas");
  canvas.width = GRID_WIDTH;
  canvas.height = GRID_HEIGHT;
  conteneur.appendChild(canvas);
  el.appendChild(conteneur);

  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    // Canvas 2D indisponible (environnement exotique) : on désactive proprement.
    conteneur.style.display = "none";
    return () => undefined;
  }

  // Calque STATIQUE (sol + rochers + portail) dessiné hors écran, puis
  // recopié tel quel à chaque rafraîchissement. Repeint au changement de zone.
  const statique = document.createElement("canvas");
  statique.width = GRID_WIDTH;
  statique.height = GRID_HEIGHT;
  const ctxStatique = statique.getContext("2d");

  let lastZone = zone.id;
  let last = "";

  /** Peint le calque statique pour la zone courante. */
  function redessinerStatique(): void {
    if (ctxStatique === null) return;
    ctxStatique.clearRect(0, 0, GRID_WIDTH, GRID_HEIGHT);
    for (let z = 0; z < GRID_HEIGHT; z++) {
      for (let x = 0; x < GRID_WIDTH; x++) {
        ctxStatique.fillStyle = couleurSol(map, x, z);
        ctxStatique.fillRect(x, z, 1, 1);
      }
    }
    if (zone.portail !== null) {
      ctxStatique.fillStyle = COULEURS.portail;
      ctxStatique.fillRect(zone.portail.x, zone.portail.z, 1, 1);
    }
  }
  redessinerStatique();

  /** Position d'une entité si elle a une grille, sinon null. */
  function pos(e: { grid?: { x: number; z: number } }): string | null {
    return e.grid === undefined ? null : `${e.grid.x},${e.grid.z}`;
  }

  return (world: GameWorld, _dt) => {
    void _dt;

    // Changement de zone : on repeint le calque statique et on force un redraw.
    if (zone.id !== lastZone) {
      lastZone = zone.id;
      redessinerStatique();
      last = "";
    }

    const pj = pos(player);
    // Signature : position du joueur + créatures vivantes (meurtre → redraw).
    const creatures: string[] = [];
    for (const e of world.entities) {
      if (e.foe !== undefined) {
        const p = pos(e);
        if (p !== null) creatures.push(p);
      }
    }
    const key = `${pj}|${creatures.sort().join(";")}`;
    if (key === last) return;
    last = key;

    // 1. Fond statique (sol, rochers, PNJ).
    ctx.clearRect(0, 0, GRID_WIDTH, GRID_HEIGHT);
    ctx.drawImage(statique, 0, 0);

    // 2. PNJ (or, immobiles) — plaine uniquement ; créatures (rouge) — zones
    // de combat uniquement (gating par nature de zone, pas par id).
    if (zone.id === "plaine") {
      ctx.fillStyle = COULEURS.pnj;
      for (const e of world.entities) {
        if (e.grid !== undefined && e.foe === undefined && e.avatar === undefined) {
          ctx.fillRect(e.grid.x, e.grid.z, 1, 1);
        }
      }
    }
    if (zone.combat) {
      ctx.fillStyle = COULEURS.creature;
      for (const c of creatures) {
        const [x, z] = c.split(",").map(Number);
        ctx.fillRect(x, z, 1, 1);
      }
    }

    // 3. Joueur (vert), toujours au-dessus.
    if (pj !== null) {
      const [x, z] = pj.split(",").map(Number);
      ctx.fillStyle = COULEURS.joueur;
      ctx.fillRect(x, z, 1, 1);
    }
  };
}