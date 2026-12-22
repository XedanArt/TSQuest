/**
 * Panneau « Options » : placeholder ouvert depuis le bouton ⚙️ de la
 * bottom bar. Partage le châssis commun (--panneau-largeur /
 * --panneau-hauteur) avec Inventaire, Journal, Sorts : la taille du
 * panneau est figée même vide.
 *
 * Contenu : message « bientôt » (réglages audio / affichage / contrôles
 * à venir). Le châssis est déjà en place pour accueillir de vrais
 * réglages sans rien redimensionner.
 */
import { wasPressed } from "../input/keyboard";
import type { System } from "../game/world";
import { rendreDeplacable } from "../ui/draggable";
import { passerAuDevant, retirerDeLaPile, estAuDevant } from "../ui/empilement_panneaux";

export interface OptionsApi {
  /** Le panneau Options est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le panneau (rend si nécessaire). */
  open(): void;
  /** Ferme le panneau. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton ⚙️). */
  toggle(): void;
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/**
 * Monte le panneau Options dans `container` (le `<div id="options">` du
 * body).
 */
export function setupOptions(container: HTMLElement): { api: OptionsApi; system: System } {
  let ouvert = false;
  let monte = false;

  /** Monte la structure UNE seule fois (châssis + placeholder). */
  function monter(): void {
    if (monte) return;
    monte = true;
    container.textContent = "";
    const panel = div("journal-panel");
    const header = div("journal-header");
    const iconeHeader = div("panneau-icone");
    iconeHeader.textContent = "⚙️";
    const titre = div("journal-titre");
    titre.textContent = "Options";
    const btnFermer = document.createElement("button");
    btnFermer.type = "button";
    btnFermer.className = "journal-fermer";
    btnFermer.textContent = "✕";
    btnFermer.title = "Fermer (Échap)";
    btnFermer.addEventListener("click", () => api.close());
    header.append(iconeHeader, titre, btnFermer);
    const contenu = div("panneau-scroll");
    const vide = div("journal-vide");
    vide.textContent = "Bientôt : réglages audio, affichage et contrôles.";
    contenu.appendChild(vide);
    panel.append(header, contenu);
    container.appendChild(panel);
    rendreDeplacable(panel, "options");
    // Clic dans le panneau : le passer au premier plan (plusieurs panneaux
    // peuvent rester ouverts en même temps — voir empilement_panneaux.ts).
    container.addEventListener("pointerdown", () => passerAuDevant(container));
  }

  const api: OptionsApi = {
    isOpen: () => ouvert,
    open(): void {
      ouvert = true;
      monter();
      passerAuDevant(container);
      container.style.display = "flex";
    },
    close(): void {
      ouvert = false;
      retirerDeLaPile(container);
      container.style.display = "none";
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
    if (wasPressed("Escape") && estAuDevant(container)) api.close();
  };

  return { api, system };
}