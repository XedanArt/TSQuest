/**
 * Interface de combat (P2) : panneau DOM `#combat` + hooks de la bottom bar.
 *
 * Pur DOM (pas de Pixi) : le moteur (src/game/combat.ts) est piloté par
 * les actions du joueur, puis l'état de la session (`etat()`) est relit
 * après chaque action pour rafraîchir barres, boutons et log.
 *
 * Flux : clic sur un ennemi adjacent (interaction.ts) → start(foe) ; le combat
 * est « préparé » : le joueur choisit sa place d'initiative (1ʳᵉ/2ᵉ, style
 * Dofus) dans le panneau `#combat`, puis clique « Prêt ». Le combat se passe
 * SUR LA CARTE du monde : le joueur peut y se repositionner à chaque pas
 * (chaque pas du tour de joueur coûte 1 PM, via le hook `autoriserPas` de
 * movement.ts) ; la carte est la « vue tactique », l'arène décorative est
 * désactivée. Bouton « Prêt » → session.demarrer(joueurEnPremier) → cards
 * des combattants placées dans les emplacements selon l'ordre d'initiative.
 *
 * Sorts (flow 2 temps) : clic sur un sort de la barre → sélection (case
 * surlignée) → clic sur la carte ennemie (dans le panneau `#combat`) → le
 * sort est lancé sur la cible, puis la sélection est retirée.
 *
 * L'UI d'actions est dans la BOTTOM BAR (section `.bb-combat`, construite
 * par src/systems/bottom_bar.ts) : la barre n'est plus masquée pendant un
 * combat. Le panneau `#combat` est le « bloc esthétique central » : cards
 * d'initiative + phase + distance + bouton « Continuer ». Le log du combat
 * vit en mémoire ici (tableau `lignesLog`) ; la bottom bar le recopie via
 * `getLignes()` à chaque rafraîchissement.
 */
import { startCombat, type CombatResult, type CombatSession } from "../game/combat";
import type { FoeEntity } from "../game/enemies";
import { mulberry32 } from "../game/rng";
import { sortsDeJoueur } from "../game/spells";
import type { IsFree } from "../game/pathfinding";
import type { Sort } from "../game/spells";
import type { PlayerEntity } from "../game/world";
import { PORTRAIT_PAR_ORIGINE } from "./bottom_bar";

export interface CombatUiDeps {
  /** Conteneur du panneau (div vide `#combat` dans index.html). */
  panel: HTMLElement;
  player: PlayerEntity;
  /** Prédicat « case praticable et libre » (déplacement glouton de l'ennemi). */
  isFree: IsFree;
  /** Appelé quand l'utilisateur clique « Continuer » après la fin du combat. */
  onEnd: (result: CombatResult, foe: FoeEntity) => void;
  /** Feedback visuel : appelé quand des PV sont perdus. */
  onDamage?: (cote: "joueur" | "ennemi", degats: number) => void;
  /** Obstacles de la carte : ligne de vue tactique (v1, obstacles fixes). */
  estObstacle?: (x: number, z: number) => boolean;
}

/**
 * Contrat complet exposé à la bottom bar (section `.bb-combat`) :
 * état du combat + actions. La bottom bar se contente d'afficher et de
 * relayer les clics — aucune logique de combat ici.
 */
export interface CombatUi {
  /** Un combat est-il en cours ? */
  isActive(): boolean;
  /** Démarre un combat contre cet ennemi (phase « préparée »). */
  start(foe: FoeEntity): void;
  /** Le combat a-t-il été lancé (clic « Prêt » effectué) ? */
  aCommence(): boolean;
  /** Le combat est-il terminé (victoire/défaite, en attente de « Continuer ») ? */
  estFinie(): boolean;
  /** Clé décrivant tout ce qui influence l'affichage (refresh de la barre). */
  signature(): string;
  /** Lignes du log du combat (lecture seule, cap 40). */
  getLignes(): readonly string[];
  /** Le sort d'indice donné peut-il être lancé maintenant ? */
  peutLancerSort(index: number): boolean;
  /** Sélectionne/désélectionne un sort pour le flow « cible » (no-op sinon). */
  selectionnerSort(index: number): void;
  /** Indice du sort sélectionné (flow cible), ou null. */
  sortSelectionne(): number | null;
  /** La frappe basique est-elle possible (PA suffisant) ? */
  peutFrapper(): boolean;
  /** Attaque basique neutre (no-op si le combat n'a pas commencé). */
  frapper(): void;
  /** Termine le tour du joueur (phase ennemie, PA/PM restaurés). */
  finDuTour(): void;
  /**
   * Décompte 1 PM si le tour du joueur est en cours (no-op pendant la phase
   * préparée où le mouvement est gratuit). Retourne false quand les PM sont
   * épuisés → le pas est refusé par le système de mouvement.
   */
  depenserPM(): boolean;
  /** Choisit la place d'initiative (0 = 1ʳᵉ place) pendant la phase préparée. */
  choisirPlace(rang: number): void;
  /** Le bouton « Prêt » peut-il être activé (place choisie, pas lancé/fini) ? */
  peutPreter(): boolean;
  /** Bouton « Prêt » : lance réellement le combat (initiative). */
  preter(): void;
}

