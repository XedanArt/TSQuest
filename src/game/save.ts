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

import { getItem } from "./items";
import { SLOTS, type Equipement } from "./equipment";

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
  /**
   * Voie (spécialisation) choisie (P2 étape 5). Optionnel : une sauvegarde
   * sans ce champ reste valide — le joueur choisit sa voie au prochain lancement.
   */
  voie?: string;
  /** Niveau et XP (P2 étape 5) — absents des sauvegardes P2 initiales. */
  niveau?: number;
  xp?: number;
  /** Butin : id d'objet → quantité (P2 étape 5). */
  inventaire?: Record<string, number>;
  /**
   * Livre de quêtes (P2 étape 7) : id de quête → état. Optionnel : une
   * sauvegarde sans ce champ reste valide (aucune quête acceptée).
   */
  quetes?: Record<string, { etat: string; progression: number }>;
  /**
   * Équipement (P2 étape 8) : slot → id d'objet. Optionnel : une sauvegarde
   * sans ce champ reste valide (aucun équipement). La validation refuse un
   * slot inconnu ou un objet qui n'existe pas / n'a pas le bon slot.
   */
  equipement?: Equipement;
  /**
   * Zone courante (multi-maps). Optionnel : une sauvegarde sans ce champ
   * reste valide — le joueur démarre dans la zone par défaut (« plaine »).
   */
  mapId?: string;
  /**
   * Slots rapides de la bottom bar : 4 entrées (id de consommable ou
   * null). Optionnel : une sauvegarde sans ce champ reste valide (slots
   * vides). La validation refuse une longueur ≠ 4 ou un id d'objet
   * inexistant / non consommable.
   */
  slotsRapides?: (string | null)[];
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
      (data.origine !== undefined && typeof data.origine !== "string") ||
      (data.voie !== undefined && typeof data.voie !== "string") ||
      (data.niveau !== undefined && (!Number.isInteger(data.niveau) || data.niveau < 1)) ||
      (data.xp !== undefined && (!Number.isInteger(data.xp) || data.xp < 0)) ||
      (data.inventaire !== undefined && !inventaireValide(data.inventaire)) ||
      (data.quetes !== undefined && !quetesValides(data.quetes)) ||
      (data.equipement !== undefined && !equipementValide(data.equipement)) ||
      (data.mapId !== undefined && typeof data.mapId !== "string") ||
      (data.slotsRapides !== undefined && !slotsRapidesValides(data.slotsRapides))
    ) {
      return null;
    }
    return {
      seed: data.seed,
      x: data.x,
      z: data.z,
      origine: data.origine,
      voie: data.voie,
      niveau: data.niveau,
      xp: data.xp,
      inventaire: data.inventaire,
      quetes: data.quetes,
      equipement: data.equipement,
      mapId: data.mapId,
      slotsRapides: data.slotsRapides,
    };
  } catch {
    return null;
  }
}

/** Validation d'un inventaire : objet dont toutes les valeurs sont des entiers ≥ 0. */
function inventaireValide(inv: unknown): boolean {
  if (typeof inv !== "object" || inv === null || Array.isArray(inv)) return false;
  return Object.values(inv as Record<string, unknown>).every(
    (q) => typeof q === "number" && Number.isInteger(q) && q >= 0,
  );
}

/** Validation d'un livre de quêtes : objet dont chaque valeur a un état connu et une progression entière ≥ 0. */
const ETATS_QUETES_VALIDES: readonly string[] = ["active", "a_rendre", "terminee"];

function quetesValides(quetes: unknown): boolean {
  if (typeof quetes !== "object" || quetes === null || Array.isArray(quetes)) return false;
  return Object.values(quetes as Record<string, unknown>).every((v) => {
    if (typeof v !== "object" || v === null) return false;
    const e = v as { etat?: unknown; progression?: unknown };
    return (
      typeof e.etat === "string" &&
      ETATS_QUETES_VALIDES.includes(e.etat) &&
      typeof e.progression === "number" &&
      Number.isInteger(e.progression) &&
      e.progression >= 0
    );
  });
}

/**
 * Validation de l'équipement : objet dont chaque clé est un slot connu et
 * chaque valeur un id d'objet existant dont le `slot` correspond à la clé.
 */
function equipementValide(eq: unknown): boolean {
  if (typeof eq !== "object" || eq === null || Array.isArray(eq)) return false;
  return Object.entries(eq as Record<string, unknown>).every(([slot, itemId]) => {
    if (!SLOTS.includes(slot as (typeof SLOTS)[number])) return false;
    if (typeof itemId !== "string") return false;
    return getItem(itemId)?.slot === slot;
  });
}

/**
 * Validation des slots rapides : tableau de 4 entrées, chacune `null` ou
 * l'id d'un objet existant de catégorie « consommable ».
 */
function slotsRapidesValides(slots: unknown): boolean {
  if (!Array.isArray(slots) || slots.length !== 4) return false;
  return slots.every((s) => {
    if (s === null) return true;
    return typeof s === "string" && getItem(s)?.categorie === "consommable";
  });
}

/** Efface la sauvegarde (bouton « Nouvelle partie »). */
export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* rien à faire */
  }
}