/**
 * Interface de combat (P2) : panneau DOM `#combat` + hooks de la bottom bar.
 *
 * Pur DOM (pas de Pixi) : le moteur (src/game/combat.ts) est piloté par
 * les actions du joueur, puis l'état de la session (`etat()`) est relit
 * après chaque action pour rafraîchir barres, boutons et log.
 *
 * Flux : clic sur un ennemi adjacent (interaction.ts) → start(foe) →
 * le mouvement est bloqué (combat.isActive()) ; le combat est « préparé »
 * (sorts/Frappe/Fin du tour grisés) tant que le bouton « Prêt » de la
 * bottom bar n'a pas été cliqué → clic « Prêt » → session.demarrer()
 * (initiative aléatoire) → actions du joueur → fin → « Continuer » →
 * onEnd(result, foe) côté main.ts.
 *
 * L'UI d'actions est désormais dans la BOTTOM BAR (section `.bb-combat`,
 * construite par src/systems/bottom_bar.ts) : la barre n'est plus masquée
 * pendant un combat. Le panneau `#combat` reste un réduit informatif :
 * en-tête (cartes PV + phase + pips PA), distance et bouton « Continuer ».
 * Le log du combat vit en mémoire ici (tableau `lignesLog`) ; la bottom
 * bar le recopie via `getLignes()` à chaque rafraîchissement.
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
  /** Feedback visuel (arène) : appelé quand des PV sont perdus. */
  onDamage?: (cote: "joueur" | "ennemi", degats: number) => void;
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
  /** Lance le sort d'indice donné (no-op si le combat n'a pas commencé). */
  lancerSort(index: number): void;
  /** La frappe basique est-elle possible (PA suffisant) ? */
  peutFrapper(): boolean;
  /** Attaque basique neutre (no-op si le combat n'a pas commencé). */
  frapper(): void;
  /** Termine le tour du joueur (phase ennemie, PA restaurés). */
  finDuTour(): void;
  /** Bouton « Prêt » : lance réellement le combat (initiative). */
  preter(): void;
}

/** Compteur de combats : chaque combat a sa propre graine déterministe. */
let nbCombats = 0;

export function setupCombatUi(deps: CombatUiDeps): CombatUi {
  const { panel, player } = deps;

  // ── Structure du panneau (réduit informatif) ──────────────────────────
  panel.classList.add("combat-panel");

  const entete = document.createElement("div");
  entete.className = "combat-header";

  // Carte ennemie (gauche) : portrait emoji + barre de PV fine (style Dofus).
  const carteEnnemi = document.createElement("div");
  carteEnnemi.className = "combat-card";
  const portraitEnnemi = document.createElement("div");
  portraitEnnemi.className = "combat-card-portrait";
  const barreEnnemi = barre("combat-bar-fill combat-bar-fill-foe");
  carteEnnemi.append(portraitEnnemi, barreEnnemi.conteneur);

  // Indicateur de phase (centre) : « préparé », « votre tour » puis résultat.
  const phase = document.createElement("div");
  phase.className = "combat-phase";

  // Carte joueur (droite) : portrait emoji + barre de PV fine + pips de PA.
  const carteJoueur = document.createElement("div");
  carteJoueur.className = "combat-card combat-card-droite";
  const portraitJoueur = document.createElement("div");
  portraitJoueur.className = "combat-card-portrait";
  const barreJoueur = barre("combat-bar-fill");
  const pipsPa = document.createElement("div");
  pipsPa.className = "combat-pa-pips";
  carteJoueur.append(portraitJoueur, barreJoueur.conteneur, pipsPa);

  entete.append(carteEnnemi, phase, carteJoueur);

  // Indicateur de distance joueur↔ennemi (grille du monde, pas celle de l'arène).
  const distance = document.createElement("div");
  distance.className = "combat-distance";
  distance.hidden = true;

  const bContinuer = document.createElement("button");
  bContinuer.className = "combat-btn combat-btn-continuer";
  bContinuer.textContent = "Continuer";
  bContinuer.hidden = true;

  panel.append(entete, distance, bContinuer);

  // ── État courant ────────────────────────────────────────────────────────
  let session: CombatSession | null = null;
  let foeCourant: FoeEntity | null = null;
  let fin: CombatResult | null = null;
  let finDeclaree = false;
  let actif = false;
  let commence = false;
  let sortsCourants: readonly Sort[] = [];
  let lignesLog: string[] = [];
  let totalLignes = 0;

  /** Ajoute une ligne au log (cap 40, le plus ancien tombe). */
  function logLigne(texte: string): void {
    lignesLog.push(texte);
    while (lignesLog.length > 40) lignesLog.shift();
    totalLignes++;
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

  /** Relit la session : barres, pips, distance, phase, fin. */
  function refresh(): void {
    if (session === null) return;
    const e = session.etat();
    distance.textContent = `portée 0-1 · distance actuelle : ${session.distanceCible()}`;
    barreJoueur.remplissage.style.width = `${Math.round((e.pvJoueur / e.pvMaxJoueur) * 100)}%`;
    barreEnnemi.remplissage.style.width = `${Math.round((e.pvEnnemi / Math.max(1, e.pvMaxEnnemi)) * 100)}%`;
    barreEnnemi.conteneur.setAttribute("title", `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`);
    carteEnnemi.setAttribute("title", `${foeCourant?.foe.def.nom ?? "Ennemi"} : ${e.pvEnnemi}/${e.pvMaxEnnemi} PV`);
    majPips(e.paJoueur, e.paMaxJoueur);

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
    commence = false;
    session = null;
    distance.hidden = true;
    foeCourant = null;
    fin = null;
    finDeclaree = false;
    sortsCourants = [];
    lignesLog = [];
    totalLignes = 0;
    phase.classList.remove("phase-victoire", "phase-defaite");
    panel.classList.remove("visible");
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
    foeCourant = foe;
    distance.hidden = false;
    lignesLog = [];
    totalLignes = 0;
    portraitEnnemi.textContent = foe.foe.def.emoji;
    carteEnnemi.setAttribute("title", foe.foe.def.nom);
    portraitJoueur.textContent = PORTRAIT_PAR_ORIGINE[player.avatar!.origineId] ?? "👤";
    carteJoueur.setAttribute("title", "Vous");
    phase.textContent = "⚔️ Combat préparé — cliquez sur « Prêt »";
    bContinuer.hidden = true;
    sortsCourants = sortsDeJoueur(player.avatar!.origineId, player.avatar!.voieId);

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

    panel.classList.add("visible");
    refresh();
  }

  /** Bouton « Prêt » de la bottom bar : lance réellement le combat. */
  function preter(): void {
    if (!actif || commence || fin !== null || session === null) return;
    commence = true;
    phase.textContent = "⚔️ À vous de jouer";
    for (const l of session.demarrer()) logLigne(l);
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
    lancerSort: lancerSortParIndex,
    peutFrapper: () => commence && fin === null && session !== null && session.peutFrapper(),
    frapper: () => {
      if (!commence || fin !== null || session === null) return;
      agir(() => session!.frappe());
    },
    finDuTour: () => {
      if (!commence || fin !== null || session === null) return;
      agir(() => session!.finDuTour());
    },
    preter,
    signature: () => {
      if (!actif) return "0";
      if (session === null) return `1:${totalLignes}`;
      const e = session.etat();
      return `2:${commence ? 1 : 0}${fin !== null ? 1 : 0}:${totalLignes}:${e.paJoueur}:${e.pvJoueur}:${e.pvEnnemi}:${session.distanceCible()}`;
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