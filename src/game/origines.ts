/**
 * Catalogue des Origines (P2 — système de classes).
 *
 * Source de vérité LORE : le vault Obsidian « Vesper » de l'auteur
 * (Avatars/Origines). Ce fichier n'en est que la traduction TECHNIQUE :
 * données pures (pas de rendu, pas de logique de jeu).
 *
 * Modèle Vesper repris ici :
 * - une Origine = un talent signature + un rôle + des Voies (spécialisations) ;
 * - les Voies sont JOUABLES depuis P2 étape 5 : le joueur en choisit UNE par
 *   partie, ce qui filtre les sorts signature disponibles (voir spells.ts).
 *
 * Convention : les stats sont de petits entiers (esprit Dofus), la croissance
 * est linéaire par niveau (simple à équilibrer, documentée dans docs/18).
 */

/** Identifiant stable d'une origine (sert aussi dans la sauvegarde). */
export type OrigineId =
  | "catalyzer"
  | "dorvaal"
  | "demino"
  | "tyran"
  | "sang_dragon"
  | "nyraneide";

/** Une Voie = spécialisation d'une origine (jouable : filtre les sorts). */
export interface Voie {
  /** Identifiant stable (snake_case, sert aux sorts et à la sauvegarde). */
  id: string;
  nom: string;
  role: string;
}

/** Définition complète d'une origine : données de base + croissance. */
export interface OrigineDef {
  id: OrigineId;
  nom: string;
  /** Nom du talent signature (lore Vesper). */
  talent: string;
  /** Rôle global en équipe/combat. */
  role: string;
  description: string;
  /** Stats de départ (niveau 1). */
  base: OrigineStats;
  /** Gain par niveau (ajouté (niveau - 1) fois). */
  croissance: OrigineStats;
  /** Résistances fixes de départ (pourcentages, 0-100). */
  resistances: Resistances;
  voies: readonly Voie[];
}

/** Ensemble des stats primaires d'une origine. */
export interface OrigineStats {
  pv: number;
  pm: number;
  pa: number;
  force: number;
  agilite: number;
  intelligence: number;
  chance: number;
}

/** Résistances élémentaires (Vesper : Feu / Eau / Terre / Air). */
export interface Resistances {
  feu: number;
  eau: number;
  terre: number;
  air: number;
}

/**
 * Élément d'un sort ou d'une attaque (P2 combat).
 * « neutre » = aucun élément : la résistance de la cible n'entre pas en compte.
 */
export type ElementId = keyof Resistances | "neutre";

/** Stats neutres de repli (origines sans définition). */
const NEUTRE: OrigineStats = {
  pv: 90, pm: 3, pa: 3,
  force: 2, agilite: 2, intelligence: 2, chance: 2,
};

const RES_NEUTRES: Resistances = { feu: 0, eau: 0, terre: 0, air: 0 };

/**
 * Les 6 origines documentées dans le vault Obsidian.
 *
 * « Paléohydre » (Origine7) est volontairement ABSENT : la note Obsidian
 * est vide, le concept n'est pas encore écrit. À ajouter ici dès que le
 * design existe (le type OrigineId s'enrichira alors d'un cas).
 */
