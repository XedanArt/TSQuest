/**
 * Interface de combat (P2) : panneau DOM `#combat`.
 *
 * Pur DOM (pas de Pixi) : le moteur (src/game/combat.ts) est piloté par
 * les actions du joueur, puis le panneau relit l'état de la session
 * (`etat()`) après chaque action pour rafraîchir barres, boutons et log.
 *
 * Flux : clic sur un ennemi adjacent (interaction.ts) → start(foe) →
 * le panneau s'affiche, le mouvement est bloqué (combat.isActive()) →
 * à la fin, bouton « Continuer » → onEnd(result, foe) côté main.ts.
 */
import { FRAPPE, startCombat, type CombatResult, type CombatSession } from "../game/combat";
import type { FoeEntity } from "../game/enemies";
import { mulberry32 } from "../game/rng";
import { sortsDeOrigine } from "../game/spells";
import type { IsFree } from "../game/pathfinding";
import type { Sort } from "../game/spells";
import type { PlayerEntity } from "../game/world";

export interface CombatUiDeps {
  /** Conteneur du panneau (div vide `#combat` dans index.html). */
  panel: HTMLElement;
  player: PlayerEntity;
  /** Prédicat « case praticable et libre » (déplacement glouton de l'ennemi). */
  isFree: IsFree;
  /** Appelé quand l'utilisateur clique « Continuer » après la fin du combat. */
  onEnd: (result: CombatResult, foe: FoeEntity) => void;
}

export interface CombatUi {
  /** Un combat est-il en cours (panneau visible) ? */
  isActive(): boolean;
  /** Démarre un combat contre cet ennemi. */
  start(foe: FoeEntity): void;
}

/** Compteur de combats : chaque combat a sa propre graine déterministe. */
let nbCombats = 0;

