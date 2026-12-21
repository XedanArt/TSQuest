/**
 * Conversations : construction du « modèle de vue » (données pures).
 *
 * Une `Conversation` décrit CE QUE la vue de dialogue Hades-like doit
 * afficher : l'interlocuteur (nom, emoji, couleur), les lignes de texte,
 * et les actions possibles (boutons accepter / refuser / remettre une
 * quête). Aucune logique d'affichage ici : `systems/dialogue.ts` se
 * contente de rendre ce modèle.
 *
 * Règles de composition (dans l'ordre de priorité) :
 *  1. Le PNJ a une quête « a_rendre » pour ce joueur → ligne de remise
 *     + action `valider:<questId>` ;
 *  2. Le PNJ propose une quête non encore acceptée → ligne de proposition
 *     + actions `accepter:<questId>` / `refuser:<questId>` ;
 *  3. Sinon → simples lignes de dialogue, aucune action.
 */
import type { NpcDef } from "./npcs";
import type { QuestLog } from "./quests";

/** Action déclenchable depuis la vue de dialogue (bouton). */
export interface ConversationAction {
  /**
   * Identifiant structuré : `accepter:<questId>`, `refuser:<questId>`
   * ou `valider:<questId>`. Le trait de séparation est analysé par
   * `main.ts` (handler unique).
   */
  id: string;
  /** Libellé du bouton. */
  label: string;
}

/** Modèle complet d'une conversation (tout le nécessaire au rendu). */
export interface Conversation {
  interlocuteur: { nom: string; emoji: string; couleur: number };
  joueur: { nom: string; emoji: string };
  lignes: readonly string[];
  actions: readonly ConversationAction[];
}

/**
 * Construit la conversation tenue par un PNJ, en fonction de l'état du
 * livre de quêtes du joueur. Fonction pure : le QuestLog n'est pas muté
 * (la progression « parler » est déclenchée par interaction.ts AVANT).
 */
export function construireConversation(
  npc: NpcDef,
  log: QuestLog,
  joueur: { nom: string; emoji: string },
): Conversation {
  const interlocuteur = { nom: npc.name, emoji: npc.emoji, couleur: npc.color };
  const aRendre = log.aRendrePour(npc.id);
  if (aRendre !== null) {
    return {
      interlocuteur,
      joueur,
      lignes: [
        ...npc.lines,
        `Tu es revenu pour « ${aRendre.titre} ». Parfait — voici ta récompense.`,
      ],
      actions: [{ id: `valider:${aRendre.id}`, label: `Remettre « ${aRendre.titre} »` }],
    };
  }

  const proposition = log.proposition(npc.id);
  if (proposition !== null) {
    return {
      interlocuteur,
      joueur,
      lignes: [
        ...npc.lines,
        `J'ai une mission pour toi : « ${proposition.titre} ». ${proposition.description} L'acceptes-tu ?`,
      ],
      actions: [
        { id: `accepter:${proposition.id}`, label: "Accepter" },
        { id: `refuser:${proposition.id}`, label: "Refuser" },
      ],
    };
  }

  return { interlocuteur, joueur, lignes: npc.lines, actions: [] };
}