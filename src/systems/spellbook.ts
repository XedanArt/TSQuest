/**
 * Panneau « Sorts » : grimoire modal ouvert depuis le bouton 📖 de la
 * bottom bar. Partage le châssis commun (--panneau-largeur /
 * --panneau-hauteur) avec Inventaire, Journal, Options : la taille du
 * panneau ne change JAMAIS selon le contenu.
 *
 * Contenu : une grille FIXE de 30 cases (3 rangées × 10 colonnes, même
 * lecture que la barre de sorts de la bottom bar). Les sorts connus du
 * joueur (selon son Origine et sa Voie) remplissent les cases de gauche
 * à droite ; le reste est composé de cases vides pointillées (« plutôt
 * des cases vides que rien du tout »).
 *
 * Icônes placeholder par élément (export depuis bottom_bar.ts) et
 * tooltips identiques à la barre de sorts (infoBulleSort) : un seul
 * endroit pour décrire un sort.
 *
 * Pattern habituel : structure construite une fois, re-rendu par
 * signature (Origine / Voie du joueur), Échap ferme, clic hors panneau
 * ferme.
 */
import { wasPressed } from "../input/keyboard";
import { sortsDeJoueur } from "../game/spells";
import type { PlayerEntity, System } from "../game/world";
import { brancherTooltip } from "./tooltip";
import { infoBulleSort, ICON_PAR_ELEMENT } from "./bottom_bar";

/** Nombre total de cases du grimoire : 3 rangées × 10 colonnes, comme
 *  la barre de sorts de la bottom bar. */
const NB_CASES = 30;

export interface SpellbookApi {
  /** Le grimoire est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le panneau (rend si nécessaire). */
  open(): void;
  /** Ferme le panneau. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton 📖). */
  toggle(): void;
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/**
 * Monte le panneau Sorts dans `container` (le `<div id="spellbook">` du
 * body).
 */
export function setupSpellbook(player: PlayerEntity, container: HTMLElement): { api: SpellbookApi; system: System } {
  let ouvert = false;
  let lastSignature = "";

  const signature = (): string => {
    if (!ouvert) return "fermé";
    const a = player.avatar;
    return a === undefined ? "sans-avatar" : `${a.origineId}|${a.voieId ?? "aucune"}`;
  };

  // ── Construction de la structure (une seule fois) ──────────────────────
  container.textContent = "";
  const panel = div("journal-panel");
  const header = div("journal-header");
  const iconeHeader = div("panneau-icone");
  iconeHeader.textContent = "📖";
  const titre = div("journal-titre");
  titre.textContent = "Sorts — sorts connus";
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "journal-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  header.append(iconeHeader, titre, btnFermer);
  const contenu = div("grille-cases");
  panel.append(header, contenu);
  container.appendChild(panel);
  container.addEventListener("click", (e) => {
    // Clic hors du panneau (sur le voile) : fermeture.
    if (e.target === container) api.close();
  });

  /** Rend la grille de sorts (cases remplies puis cases vides fixes). */
  function render(): void {
    if (!ouvert) {
      container.style.display = "none";
      lastSignature = "";
      return;
    }
    container.style.display = "flex";
    lastSignature = signature();

    contenu.textContent = "";
    const a = player.avatar;
    const sorts = a === undefined ? [] : sortsDeJoueur(a.origineId, a.voieId);

    const nbRemplies = Math.min(sorts.length, NB_CASES);
    for (let i = 0; i < nbRemplies; i++) {
      const sort = sorts[i];
      const casee = div("panneau-case");
      casee.dataset.element = sort.element;
      const icone = div("panneau-case-icone");
      icone.textContent = ICON_PAR_ELEMENT[sort.element] ?? "❔";
      const nom = div("panneau-case-nom");
      nom.textContent = sort.nom;
      casee.append(icone, nom);
      brancherTooltip(casee, () => infoBulleSort(sort));
      contenu.appendChild(casee);
    }
    // Cases vides : la grille fait TOUJOURS la même taille.
    for (let i = nbRemplies; i < NB_CASES; i++) {
      const vide = div("panneau-case panneau-case-vide");
      vide.textContent = "·";
      brancherTooltip(vide, () => "Emplacement libre — sort non appris");
      contenu.appendChild(vide);
    }
  }

  const api: SpellbookApi = {
    isOpen: () => ouvert,
    open(): void {
      ouvert = true;
      render();
    },
    close(): void {
      ouvert = false;
      render();
    },
    toggle(): void {
      if (ouvert) api.close();
      else api.open();
    },
  };

  const system: System = () => {
    if (!ouvert) return;
    if (wasPressed("Escape")) {
      api.close();
      return;
    }
    // Re-rend si l'Origine ou la Voie a changé (ex. nouvelle partie).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}