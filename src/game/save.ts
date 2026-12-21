/**
 * Sauvegarde locale (localStorage).
 *
 * Principe : la sauvegarde ne contient QUE des données (seed + position).
 * Le monde étant procédural, la seed suffit à régénérer la carte à
 * l'identique. Pas de JSON externe, pas de serveur : `localStorage` est
 * la « base de données » du solo.
 *
 * Versionnage : la clé inclut un numéro de version (`:v1`). Si le format
 * évolue (P2 : inventaire, quêtes…), on incrémente la version et on gère
 * la migration (ou on repart de zéro, ce qui est acceptable en early-access).
 */

export interface SaveData {
  /** Seed de la carte : régénère le monde à l'identique. */
  seed: number;
  /** Position du joueur sur la grille. */
  x: number;
  z: number;
  /**
   * Origine choisie (P2). Optionnel : une sauvegarde P1 (sans ce champ)
   * reste valide — le joueur choisit son origine au prochain lancement.
   */
  origine?: string;
}

const SAVE_KEY = "tsquest:save:v1";

/** Sauvegarde l'état. Échec silencieux si localStorage est indisponible (navigation privée…). */
export function saveGame(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    /* stockage indisponible : le jeu continue sans sauvegarde */
  }
}

/**
 * Charge la sauvegarde. Retourne `null` si absente, corrompue ou
 * invalide (mauvais types) — l'appelant décide du comportement de repli.
 */
export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw === null) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (
      typeof data.seed !== "number" ||
      typeof data.x !== "number" ||
      typeof data.z !== "number" ||
      !Number.isFinite(data.seed) ||
      !Number.isInteger(data.x) ||
      !Number.isInteger(data.z) ||
      (data.origine !== undefined && typeof data.origine !== "string")
    ) {
      return null;
    }
    return { seed: data.seed, x: data.x, z: data.z, origine: data.origine };
  } catch {
    return null;
  }
}

/** Efface la sauvegarde (bouton « Nouvelle partie »). */
export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* rien à faire */
  }
}