export function setupCombatUi(deps: CombatUiDeps): CombatUi {
  const { panel, player } = deps;

  // ── Structure statique du panneau (construite une seule fois) ─────────
  panel.classList.add("combat-panel");

  const titre = document.createElement("div");
  titre.className = "combat-title";
  titre.textContent = "Combat";

  const pvJoueurFill = barre("combat-bar-fill");
  const pvEnnemiFill = barre("combat-bar-fill combat-bar-fill-foe");
  const lignePv = etiquette("combat-pv");
  const lignePvEnnemi = etiquette("combat-pv");
  const lignePvEnnemiLabel = document.createElement("div");
  lignePvEnnemiLabel.className = "combat-label";
  const lignePa = document.createElement("div");
  lignePa.className = "combat-pa";

  const boutons = document.createElement("div");
  boutons.className = "combat-buttons";

  const log = document.createElement("div");
  log.className = "combat-log";

  const bContinuer = document.createElement("button");
  bContinuer.className = "combat-btn";
  bContinuer.textContent = "Continuer";
  bContinuer.hidden = true;

  panel.append(titre, lignePvEnnemiLabel, pvEnnemiFill, lignePv, pvJoueurFill, lignePa, boutons, log, bContinuer);

  // ── État courant ────────────────────────────────────────────────────────
  let session: CombatSession | null = null;
  let foeCourant: FoeEntity | null = null;
  let fin: CombatResult | null = null;
  let finDeclaree = false;
  let actif = false;
  let boutonsSorts: { b: HTMLButtonElement; sort: Sort }[] = [];
  let bFrappe: HTMLButtonElement | null = null;
  let bFin: HTMLButtonElement | null = null;

  function logLigne(texte: string): void {
    const ligne = document.createElement("div");
    ligne.textContent = texte;
    log.appendChild(ligne);
    while (log.childNodes.length > 40) log.removeChild(log.firstChild!);
    log.scrollTop = log.scrollHeight;
  }

  /** Relit la session : barres, boutons, fin de combat. */
  function refresh(): void {
    if (session === null) return;
    const e = session.etat();
    pvJoueurFill.style.width = `${Math.round((e.pvJoueur / e.pvMaxJoueur) * 100)}%`;
    pvEnnemiFill.style.width = `${Math.round((e.pvEnnemi / Math.max(1, e.pvMaxEnnemi)) * 100)}%`;
    lignePv.textContent = `Vous : ${e.pvJoueur}/${e.pvMaxJoueur} PV`;
    lignePvEnnemi.textContent = `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`;
    lignePa.textContent = `PA : ${e.paJoueur}/${e.paMaxJoueur}`;

    for (const { b, sort } of boutonsSorts) {
      b.disabled = fin !== null || !session.peutLancerSort(sort);
    }
    if (bFrappe !== null) bFrappe.disabled = fin !== null || !session.peutFrapper();
    if (bFin !== null) bFin.disabled = fin !== null;

    if (fin !== null && !finDeclaree) {
      finDeclaree = true;
      logLigne(fin === "victoire" ? "Victoire !" : "Défaite…");
      bContinuer.hidden = false;
    }
  }

  function terminerAffichage(): void {
    const result = fin;
    const foe = foeCourant;
    actif = false;
    session = null;
    foeCourant = null;
    fin = null;
    finDeclaree = false;
    boutonsSorts = [];
    bFrappe = null;
    bFin = null;
    panel.classList.remove("visible");
    if (result !== null && foe !== null) deps.onEnd(result, foe);
  }

  bContinuer.addEventListener("click", terminerAffichage);

  // ── API publique ────────────────────────────────────────────────────────
  function start(foe: FoeEntity): void {
    if (actif) return;
    if (player.avatar === undefined) return; // pas d'avatar : pas de combat

    actif = true;
    fin = null;
    finDeclaree = false;
    foeCourant = foe;
    log.textContent = "";
    titre.textContent = foe.foe.def.nom;
    lignePvEnnemiLabel.textContent = foe.foe.def.nom;
    bContinuer.hidden = true;

    // rng dédiée au combat : déterministe et reproductible (ADR).
    const rng = mulberry32((0xc0ffee + nbCombats * 0x9e37) >>> 0);
    nbCombats++;

    session = startCombat({
      player,
      foe,
      isFree: deps.isFree,
      rng,
      onEnd: (result) => {
        fin = result;
      },
    });

    // Boutons des sorts de l'Origine du joueur.
    boutons.textContent = "";
    boutonsSorts = [];
    for (const sort of sortsDeOrigine(player.avatar!.origineId)) {
      const b = document.createElement("button");
      b.className = "combat-btn";
      b.textContent = `${sort.nom} (${sort.coutPA} PA)`;
      b.title = sort.effet;
      b.addEventListener("click", () => {
        if (session === null || fin !== null) return;
        for (const l of session.lancerSort(sort)) logLigne(l);
        refresh();
      });
      boutons.appendChild(b);
      boutonsSorts.push({ b, sort });
    }

    // Frappe + fin du tour.
    bFrappe = document.createElement("button");
    bFrappe.className = "combat-btn";
    bFrappe.textContent = `${FRAPPE.nom} (${FRAPPE.coutPA} PA)`;
    bFrappe.title = "Attaque basique neutre, portée 0-1 case.";
    bFrappe.addEventListener("click", () => {
      if (session === null || fin !== null) return;
      for (const l of session.frappe()) logLigne(l);
      refresh();
    });
    bFin = document.createElement("button");
    bFin.className = "combat-btn combat-btn-fin";
    bFin.textContent = "Fin du tour";
    bFin.addEventListener("click", () => {
      if (session === null || fin !== null) return;
      for (const l of session.finDuTour()) logLigne(l);
      refresh();
    });
    boutons.append(bFrappe, bFin);

    panel.classList.add("visible");
    for (const l of session.demarrer()) logLigne(l);
    refresh();
  }

  return {
    isActive: () => actif,
    start,
  };
}

/** Barre de PV (conteneur + remplissage). */
function barre(classe: string): HTMLDivElement {
  const conteneur = document.createElement("div");
  conteneur.className = "combat-bar";
  const remplissage = document.createElement("div");
  remplissage.className = classe;
  remplissage.style.width = "100%";
  conteneur.appendChild(remplissage);
  return remplissage;
}

/** Petite ligne de texte (labels PV). */
function etiquette(classe: string): HTMLDivElement {
  const div = document.createElement("div");
  div.className = classe;
  return div;
}