/**
 * Dialogue : boîte DOM au-dessus du canvas (cf. ADR-005 : l'UI texte reste
 * du HTML/CSS, pas du rendu Pixi — texte net, sélectionnable, accessible).
 *
 * Le système est « bête » : il affiche une ligne à la fois et avance au
 * clic (via interaction.ts) ou au clavier (Espace/Entrée/E, Échap pour
 * fermer). Le contenu vient des tables de données (game/npcs.ts).
 */
import type { NpcDef } from "../game/npcs";
import { wasPressed } from "../input/keyboard";
import type { System } from "../game/world";

export interface DialogueApi {
  /** Le dialogue est-il ouvert ? (l'interaction redirige alors les clics) */
  isOpen(): boolean;
  /** Ouvre le dialogue d'un PNJ (première ligne). */
  start(def: NpcDef): void;
  /** Avance d'une ligne ; ferme le dialogue sur la dernière. */
  advance(): void;
  /** Ferme immédiatement (Échap, nouvelle partie…). */
  close(): void;
}

export function setupDialogue(box: HTMLElement): { system: System; api: DialogueApi } {
  let current: NpcDef | null = null;
  let lineIndex = 0;

  const hide = (): void => {
    current = null;
    lineIndex = 0;
    box.style.display = "none";
    box.textContent = "";
  };

  const render = (): void => {
    if (current === null) return;
    box.textContent = "";
    box.style.display = "block";

    const name = document.createElement("div");
    name.className = "dialogue-name";
    name.textContent = current.name;

    const text = document.createElement("div");
    text.className = "dialogue-text";
    const line = current.lines[lineIndex];
    text.textContent = line !== undefined ? line : "";

    const footer = document.createElement("div");
    footer.className = "dialogue-footer";
    footer.textContent =
      lineIndex < current.lines.length - 1
        ? `Clic / Espace — continuer (${lineIndex + 1}/${current.lines.length})`
        : `Clic / Espace — fermer`;

    box.append(name, text, footer);
  };

  const api: DialogueApi = {
    isOpen: () => current !== null,
    start(def: NpcDef): void {
      current = def;
      lineIndex = 0;
      render();
    },
    advance(): void {
      if (current === null) return;
      lineIndex += 1;
      if (lineIndex >= current.lines.length) hide();
      else render();
    },
    close(): void {
      hide();
    },
  };

  const system: System = () => {
    if (current === null) return;
    if (wasPressed("Escape")) {
      api.close();
      return;
    }
    if (wasPressed("Space") || wasPressed("Enter") || wasPressed("KeyE")) {
      api.advance();
    }
  };

  return { system, api };
}