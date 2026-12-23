/**
 * Moteur de combat tour par tour 1v1 — logique PURE.
 *
 * Aucun DOM, aucun Pixi : l'UI (src/systems/combat_ui.ts) lit l'état de la
 * session après chaque action. Le moteur modifie directement :
 * - `player.avatar.pv / pa` (le joueur physique reste la source de vérité) ;
 * - `foe.foe.pv` (l'entité ennemie reste la source de vérité).
 *
 * Décisions de conception (voir docs/21_combat.md) :
 * - portée en distance de MANHATTAN ; en plus, la ligne de vue (LOS) est
 *   obligatoire pour attaquer une cible non adjacente (v1 : les obstacles de
 *   la carte bloquent la vue — voir src/game/los.ts) ;
 * - les zones de sorts sont décoratives en 1v1 (cible unique) ;
 * - les sorts de soutien (puissance 0) sont journalisés sans coût de PA ;
 * - initiative déterministe : le joueur choisit sa place (1ʳᵉ/2ᵉ) pendant la
 *   phase préparée, style Dofus — `demarrer(joueurEnPremier)` ;
 * - mouvement tactique : le joueur se replace sur la carte pendant la phase
 *   préparée (gratuitement), puis ses pas en combat coûtent 1 PM chacun
 *   (`depenserPM`, décompté par l'UI via le hook de mouvement) ;
 * - l'IA ennemie : pas glouton vers le joueur (Manhattan), puis attaque ;
 * - pas d'XP ni de persistance des morts (limite assumée de la tranche).
 */
import type { FoeEntity } from "./enemies";
import { ligneDeVue } from "./los";
import type { ElementId } from "./origines";
import type { IsFree } from "./pathfinding";
import type { Sort } from "./spells";
import { computeSpellDamage, critChance, mainStat, statsEffectives, type AvatarState } from "./stats";
import type { GridPos } from "./types";
import type { PlayerEntity } from "./world";

export type CombatResult = "victoire" | "defaite";

/** Attaque basique du joueur (pas un sort d'Origine, toujours disponible). */
export const FRAPPE = {
  nom: "Frappe",
  puissance: 5,
  element: "neutre" as ElementId,
  coutPA: 1,
};

/** Directions orthogonales (déplacement glouton de l'ennemi). */
const DIRS: readonly GridPos[] = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
];

export interface CombatSession {
  /** Le combat est-il encore en cours ? */
  isActive(): boolean;
  /** Démarre le combat : retourne les lignes de log initiales (initiative,
   *  éventuellement phase ennemie). `joueurEnPremier = true` → le joueur
   *  ouvre le combat (place choisie pendant la phase préparée) ;
   *  `false` → l'ennemi ouvre. */
  demarrer(joueurEnPremier: boolean): string[];
  /** Le joueur peut-il lancer ce sort maintenant (PA + portée) ? */
  peutLancerSort(sort: Sort): boolean;
  /** Le joueur peut-il effectuer une Frappe maintenant ? */
  peutFrapper(): boolean;
  /** Lance un sort ; retourne les lignes de log produites. */
  lancerSort(sort: Sort): string[];
  /** Attaque basique ; retourne les lignes de log produites. */
  frappe(): string[];
  /** Fin du tour du joueur → phase ennemie → retour au joueur. */
  finDuTour(): string[];
  /** Photographie de l'état courant (pour l'affichage des barres). */
  etat(): {
    pvJoueur: number;
    pvMaxJoueur: number;
    paJoueur: number;
    paMaxJoueur: number;
    pmJoueur: number;
    pmMaxJoueur: number;
    pvEnnemi: number;
    pvMaxEnnemi: number;
  };
  /** Le joueur tente-t-il de dépenser 1 PM pour un pas ? `true` = autorisé.
   *  Gratuit pendant la phase préparée (pas de combatStarted), décompte 1 PM
   *  pendant le tour du joueur ; `false` une fois ses PM épuisés. */
  depenserPM(): boolean;
  /** Distance de Manhattan joueur ↔ ennemi (pour l'affichage de l'UI). */
  distanceCible(): number;
}

export interface CombatOptions {
  player: PlayerEntity;
  foe: FoeEntity;
  /** Prédicat « case praticable et libre » (déplacement glouton de l'ennemi). */
  isFree: IsFree;
  /** rng seedée (mulberry32) — toute aléa du combat passe par elle. */
  rng: () => number;
  /** Prédicat « cette case bloque-t-elle la vue ? » (ligne de vue). Optionnel :
   *  absent → pas de contrôle de vue (ancienne règle : portée seule). */
  estObstacle?: (x: number, z: number) => boolean;
  /** Appelé UNE fois, à la fin (victoire ou défaite). */
  onEnd: (result: CombatResult, foe: FoeEntity) => void;
}