/** Compteur de combats : chaque combat a sa propre graine déterministe. */
let nbCombats = 0;

export function setupCombatUi(deps: CombatUiDeps): CombatUi {
  const { panel, player } = deps;

  // ── Bloc esthétique central ⚔️ ──────────────────────────────────────────
  // Ligne 1 : deux emplacements d'initiative (cards pendant/après le combat,
  // placeholders cliquables pendant la phase préparée) + ornement central.
  // Ligne 2 : phase | distance | « Continuer ».
  panel.classList.add("combat-panel");

  const ligneInit = document.createElement("div");
  ligneInit.className = "combat-initiative";
  const slots: HTMLDivElement[] = [];
  for (let i = 0; i < 2; i++) {
    const slot = document.createElement("div");
    slot.className = "combat-slot";
    slot.addEventListener("click", () => choisirPlace(i));
    slots.push(slot);
    ligneInit.appendChild(slot);
  }
  const ornement = document.createElement("div");
  ornement.className = "combat-vs";
  ornement.textContent = "⚔️";
  ligneInit.insertBefore(ornement, slots[1]);

  // Carte ennemie : portrait emoji + barre de PV fine ; devient CIBLE
  // (clic → lance le sort sélectionné) une fois le combat commencé.
  const carteEnnemi = document.createElement("div");
  carteEnnemi.className = "combat-card";
  const portraitEnnemi = document.createElement("div");
  portraitEnnemi.className = "combat-card-portrait";
  const barreEnnemi = barre("combat-bar-fill combat-bar-fill-foe");
  carteEnnemi.append(portraitEnnemi, barreEnnemi.conteneur);
  carteEnnemi.addEventListener("click", ciblerEnnemi);

  // Carte joueur : portrait emoji + barre de PV fine + pips de PA.
  const carteJoueur = document.createElement("div");
  carteJoueur.className = "combat-card combat-card-droite";
  const portraitJoueur = document.createElement("div");
  portraitJoueur.className = "combat-card-portrait";
  const barreJoueur = barre("combat-bar-fill");
  const pipsPa = document.createElement("div");
  pipsPa.className = "combat-pa-pips";
  const pipsPm = document.createElement("div");
  pipsPm.className = "combat-pm-pips";
  carteJoueur.append(portraitJoueur, barreJoueur.conteneur, pipsPa, pipsPm);

  // Ligne 2 : phase | distance | Continuer.
  const ligne2 = document.createElement("div");
  ligne2.className = "combat-ligne2";

  const phase = document.createElement("div");
  phase.className = "combat-phase";

  const distance = document.createElement("div");
  distance.className = "combat-distance";
  distance.hidden = true;

  const bContinuer = document.createElement("button");
  bContinuer.className = "combat-btn combat-btn-continuer";
  bContinuer.textContent = "Continuer";
  bContinuer.hidden = true;

  ligne2.append(phase, distance, bContinuer);
  panel.append(ligneInit, ligne2);

  // ── État courant ────────────────────────────────────────────────────────
  let session: CombatSession | null = null;
  let foeCourant: FoeEntity | null = null;
  let fin: CombatResult | null = null;
  let finDeclaree = false;
  let actif = false;
  let commence = false;
  let place: number | null = null; // place d'initiative choisie (0 ou 1)
  let selection: number | null = null; // sort sélectionné (flow cible)
  let sortsCourants: readonly Sort[] = [];
  let lignesLog: string[] = [];
  let totalLignes = 0;
  // Finalisation automatique : dès que `fin` est déclaré, un timer appelle
  // terminerAffichage() après un court délai (le temps de lire « Victoire ! »).
  // Le bouton « Continuer » reste disponible pour finaliser immédiatement.
  let timerFin: number | null = null;

  function annulerTimerFin(): void {
    if (timerFin !== null) {
      window.clearTimeout(timerFin);
      timerFin = null;
    }
  }

  /** Ajoute une ligne au log (cap 40, le plus ancien tombe). */
  function logLigne(texte: string): void {
    lignesLog.push(texte);
    while (lignesLog.length > 40) lignesLog.shift();
    totalLignes++;
  }

  /** Pips : un losange par point maximal, remplis = disponibles. */
  function renduPips(conteneur: HTMLElement, classe: string, val: number, max: number): void {
    conteneur.textContent = "";
    for (let i = 0; i < max; i++) {
      const pip = document.createElement("span");
      pip.className = i < val ? `${classe} plein` : classe;
      conteneur.appendChild(pip);
    }
  }

  function majPips(pa: number, paMax: number, pm: number, pmMax: number): void {
    renduPips(pipsPa, "pa-pip", pa, paMax);
    renduPips(pipsPm, "pm-pip", pm, pmMax);
  }

  /**
   * (Re)prépare les deux emplacements d'initiative :
   * - phase préparée : placeholders cliquables (« 1ʳᵉ place » / « 2ᵉ place »),
   *   la place choisie est surlignée ;
   * - combat commencé : les cards y sont logées selon l'ordre d'initiative.
   */
  function afficherSlots(): void {
    for (let i = 0; i < 2; i++) {
      const slot = slots[i];
      slot.textContent = "";
      slot.classList.toggle("slot-choisi", place === i);
      slot.classList.toggle("slot-cliquable", actif && !commence);
      slot.title = actif && !commence ? "Choisir cette place d'initiative" : "";
      if (!commence && actif) {
        const ph = document.createElement("span");
        ph.className = "combat-slot-placeholder";
        ph.textContent = i === 0 ? "1ʳᵉ place" : "2ᵉ place";
        slot.appendChild(ph);
      }
    }
    if (commence && place !== null) {
      const slotJoueur = slots[place];
      const slotEnnemi = slots[place === 0 ? 1 : 0];
      slotJoueur.replaceChildren(carteJoueur);
      slotEnnemi.replaceChildren(carteEnnemi);
      carteEnnemi.classList.toggle("combat-card-cible", fin === null);
      carteEnnemi.title =
        fin !== null
          ? `${foeCourant?.foe.def.nom ?? "Ennemi"}`
          : "Cliquer pour cibler (sort sélectionné)";
    }
  }

  /** Relit la session : barres, pips, distance, phase, fin. */
  function refresh(): void {
    if (session === null) return;
    const e = session.etat();
    distance.textContent = `portée 0-1 · distance actuelle : ${session.distanceCible()}`;
    barreJoueur.remplissage.style.width = `${Math.round((e.pvJoueur / e.pvMaxJoueur) * 100)}%`;
    barreEnnemi.remplissage.style.width = `${Math.round((e.pvEnnemi / Math.max(1, e.pvMaxEnnemi)) * 100)}%`;
    barreEnnemi.conteneur.setAttribute("title", `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`);
    carteEnnemi.setAttribute("title", `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`);
    majPips(e.paJoueur, e.paMaxJoueur, e.pmJoueur, e.pmMaxJoueur);

    if (fin !== null && !finDeclaree) {
      finDeclaree = true;
      selection = null;
      phase.textContent = fin === "victoire" ? "🏆 Victoire !" : "💀 Défaite…";
      phase.classList.add(fin === "victoire" ? "phase-victoire" : "phase-defaite");
      logLigne(fin === "victoire" ? "Victoire !" : "Défaite…");
      bContinuer.hidden = false;
      afficherSlots();
      // Finalisation automatique : le mob disparaît et le joueur retrouve
      // l'état hors-combat sans aucune intervention (clic « Continuer »
      // possible immédiatement en attendant).
      annulerTimerFin();
      timerFin = window.setTimeout(() => {
        timerFin = null;
        terminerAffichage();
      }, 1500);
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

  /**
   * Flow « cible » : clique sur la carte ennemie → lance le sort sélectionné
   * (depuis la barre de sorts), puis retire la sélection. Sans sélection,
   * simple rappel dans le log.
   */
  function ciblerEnnemi(): void {
    if (!commence || fin !== null || session === null) return;
    if (selection === null) {
      logLigne("🎯 Sélectionnez d'abord un sort dans la barre de sorts.");
      return;
    }
    lancerSortParIndex(selection);
    selection = null;
    refresh();
  }

  /** Phase préparée : le joueur choisit sa place d'initiative (1ʳᵉ/2ᵉ). */
  function choisirPlace(rang: number): void {
    if (!actif || commence || fin !== null) return;
    place = rang;
    phase.textContent =
      rang === 0
        ? "⚔️ Place : 1ʳᵉ — cliquez « Prêt » pour lancer"
        : "⚔️ Place : 2ᵉ — l'ennemi ouvre ; cliquez « Prêt »";
    afficherSlots();
  }

  function terminerAffichage(): void {
    annulerTimerFin();
    const result = fin;
    const foe = foeCourant;
    actif = false;
    commence = false;
    session = null;
    distance.hidden = true;
    foeCourant = null;
    fin = null;
    finDeclaree = false;
    place = null;
    selection = null;
    sortsCourants = [];
    lignesLog = [];
    totalLignes = 0;
    carteEnnemi.classList.remove("combat-card-cible");
    phase.classList.remove("phase-victoire", "phase-defaite");
    panel.classList.remove("visible");
    afficherSlots();
    if (result !== null && foe !== null) deps.onEnd(result, foe);
  }

  bContinuer.addEventListener("click", terminerAffichage);

  // ── API publique ────────────────────────────────────────────────────────
  function start(foe: FoeEntity): void {
    if (actif) return;
    if (player.avatar === undefined) return; // pas d'avatar : pas de combat

    actif = true;
    commence = false;
    fin = null;
    finDeclaree = false;
    annulerTimerFin();
    // Place pré-sélectionnée (1ʳᵉ) : le bouton « Prêt » est immédiatement
    // actionnable ; le joueur peut encore changer en cliquant l'autre slot.
    place = 0;
    selection = null;
    foeCourant = foe;
    distance.hidden = false;
    lignesLog = [];
    totalLignes = 0;
    portraitEnnemi.textContent = foe.foe.def.emoji;
    portraitJoueur.textContent = PORTRAIT_PAR_ORIGINE[player.avatar!.origineId] ?? "👤";
    phase.textContent = "⚔️ Place : 1ʳᵉ (par défaut) — « Prêt » pour lancer ; cliquez l'autre emplacement pour changer";
    bContinuer.hidden = true;
    sortsCourants = sortsDeJoueur(player.avatar!.origineId, player.avatar!.voieId);

    // rng dédiée aux critiques : déterministe et reproductible (ADR).
    const rng = mulberry32((0xc0ffee + nbCombats * 0x9e37) >>> 0);
    nbCombats++;

    session = startCombat({
      player,
      foe,
      isFree: deps.isFree,
      estObstacle: deps.estObstacle,
      rng,
      onEnd: (result) => {
        fin = result;
      },
    });

    afficherSlots();
    panel.classList.add("visible");
    refresh();
  }

  /** Bouton « Prêt » de la bottom bar : lance réellement le combat. */
  function preter(): void {
    if (!actif || commence || fin !== null || session === null || place === null) return;
    commence = true;
    const joueurEnPremier = place === 0;
    phase.textContent = joueurEnPremier ? "⚔️ À vous de jouer" : "⚔️ L'ennemi ouvre le bal…";
    for (const l of session.demarrer(joueurEnPremier)) logLigne(l);
    afficherSlots();
    refresh();
  }

  function lancerSortParIndex(index: number): void {
    if (!commence || fin !== null || session === null) return;
    const sort = sortsCourants[index];
    if (sort === undefined) return;
    agir(() => session!.lancerSort(sort));
  }

  return {
    isActive: () => actif,
    start,
    aCommence: () => commence,
    estFinie: () => fin !== null,
    getLignes: () => lignesLog,
    peutLancerSort: (index: number) => {
      if (!commence || fin !== null || session === null) return false;
      const sort = sortsCourants[index];
      return sort !== undefined && session.peutLancerSort(sort);
    },
    selectionnerSort: (index: number) => {
      if (!commence || fin !== null || session === null) return;
      selection = selection === index ? null : index;
    },
    sortSelectionne: () => selection,
    peutFrapper: () => commence && fin === null && session !== null && session.peutFrapper(),
    frapper: () => {
      if (!commence || fin !== null || session === null) return;
      agir(() => session!.frappe());
    },
    finDuTour: () => {
      if (!commence || fin !== null || session === null) return;
      agir(() => session!.finDuTour());
    },
    depenserPM: () => (session === null ? true : session.depenserPM()),
    choisirPlace,
    peutPreter: () => actif && !commence && fin === null && place !== null,
    preter,
    signature: () => {
      if (!actif) return "0";
      if (session === null) return `1:${totalLignes}`;
      const e = session.etat();
      return `2:${commence ? 1 : 0}${fin !== null ? 1 : 0}:${totalLignes}:${e.paJoueur}:${e.pmJoueur}:${e.pvJoueur}:${e.pvEnnemi}:${session.distanceCible()}:${place ?? -1}:${selection ?? -1}`;
    },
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