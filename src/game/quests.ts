/**
 * Système de quêtes — LOGIQUE PURE (aucun DOM, aucun effet de bord).
 *
 * Modèle :
 * - `QuestDef`     : la définition statique d'une quête (table `QUESTS`) ;
 * - `QuestEntry`   : l'état du joueur pour une quête (état + progression) ;
 * - `QuestLog`     : le « livre de quêtes » du joueur — fabrique close,
 *                    mutations explicites (accepter / progresser / valider),
 *                    sérialisable pour la sauvegarde (`serialize`/`hydrater`).
 *
 * Cycle de vie d'une quête :
 *   proposée par un PNJ → acceptée (« active ») → objectif atteint
 *   (« a_rendre ») → rendue au donneur (« terminee », récompenses versées).
 *
 * Détection des objectifs : les systèmes de jeu (combat, interaction)
 * appellent `progresTuer` / `progresParler` après un événement ; le Journal
 * et la vue de dialogue ne font que LIRE l'état via le QuestLog.
 */

/** Type d'objectif d'une quête. */
export type QuestObjectif =
  /** Batre `nombre` créatures ; `cible` = id de créature visée (absent : n'importe laquelle). */
  | { type: "tuer"; nombre: number; cible?: string }
  /** Parler à un PNJ précis. */
  | { type: "parler"; npcId: string };

/** Récompense versée à la validation (données pures, appliquées par main.ts). */
export interface QuestRecompense {
  xp: number;
  /** Butin éventuel : id d'objet → quantité (tables de `items.ts`). */
  butin?: Record<string, number>;
}

/** Définition statique d'une quête (table `QUESTS` ci-dessous). */
export interface QuestDef {
  /** Identifiant stable (clé de sauvegarde). */
  id: string;
  /** PNJ donneur (voir `game/npcs.ts`). */
  donneur: string;
  titre: string;
  /** Description proposée par le PNJ (affichée dans la vue de dialogue). */
  description: string;
  /** Résumé lisible de l'objectif (Journal, toasts). */
  objectifTexte: string;
  objectif: QuestObjectif;
  recompense: QuestRecompense;
}

/** État d'une quête côté joueur. */
export type QuestEtat = "active" | "a_rendre" | "terminee";

/** Entrée du livre de quêtes (état + progression courante). */
export interface QuestEntry {
  etat: QuestEtat;
  progression: number;
}

/** Table statique des quêtes du jeu. Une entrée = une quête complète. */
export const QUESTS: readonly QuestDef[] = [
  {
    id: "mot_pour_le_garde",
    donneur: "aline",
    titre: "Un mot pour le garde",
    description:
      "Bruno le garde n'a l'air pas si si méchant que ça. Va lui parler : j'aimerais savoir ce qui le tracasse.",
    objectifTexte: "Parle à Bruno le garde",
    objectif: { type: "parler", npcId: "bruno" },
    recompense: { xp: 25 },
  },
  {
    id: "securite_de_la_clariviere",
    donneur: "bruno",
    titre: "Sécurité de la clairière",
    description:
      "La clairière grouille de créatures. Bats-en deux pour que je puisse tenir mon poste dans de bonnes conditions.",
    objectifTexte: "Bats 2 créatures",
    objectif: { type: "tuer", nombre: 2 },
    recompense: { xp: 50, butin: { croc_de_rongeur: 1 } },
  },
];

/** Retrouve une définition de quête par son id (`undefined` si inconnue). */
export function trouverQuete(questId: string): QuestDef | undefined {
  return QUESTS.find((q) => q.id === questId);
}

/** Forme sérialisée d'une entrée (pour `localStorage`). */
type QuestsSauvees = Record<string, { etat: string; progression: number }>;

const ETATS_VALIDES: readonly string[] = ["active", "a_rendre", "terminee"];

/**
 * Le « livre de quêtes » du joueur. Fabrique close : l'état vit dans la
 * fermeture, les mutations passent par les méthodes exposées.
 */
