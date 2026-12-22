/**
 * Panneau « Sorts » : grimoire modal ouvert depuis le bouton 📖 de la
 * bottom bar. Partage le châssis commun (--panneau-largeur /
 * --panneau-hauteur) avec Inventaire, Journal, Options : la taille du
 * panneau ne change JAMAIS selon le contenu.
 *
 * Contenu : deux colonnes comme le Journal —
 * - colonne gauche : une grille FIXE de 30 cases (4 par ligne), remplie
 *   de gauche à droite par les sorts connus du joueur (selon son Origine
 *   et sa Voie) ; le reste est composé de cases vides pointillées
 *   (« plutôt des cases vides que rien du tout ») ;
 * - colonne droite : le descriptif du sort sélectionné (nom, élément,
 *   coût PA, portée, zone, puissance, effet).
 *
 * Icônes placeholder par élément (export depuis bottom_bar.ts) et
 * info-bulles identiques à la barre de sorts (infoBulleSort) : un seul
 * endroit pour décrire un sort.
 *
 * Pattern habituel : structure construite une fois, re-rendu par
 * signature (Origine / Voie du joueur), Échap ferme, clic hors panneau
 * ferme.
 */
import { wasPressed } from "../input/keyboard";
import { sortsDeJoueur } from "../game/spells";
import type { Sort } from "../game/spells";
import type { PlayerEntity, System } from "../game/world";
import { brancherTooltip } from "./tooltip";
import { infoBulleSort, ICON_PAR_ELEMENT } from "./bottom_bar";
import { rendreDeplacable } from "../ui/draggable";
import { passerAuDevant, retirerDeLaPile, estAuDevant } from "../ui/empilement_panneaux";

/** Nombre total de cases du grimoire : 4 par ligne, hauteur libre. */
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

/** « feu » → « Feu » (petite majuscule pour l'affichage du détail). */
function majuscule(mot: string): string {
  return mot.charAt(0).toUpperCase() + mot.slice(1);
}

/**
 * Monte le panneau Sorts dans `container` (le `<div id="spellbook">` du
 * body).
 */
export function setupSpellbook(player: PlayerEntity, container: HTMLElement): { api: SpellbookApi; system: System } {
  let ouvert = false;
  let lastSignature = "";
  /** ID du sort sélectionné dans la colonne gauche (null = aucun). */
  let selectionId: string | null = null;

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
  titre.textContent = "Sorts";
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "journal-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  header.append(iconeHeader, titre, btnFermer);
  const deuxColonnes = div("sorts-2col");
  const colonneGauche = div("sorts-colonne-gauche");
  const colonneDroite = div("sorts-detail");
  deuxColonnes.append(colonneGauche, colonneDroite);
  panel.append(header, deuxColonnes);
  container.appendChild(panel);
  rendreDeplacable(panel, "sorts");
  // Clic dans le panneau : le passer au premier plan (plusieurs panneaux
  // peuvent rester ouverts en même temps — voir empilement_panneaux.ts).
  container.addEventListener("pointerdown", () => passerAuDevant(container));

  /**
   * Colonne droite : descriptif complet du sort sélectionné.
   * Sélection vide → simple message en italique (case toujours visible).
   */
  function rendreDetail(sort: Sort | undefined): void {
    colonneDroite.textContent = "";
    if (sort === undefined) {
      const vide = div("sorts-detail-vide");
      vide.textContent = "Cliquez sur un sort pour voir son descriptif.";
      colonneDroite.appendChild(vide);
      return;
    }
    const titreDetail = div("sorts-detail-titre");
    titreDetail.textContent = `${sort.nom} ${ICON_PAR_ELEMENT[sort.element] ?? ""}`;
    const ligneElement = ligneDetail("Élément", majuscule(sort.element));
    const lignePa = ligneDetail("Coût", `${sort.coutPA} PA`);
    const portee =
      sort.porteeMin === sort.porteeMax
        ? `${sort.porteeMin} case`
        : `${sort.porteeMin}–${sort.porteeMax} cases`;
    const lignePortee = ligneDetail("Portée", portee);
    const ligneZone = ligneDetail(
      "Zone",
      sort.zone === 0 ? "Cible unique" : `Zone (rayon ${sort.zone})`,
    );
    const lignePuissance = ligneDetail(
      "Puissance",
      sort.puissance === 0 ? "Soutien" : String(sort.puissance),
    );
    const effet = div("sorts-detail-effet");
    effet.textContent = sort.effet;
    colonneDroite.append(titreDetail, ligneElement, lignePa, lignePortee, ligneZone, lignePuissance, effet);
  }

  /** Une ligne d'information du descriptif : « Libellé : valeur ». */
  function ligneDetail(libelle: string, valeur: string): HTMLDivElement {
    const ligne = div("sorts-detail-ligne");
    const b = document.createElement("b");
    b.textContent = `${libelle} : `;
    ligne.append(b, valeur);
    return ligne;
  }

  /** Rend les deux colonnes (grille de sorts + détail). */
  function render(): void {
    if (!ouvert) {
      container.style.display = "none";
      lastSignature = "";
      return;
    }
    container.style.display = "flex";
    lastSignature = signature();

    colonneGauche.textContent = "";
    const a = player.avatar;
    const sorts = a === undefined ? [] : sortsDeJoueur(a.origineId, a.voieId);

    // Sélection re-validée à chaque rendu : si le sort sélectionné n'est
    // plus disponible (nouvelle partie, changement de Voie), on retombe
    // sur le premier sort ou sur aucune sélection.
    if (selectionId !== null && !sorts.some((s) => s.id === selectionId)) {
      selectionId = sorts.length > 0 ? sorts[0].id : null;
    }

    const nbRemplies = Math.min(sorts.length, NB_CASES);
    for (let i = 0; i < nbRemplies; i++) {
      const sort = sorts[i];
      const casee = div(`panneau-case${sort.id === selectionId ? " sorts-case-active" : ""}`);
      casee.classList.add("clicable");
      casee.dataset.element = sort.element;
      const icone = div("panneau-case-icone");
      icone.textContent = ICON_PAR_ELEMENT[sort.element] ?? "❔";
      casee.append(icone);
      casee.addEventListener("click", () => {
        selectionId = sort.id;
        render();
      });
      brancherTooltip(casee, () => infoBulleSort(sort));
      colonneGauche.appendChild(casee);
    }
    // Cases vides : la grille fait TOUJOURS la même taille.
    for (let i = nbRemplies; i < NB_CASES; i++) {
      const vide = div("panneau-case panneau-case-vide");
      vide.textContent = "·";
      brancherTooltip(vide, () => "Emplacement libre — sort non appris");
      colonneGauche.appendChild(vide);
    }

    rendreDetail(sorts.find((s) => s.id === selectionId));
  }

  const api: SpellbookApi = {
    isOpen: () => ouvert,
    open(): void {
      ouvert = true;
      passerAuDevant(container);
      render();
    },
    close(): void {
      ouvert = false;
      selectionId = null;
      retirerDeLaPile(container);
      render();
    },
    toggle(): void {
      if (ouvert) api.close();
      else api.open();
    },
  };

  const system: System = () => {
    if (!ouvert) return;
    // Échap ne ferme que le panneau le plus au premier plan : avec plusieurs
    // panneaux ouverts, Échap les ferme un par un (du dessus vers le bas).
    if (wasPressed("Escape")) {
      if (estAuDevant(container)) api.close();
      return;
    }
    // Re-rend si l'Origine ou la Voie a changé (ex. nouvelle partie).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}