export const ORIGINES: readonly OrigineDef[] = [
  {
    id: "catalyzer",
    nom: "Catalyzer",
    talent: "Catalyse élémentaire",
    role: "DPS distance",
    description:
      "Exo-squelette qui emmagasine feu, eau ou foudre pour les renvoyer. Fort en zone à distance, fragile au corps à corps.",
    base: { ...NEUTRE, pv: 85, intelligence: 4, force: 1 },
    croissance: { ...NEUTRE, pv: 8, intelligence: 1 },
    resistances: { feu: 5, eau: 5, terre: 0, air: 5 },
    voies: [
      { id: "pyroclaste", nom: "Pyroclaste", role: "DPS zone (brûlure persistante)" },
      { id: "voltage", nom: "Voltage", role: "DPS DoT (électrocution propagée)" },
      { id: "hydromancien", nom: "Hydromancien", role: "DPS monocible (précision)" },
    ],
  },
  {
    id: "dorvaal",
    nom: "Dorvaal",
    talent: "Symbiose",
    role: "Invocateur",
    description:
      "Dompteur né : ses créatures héritent de ses statistiques. Bêtes de chasse, esprits d'entrave ou statues de soin.",
    base: { ...NEUTRE, pv: 95, intelligence: 3, chance: 3 },
    croissance: { ...NEUTRE, pv: 9, intelligence: 1 },
    resistances: RES_NEUTRES,
    voies: [
      { id: "betes_primordiales", nom: "Bêtes primordiales", role: "DPS invocateur" },
      { id: "esprits_lies", nom: "Esprits liés", role: "Entrave / contrôle de placement" },
      { id: "sculpteur", nom: "Sculpteur", role: "Soigneur / buff" },
    ],
  },
  {
    id: "demino",
    nom: "Demino",
    talent: "Abnégation",
    role: "Tank",
    description:
      "Protecteur à l'abnégation sans faille : transfère sa défense ou ses PV à ses alliés, et peut devenir une forteresse (rempart).",
    base: { ...NEUTRE, pv: 130, force: 4, agilite: 1 },
    croissance: { ...NEUTRE, pv: 12, force: 1 },
    resistances: { feu: 0, eau: 0, terre: 10, air: 0 },
    voies: [
      { id: "gardien", nom: "Gardien", role: "Tank monocible (sacrifice ses PV)" },
      { id: "bastion", nom: "Bastion", role: "Tank zone (buff d'équipe)" },
      { id: "colosse", nom: "Colosse", role: "Tank self (dégâts selon défenses)" },
    ],
  },
  {
    id: "tyran",
    nom: "Tyran",
    talent: "Trempe",
    role: "DPS burst",
    description:
      "Plus rien à perdre : stocke les dégâts reçus et infligés pour tout relâcher d'un coup. Joue avec la vie et la mort.",
    base: { ...NEUTRE, pv: 80, force: 4, chance: 2 },
    croissance: { ...NEUTRE, pv: 7, force: 1 },
    resistances: { feu: 5, eau: 0, terre: 5, air: 0 },
    voies: [
      { id: "veines_brisees", nom: "Veines Brisées", role: "Burst (one shot, cooldown élevé)" },
      { id: "veines_carnage", nom: "Veines Carnage", role: "Auto-boost (dégâts croissants)" },
      { id: "veines_roche", nom: "Veines Roche", role: "Tanky DPS (PV ↔ dégâts)" },
    ],
  },
  {
    id: "sang_dragon",
    nom: "Sang Dragon",
    talent: "Sang Vicié",
    role: "Heal",
    description:
      "Créature bâtarde humanoïde-dragon : ses sorts à deux facettes soignent les alliés et blessent les ennemis. Faible au CaC.",
    base: { ...NEUTRE, pv: 90, intelligence: 3, chance: 3 },
    croissance: { ...NEUTRE, pv: 8, intelligence: 1 },
    resistances: { feu: 5, eau: 5, terre: 0, air: 0 },
    voies: [
      { id: "hemoglobine", nom: "Hémoglobine", role: "Heal monocible (purifie les debuffs)" },
      { id: "hemototus", nom: "Hémototus", role: "Heal moyen + buff zone" },
      { id: "hematomanie", nom: "Hématomancie", role: "Heal zone + Corrompus de sang" },
    ],
  },
  {
    id: "nyraneide",
    nom: "Nyranéide",
    talent: "Métarachnyde",
    role: "Assassin double forme",
    description:
      "Traqueuse létale : passe d'une forme humaine à hybride. Insaisissable, mobile, s'auto-soigne — mais aucune défense.",
    base: { ...NEUTRE, pv: 75, agilite: 4, force: 2 },
    croissance: { ...NEUTRE, pv: 6, agilite: 1 },
    resistances: { feu: 0, eau: 0, terre: 0, air: 5 },
    voies: [
      { id: "tisse_ombre", nom: "Tisse-Ombre", role: "Entrave, poison, contrôle" },
      { id: "predation", nom: "Prédation", role: "Auto-soin, burst mobile" },
    ],
  },
];

/** Lookup par id (utilisé par la sauvegarde et la création de personnage). */
export function getOrigine(id: string | undefined): OrigineDef | undefined {
  return ORIGINES.find((o) => o.id === id);
}

/** Les Voies d'une origine (3 par origine, sauf Nyranéide : 2). */
export function voiesDeOrigine(origineId: OrigineId): readonly Voie[] {
  return getOrigine(origineId)?.voies ?? [];
}

/**
 * Lookup d'une Voie par son id dans une origine donnée.
 * Retourne `undefined` si l'id est inconnu ou n'appartient pas à l'origine
 * (une sauvegarde ancienne ou modifiée doit alors redemander le choix).
 */
export function trouverVoie(origineId: OrigineId, voieId: string | undefined): Voie | undefined {
  if (voieId === undefined) return undefined;
  return voiesDeOrigine(origineId).find((v) => v.id === voieId);
}

/** Nom lisible d'une Voie (tooltip UI) ; repli sur l'id brut si inconnu. */
export function nomDeVoie(origineId: OrigineId, voieId: string | null): string {
  if (voieId === null) return "—";
  return trouverVoie(origineId, voieId)?.nom ?? voieId;
}

/** Comme getOrigine, mais lève une erreur explicite si l'id est inconnu. */
export function requireOrigine(id: string): OrigineDef {
  const origine = getOrigine(id);
  if (origine === undefined) throw new Error(`Origine inconnue : « ${id} »`);
  return origine;
}

/** Origine proposée par défaut si aucune sauvegarde n'existe encore. */
export const ORIGINE_DEFAUT: OrigineId = "catalyzer";