export interface QuestLog {
  /** La quête proposée par ce PNJ et pas encore acceptée, s'il y en a une. */
  proposition(npcId: string): QuestDef | null;
  /** La quête en attente de remise à ce PNJ (« a_rendre »), s'il y en a une. */
  aRendrePour(npcId: string): QuestDef | null;
  /** Accepte une quête (no-op si déjà acceptée/inconnue). Retourne si cela a changé quelque chose. */
  accepter(questId: string): boolean;
  /** Valide une quête « a_rendre » (no-op sinon). Retourne la définition pour les récompenses. */
  valider(questId: string): QuestDef | null;
  /** Progresse les quêtes « tuer » sur la créature battue. Retourne celles devenues « a_rendre ». */
  progresTuer(foeDefId: string): QuestDef[];
  /** Progresse les quêtes « parler à ce PNJ ». Retourne celles devenues « a_rendre ». */
  progresParler(npcId: string): QuestDef[];
  /** Toutes les entrées du journal (définition + état), pour l'affichage. */
  entrees(): { def: QuestDef; entry: QuestEntry }[];
  /** Y a-t-il au moins une quête « a_rendre » ? (badge du bouton Journal) */
  aAlerte(): boolean;
  /** Sérialisation pour la sauvegarde. */
  serialize(): QuestsSauvees;
  /** Restauration défensive depuis la sauvegarde (invalide → ignoré). */
  hydrater(data: unknown): void;
  /** Remet à zéro (bouton « Nouvelle partie »). */
  reinitialiser(): void;
}

export function createQuestLog(): QuestLog {
  const entrees = new Map<string, QuestEntry>();

  const defDe = (questId: string): QuestDef | undefined => trouverQuete(questId);

  const log: QuestLog = {
    proposition(npcId) {
      for (const q of QUESTS) {
        if (q.donneur !== npcId) continue;
        if (!entrees.has(q.id)) return q;
      }
      return null;
    },

    aRendrePour(npcId) {
      for (const q of QUESTS) {
        if (q.donneur !== npcId) continue;
        const e = entrees.get(q.id);
        if (e !== undefined && e.etat === "a_rendre") return q;
      }
      return null;
    },

    accepter(questId) {
      if (defDe(questId) === undefined) return false;
      if (entrees.has(questId)) return false;
      entrees.set(questId, { etat: "active", progression: 0 });
      return true;
    },

    valider(questId) {
      const def = defDe(questId);
      if (def === undefined) return null;
      const e = entrees.get(questId);
      if (e === undefined || e.etat !== "a_rendre") return null;
      e.etat = "terminee";
      return def;
    },

    progresTuer(foeDefId) {
      const devenues: QuestDef[] = [];
      for (const q of QUESTS) {
        if (q.objectif.type !== "tuer") continue;
        const cible = q.objectif.cible;
        if (cible !== undefined && cible !== foeDefId) continue;
        const e = entrees.get(q.id);
        if (e === undefined || e.etat !== "active") continue;
        e.progression += 1;
        if (e.progression >= q.objectif.nombre) {
          e.etat = "a_rendre";
          devenues.push(q);
        }
      }
      return devenues;
    },

    progresParler(npcId) {
      const devenues: QuestDef[] = [];
      for (const q of QUESTS) {
        if (q.objectif.type !== "parler" || q.objectif.npcId !== npcId) continue;
        const e = entrees.get(q.id);
        if (e === undefined || e.etat !== "active") continue;
        e.progression += 1;
        e.etat = "a_rendre";
        devenues.push(q);
      }
      return devenues;
    },

    entrees() {
      const ordre: Record<QuestEtat, number> = { a_rendre: 0, active: 1, terminee: 2 };
      return QUESTS.flatMap((def) => {
        const entry = entrees.get(def.id);
        return entry !== undefined ? [{ def, entry }] : [];
      }).sort((a, b) => ordre[a.entry.etat] - ordre[b.entry.etat]);
    },

    aAlerte() {
      for (const e of entrees.values()) {
        if (e.etat === "a_rendre") return true;
      }
      return false;
    },

    serialize() {
      const out: QuestsSauvees = {};
      for (const [id, e] of entrees) {
        out[id] = { etat: e.etat, progression: e.progression };
      }
      return out;
    },

    hydrater(data) {
      entrees.clear();
      if (data === null || typeof data !== "object") return;
      for (const [id, brut] of Object.entries(data as QuestsSauvees)) {
        if (trouverQuete(id) === undefined) continue; // quête inconnue : ignorée
        if (typeof brut !== "object" || brut === null) continue;
        if (!ETATS_VALIDES.includes(brut.etat)) continue;
        if (!Number.isInteger(brut.progression) || brut.progression < 0) continue;
        entrees.set(id, { etat: brut.etat as QuestEtat, progression: brut.progression });
      }
    },

    reinitialiser() {
      entrees.clear();
    },
  };

  return log;
}