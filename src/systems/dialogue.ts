/**
 * Dialogue « vue Hades » : overlay plein écran au-dessus du canvas.
 *
 * Composition (cf. Hades / Hades II) : l'interlocuteur en face (haut),
 * le rectangle de texte AU CENTRE entre les deux, le joueur au premier
 * plan (bas), et — le cas échéant — les boutons d'action (Accepter /
 * Refuser / Remettre une quête) SOUS le rectangle.
 *
 * Le système reste « bête » : il rend un modèle `Conversation` (voir
 * `game/conversations.ts`, données pures) une ligne à la fois. L'avancement
 * se fait au clic (le conteneur est `pointer-events:none`, les clics
 * traversent vers le canvas → interaction.ts → dialogue.advance()) ou au
 * clavier (Espace/Entrée/E ; Échap ferme).
 *
 * Les boutons d'action, eux, captent réellement les clics
 * (`pointer-events:auto`) : cliquer l'un d'eux déclenche `onAction(id)`
 * puis ferme la conversation.
 */
import type { Conversation } from "../game/conversations";
import { wasPressed } from "../input/keyboard";
import type { System } from "../game/world";

export interface DialogueApi {
  /** Le dialogue est-il ouvert ? (l'interaction redirige alors les clics) */
  isOpen(): boolean;
  /** Ouvre une conversation (première ligne). `onAction` reçoit l'id du bouton cliqué. */
  start(conv: Conversation, onAction?: (actionId: string) => void): void;
  /** Avance d'une ligne ; ferme sur la dernière si aucune action n'est proposée. */
  advance(): void;
  /** Ferme immédiatement (Échap, nouvelle partie…). */
  close(): void;
}

/** Petit helper DOM local (pas de dépendance aux autres systèmes d'UI). */
function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Portrait rond : anneau coloré + emoji (placeholderAsset, cf. bottom_bar). */
function coté(cls: string, emoji: string, nom: string, couleur: number | null): HTMLDivElement {
  const bloc = div(`dl-cote ${cls}`);
  const portrait = div("dl-portrait");
  if (couleur !== null) {
    const hex = `#${couleur.toString(16).padStart(6, "0")}`;
    portrait.style.borderColor = hex;
    portrait.style.boxShadow = `0 0 18px ${hex}55`;
  }
  portrait.textContent = emoji;
  const label = div("dl-nom");
  label.textContent = nom;
  bloc.append(portrait, label);
  return bloc;
}

export function setupDialogue(box: HTMLElement): { system: System; api: DialogueApi } {
  let current: Conversation | null = null;
  let lineIndex = 0;
  let onAction: ((actionId: string) => void) | undefined;

  const hide = (): void => {
    current = null;
    lineIndex = 0;
    onAction = undefined;
    box.style.display = "none";
    box.textContent = "";
  };

  const render = (): void => {
    if (current === null) return;
    box.textContent = "";
    box.style.display = "flex";

    const scene = div("dl-scene");

    // ── Interlocuteur en face (haut) ────────────────────────────────────
    scene.appendChild(coté("dl-cote-npc", current.interlocuteur.emoji, current.interlocuteur.nom, current.interlocuteur.couleur));

    // ── Rectangle de texte AU CENTRE ─────────────────────────────────────
    const boîte = div("dl-boîte");
    const texte = div("dl-texte");
    const ligne = current.lignes[lineIndex];
    texte.textContent = ligne !== undefined ? ligne : "";
    const pied = div("dl-footer");
    const derniere = lineIndex >= current.lignes.length - 1;
    pied.textContent =
      !derniere
        ? `Clic / Espace — continuer (${lineIndex + 1}/${current.lignes.length})`
        : current.actions.length > 0
          ? "Choisis une réponse ci-dessous"
          : "Clic / Espace — fermer";
    boîte.append(texte, pied);
    scene.appendChild(boîte);

    // ── Boutons d'action (sous le rectangle, si quête proposée) ─────────
    if (derniere && current.actions.length > 0) {
      const actions = div("dl-actions");
      for (const action of current.actions) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "dl-action";
        b.textContent = action.label;
        b.addEventListener("click", () => {
          const callback = onAction;
          hide();
          callback?.(action.id);
        });
        actions.appendChild(b);
      }
      scene.appendChild(actions);
    }

    // ── Joueur au premier plan (bas) ────────────────────────────────────
    scene.appendChild(coté("dl-cote-joueur", current.joueur.emoji, current.joueur.nom, null));

    box.appendChild(scene);
  };

  const api: DialogueApi = {
    isOpen: () => current !== null,
    start(conv, callback): void {
      current = conv;
      lineIndex = 0;
      onAction = callback;
      render();
    },
    advance(): void {
      if (current === null) return;
      lineIndex += 1;
      if (lineIndex >= current.lignes.length) {
        // Dernière ligne : on ferme, SAUF si des actions sont proposées
        // (le joueur doit alors choisir un bouton).
        if (current.actions.length === 0) hide();
        else lineIndex = current.lignes.length - 1;
        return;
      }
      render();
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