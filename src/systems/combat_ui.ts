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
 *
 * Mise en scène (P2) : en-tête avec les deux combattants (cartes nom +
 * barre de PV, indicateurs de phase, pips de PA), boutons de sorts accentués
 * par élément, log coloré. Le feedback des coups (arène Pixi) passe par
 * deps.onDamage, calculé en comparant les PV avant/après chaque action.
 */
import { FRAPPE, startCombat, type CombatResult, type CombatSession } from "../game/combat";
import type { FoeEntity } from "../game/enemies";
import { mulberry32 } from "../game/rng";
import { nomDeVoie } from "../game/origines";
import { sortsDeJoueur } from "../game/spells";
import type { IsFree } from "../game/pathfinding";
import type { Sort } from "../game/spells";
import type { PlayerEntity } from "../game/world";
import { brancherTooltip } from "./tooltip";

export interface CombatUiDeps {
  /** Conteneur du panneau (div vide `#combat` dans index.html). */
  panel: HTMLElement;
  player: PlayerEntity;
  /** Prédicat « case praticable et libre » (déplacement glouton de l'ennemi). */
  isFree: IsFree;
  /** Appelé quand l'utilisateur clique « Continuer » après la fin du combat. */
  onEnd: (result: CombatResult, foe: FoeEntity) => void;
  /** Feedback visuel (arène) : appelé quand des PV sont perdus. */
  onDamage?: (cote: "joueur" | "ennemi", degats: number) => void;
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

  // ── Structure du panneau (en-tête combattants / actions / log) ─────────
  panel.classList.add("combat-panel");

  const entete = document.createElement("div");
  entete.className = "combat-header";

  // Carte ennemie (gauche) : nom, barre de PV, texte PV.
  const carteEnnemi = document.createElement("div");
  carteEnnemi.className = "combat-card";
  const nomEnnemi = document.createElement("div");
  nomEnnemi.className = "combat-card-nom combat-card-nom-foe";
  const barreEnnemi = barre("combat-bar-fill combat-bar-fill-foe");
  const textePvEnnemi = document.createElement("div");
  textePvEnnemi.className = "combat-card-pv";
  carteEnnemi.append(nomEnnemi, barreEnnemi.conteneur, textePvEnnemi);

  // Indicateur de phase (centre) : « Votre tour » puis résultat.
  const phase = document.createElement("div");
  phase.className = "combat-phase";

  // Carte joueur (droite) : nom, barre de PV, pips de PA.
  const carteJoueur = document.createElement("div");
  carteJoueur.className = "combat-card combat-card-droite";
  const nomJoueur = document.createElement("div");
  nomJoueur.className = "combat-card-nom combat-card-nom-joueur";
  nomJoueur.textContent = "Vous";
  const barreJoueur = barre("combat-bar-fill");
  const pipsPa = document.createElement("div");
  pipsPa.className = "combat-pa-pips";
  carteJoueur.append(nomJoueur, barreJoueur.conteneur, pipsPa);

  entete.append(carteEnnemi, phase, carteJoueur);

  const boutons = document.createElement("div");
  boutons.className = "combat-buttons";

  // Indicateur de distance joueur↔ennemi (grille du monde, pas celle de l'arène).
  const distance = document.createElement("div");
  distance.className = "combat-distance";
  distance.hidden = true;

  const log = document.createElement("div");
  log.className = "combat-log";

  const bContinuer = document.createElement("button");
  bContinuer.className = "combat-btn combat-btn-continuer";
  bContinuer.textContent = "Continuer";
  bContinuer.hidden = true;

  panel.append(entete, boutons, distance, log, bContinuer);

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

  /** Pips de PA : un losange par point maximal, remplis = disponibles. */
  function majPips(pa: number, paMax: number): void {
    pipsPa.textContent = "";
    for (let i = 0; i < paMax; i++) {
      const pip = document.createElement("span");
      pip.className = i < pa ? "pa-pip plein" : "pa-pip";
      pipsPa.appendChild(pip);
    }
  }

  /** Relit la session : barres, pips, distance, boutons, phase, fin. */
  function refresh(): void {
    if (session === null) return;
    const e = session.etat();
    distance.textContent = `portée 0-1 · distance actuelle : ${session.distanceCible()}`;
    barreJoueur.remplissage.style.width = `${Math.round((e.pvJoueur / e.pvMaxJoueur) * 100)}%`;
    barreEnnemi.remplissage.style.width = `${Math.round((e.pvEnnemi / Math.max(1, e.pvMaxEnnemi)) * 100)}%`;
    textePvEnnemi.textContent = `${e.pvEnnemi}/${e.pvMaxEnnemi} PV`;
    barreEnnemi.conteneur.setAttribute("title", `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`);
    majPips(e.paJoueur, e.paMaxJoueur);

    for (const { b, sort } of boutonsSorts) {
      b.disabled = fin !== null || !session.peutLancerSort(sort);
    }
    if (bFrappe !== null) bFrappe.disabled = fin !== null || !session.peutFrapper();
    if (bFin !== null) bFin.disabled = fin !== null;

    if (fin !== null && !finDeclaree) {
      finDeclaree = true;
      phase.textContent = fin === "victoire" ? "🏆 Victoire !" : "💀 Défaite…";
      phase.classList.add(fin === "victoire" ? "phase-victoire" : "phase-defaite");
      logLigne(fin === "victoire" ? "Victoire !" : "Défaite…");
      bContinuer.hidden = false;
    }
  }