/** Crée une session de combat 1v1 (ne démarre pas tout seul : appeler `demarrer()`). */
export function startCombat(opts: CombatOptions): CombatSession {
  const { player, foe, isFree, rng, onEnd, estObstacle } = opts;
  if (player.avatar === undefined) {
    throw new Error("Combat impossible : le joueur n'a pas d'avatar (choix d'Origine manquant).");
  }
  // Type explicite : le narrowing de TS ne traverse pas les fonctions
  // imbriquées ; on fige ici que l'avatar est garanti non undefined.
  const avatar: AvatarState = player.avatar;
  // Bonus d'équipement figés au début du combat : le panneau d'équipement
  // n'est pas accessible pendant le combat, l'équipement ne peut donc pas
  // changer en cours de route.
  const statsJoueur = statsEffectives(avatar);
  const def = foe.foe.def;
  let actif = true;
  let combatStarted = false;

  /** Distance de Manhattan entre le joueur et l'ennemi. */
  const distance = (): number =>
    Math.abs(player.grid.x - foe.grid.x) + Math.abs(player.grid.z - foe.grid.z);

  /** Met fin au combat (une seule fois) et notifie l'appelant. */
  function terminer(result: CombatResult): void {
    if (!actif) return;
    actif = false;
    avatar.pa = avatar.paMax; // le joueur retrouve ses PA pour l'exploration
    avatar.pm = avatar.pmMax; // idem pour ses PM
    onEnd(result, foe);
  }

  /**
   * Logique d'attaque commune (sort du joueur ou Frappe) : contrôle PA et
   * portée, dégâts, critique ×2, mort de l'ennemi → victoire.
   */
  function attaquer(
    nom: string,
    puissance: number,
    element: ElementId,
    porteeMin: number,
    porteeMax: number,
    coutPA: number,
  ): string[] {
    if (!actif) return [];
    const d = distance();
    if (d < porteeMin || d > porteeMax) {
      return [`${nom} : cible hors de portée (${d} case${d > 1 ? "s" : ""}).`];
    }
    // Ligne de vue : une cible non adjacente derrière un obstacle est hors de vue.
    if (estObstacle !== undefined && !ligneDeVue(estObstacle, player.grid, foe.grid)) {
      return [`${nom} : cible hors de ligne de vue.`];
    }
    if (avatar.pa < coutPA) {
      return [`« ${nom} » coûte ${coutPA} PA : plus assez de PA.`];
    }
    avatar.pa -= coutPA;

    const resistance = element === "neutre" ? 0 : def.resistances[element];
    let degats = computeSpellDamage(puissance, mainStat(statsJoueur).valeur, resistance);
    const critique = rng() * 100 < critChance(statsJoueur.agilite);
    if (critique) degats *= 2;
    foe.foe.pv = Math.max(0, foe.foe.pv - degats);

    const lignes = [
      `${nom} inflige ${degats} dégâts${element !== "neutre" ? ` (${element})` : ""}${critique ? " — CRITIQUE !" : ""}.`,
    ];
    if (foe.foe.pv <= 0) {
      lignes.push(`${def.nom} est vaincu !`);
      terminer("victoire");
    }
    return lignes;
  }

  /**
   * Meilleur pas glouton vers le joueur parmi les 4 voisins orthogonaux
   * (case praticable et libre, jamais la case du joueur). `null` si bloqué.
   */
  function meilleurPasVersJoueur(): GridPos | null {
    let best: GridPos | null = null;
    let bestDist = Infinity;
    for (const d of DIRS) {
      const nx = foe.grid.x + d.x;
      const nz = foe.grid.z + d.z;
      if (nx === player.grid.x && nz === player.grid.z) continue; // ne foule jamais le joueur
      if (!isFree(nx, nz)) continue;
      const dist = Math.abs(nx - player.grid.x) + Math.abs(nz - player.grid.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: nx, z: nz };
      }
    }
    return best;
  }

  /** Phase de l'ennemi : jusqu'à `pm` pas gloutons, puis attaque si en portée. */
  function phaseEnnemie(): string[] {
    const lignes: string[] = [];
    if (!actif) return lignes;

    // 1. Mouvement glouton vers le joueur (distance de Manhattan).
    let pasRestants = def.pm;
    while (pasRestants > 0 && distance() > def.attaque.porteeMax) {
      const pas = meilleurPasVersJoueur();
      if (pas === null) break; // ennemi encerclé / bloqué
      // Muter EN PLACE (et non `foe.grid = pas`) : l'entité ECS et la vue
      // partagent la même référence {x, z} ; la remplacer casserait le lien.
      foe.grid.x = pas.x;
      foe.grid.z = pas.z;
      lignes.push(`${def.nom} se rapproche.`);
      pasRestants--;
    }

    // 2. Attaque si le joueur est à portée et que les PA suffisent.
    const a = def.attaque;
    const d = distance();
    if (d >= a.porteeMin && d <= a.porteeMax && avatar.pa >= 0) {
      const resistance = a.element === "neutre" ? 0 : avatar.resistances[a.element];
      let degats = computeSpellDamage(a.puissance, def.force, resistance);
      const critique = rng() * 100 < critChance(def.agilite);
      if (critique) degats *= 2;
      avatar.pv = Math.max(0, avatar.pv - degats);
      lignes.push(
        `${def.nom} utilise « ${a.nom} » : ${degats} dégâts${critique ? " — CRITIQUE !" : ""}.`,
      );
      if (avatar.pv <= 0) {
        lignes.push("Vous êtes vaincu…");
        terminer("defaite");
      }
    } else if (d > a.porteeMax) {
      lignes.push(`${def.nom} rôde, cherchant une ouverture.`);
    }
    return lignes;
  }

  return {
    isActive: () => actif,

    demarrer: (joueurEnPremier: boolean): string[] => {
      const lignes: string[] = [`Combat : ${def.nom} (${foe.foe.pv} PV).`];
      combatStarted = true;
      avatar.pm = avatar.pmMax; // le tour du joueur commence : PM pleins
      if (joueurEnPremier) {
        lignes.push("Vous prenez l'initiative. (place choisie avant le combat)");
      } else {
        lignes.push(`${def.nom} vous prend l'initiative.`);
        lignes.push(...phaseEnnemie());
      }
      return lignes;
    },

    peutLancerSort: (sort: Sort): boolean => {
      if (!actif) return false;
      if (sort.puissance === 0) return false; // sorts de soutien : désactivés en v1
      if (avatar.pa < sort.coutPA) return false;
      if (estObstacle !== undefined && !ligneDeVue(estObstacle, player.grid, foe.grid)) {
        return false; // cible hors de ligne de vue
      }
      const d = distance();
      return d >= sort.porteeMin && d <= sort.porteeMax;
    },

    peutFrapper: (): boolean => actif && avatar.pa >= FRAPPE.coutPA,

    lancerSort: (sort: Sort): string[] => {
      if (!actif) return [];
      if (sort.puissance === 0) {
        // Sort de soutien : journalisé, sans coût de PA (effet non implémenté en v1).
        return [`« ${sort.nom} » est un sort de soutien : effet non implémenté en v1.`];
      }
      return attaquer(
        sort.nom,
        sort.puissance,
        sort.element,
        sort.porteeMin,
        sort.porteeMax,
        sort.coutPA,
      );
    },

    frappe: (): string[] =>
      attaquer(
        FRAPPE.nom,
        FRAPPE.puissance,
        FRAPPE.element,
        0,
        1,
        FRAPPE.coutPA,
      ),

    finDuTour: (): string[] => {
      const lignes: string[] = [];
      if (!actif) return lignes;
      lignes.push(...phaseEnnemie());
      if (actif) {
        avatar.pa = avatar.paMax; // le joueur retrouve ses PA à son tour
        avatar.pm = avatar.pmMax; // idem pour ses PM
        lignes.push("À vous de jouer.");
      }
      return lignes;
    },

    depenserPM: (): boolean => {
      if (!actif || !combatStarted) return true; // gratuit hors combat / phase préparée
      if (avatar.pm > 0) {
        avatar.pm--;
        return true;
      }
      return false; // PM épuisés : plus de pas possible ce tour-ci
    },

    etat: () => ({
      pvJoueur: avatar.pv,
      pvMaxJoueur: avatar.pvMax,
      paJoueur: avatar.pa,
      paMaxJoueur: avatar.paMax,
      pmJoueur: avatar.pm,
      pmMaxJoueur: avatar.pmMax,
      pvEnnemi: foe.foe.pv,
      pvMaxEnnemi: def.pvMax,
    }),

    distanceCible: (): number => distance(),
  };
}