  /**
   * Exécute une action du moteur puis notifie le feedback (arène) si des PV
   * ont baissé. Unique point d'entrée des actions : garantit que le retour
   * visuel suit exactement l'état du moteur (pas de parsing du log).
   */
  function agir(execution: () => string[]): void {
    if (session === null || fin !== null) return;
    const avant = session.etat();
    for (const l of execution()) logLigne(l);
    const apres = session.etat();
    if (deps.onDamage !== undefined) {
      if (apres.pvEnnemi < avant.pvEnnemi) deps.onDamage("ennemi", avant.pvEnnemi - apres.pvEnnemi);
      if (apres.pvJoueur < avant.pvJoueur) deps.onDamage("joueur", avant.pvJoueur - apres.pvJoueur);
    }
    refresh();
  }

  function terminerAffichage(): void {
    const result = fin;
    const foe = foeCourant;
    actif = false;
    session = null;
    distance.hidden = true;
    foeCourant = null;
    fin = null;
    finDeclaree = false;
    boutonsSorts = [];
    bFrappe = null;
    bFin = null;
    phase.classList.remove("phase-victoire", "phase-defaite");
    panel.classList.remove("visible");
    document.getElementById("hint")?.classList.remove("cache");
    document.getElementById("bottom-bar")?.classList.remove("cache");
    if (result !== null && foe !== null) deps.onEnd(result, foe);
  }

  bContinuer.addEventListener("click", terminerAffichage);

  /** Tooltip complet d'un sort : effet, coût, portée, zone, voie. */
  function infoBulleSort(sort: Sort): string {
    const portee =
      sort.porteeMin === sort.porteeMax
        ? `portée ${sort.porteeMin}`
        : `portée ${sort.porteeMin}–${sort.porteeMax}`;
    const zone = sort.zone > 0 ? ` · zone ${sort.zone}` : "";
    const voie =
      sort.voie !== null
        ? ` · Voie : ${nomDeVoie(player.avatar!.origineId, sort.voie)}`
        : "";
    return `${sort.effet} — ${sort.coutPA} PA · ${portee}${zone}${voie}`;
  }

  // ── API publique ────────────────────────────────────────────────────────
  function start(foe: FoeEntity): void {
    if (actif) return;
    if (player.avatar === undefined) return; // pas d'avatar : pas de combat

    actif = true;
    fin = null;
    finDeclaree = false;
    foeCourant = foe;
    distance.hidden = false;
    log.textContent = "";
    nomEnnemi.textContent = foe.foe.def.nom;
    phase.textContent = "⚔️ Votre tour";
    bContinuer.hidden = true;
    document.getElementById("hint")?.classList.add("cache");
    document.getElementById("bottom-bar")?.classList.add("cache");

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

    // Boutons des sorts de l'Origine du joueur (accent par élément via CSS).
    boutons.textContent = "";
    boutonsSorts = [];
    for (const sort of sortsDeJoueur(player.avatar!.origineId, player.avatar!.voieId)) {
      const b = document.createElement("button");
      b.className = "combat-btn";
      b.dataset.element = sort.element;
      b.textContent = `${sort.nom} (${sort.coutPA} PA)`;
      brancherTooltip(b, () => infoBulleSort(sort));
      b.addEventListener("click", () => agir(() => session!.lancerSort(sort)));
      boutons.appendChild(b);
      boutonsSorts.push({ b, sort });
    }

    // Frappe + fin du tour.
    bFrappe = document.createElement("button");
    bFrappe.className = "combat-btn";
    bFrappe.dataset.element = "neutre";
    bFrappe.textContent = `${FRAPPE.nom} (${FRAPPE.coutPA} PA)`;
    brancherTooltip(bFrappe, () => "Attaque basique neutre, portée 0-1 case.");
    bFrappe.addEventListener("click", () => agir(() => session!.frappe()));
    bFin = document.createElement("button");
    bFin.className = "combat-btn combat-btn-fin";
    bFin.textContent = "Fin du tour";
    bFin.addEventListener("click", () => agir(() => session!.finDuTour()));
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
function barre(classe: string): { conteneur: HTMLDivElement; remplissage: HTMLDivElement } {
  const conteneur = document.createElement("div");
  conteneur.className = "combat-bar";
  const remplissage = document.createElement("div");
  remplissage.className = classe;
  remplissage.style.width = "100%";
  conteneur.appendChild(remplissage);
  return { conteneur, remplissage };
}