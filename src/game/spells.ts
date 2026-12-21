/**
 * Sorts signature (P2 — talents d'Origine).
 *
 * Source de vérité LORE : le vault Obsidian « Vesper »
 * (Avatars/Origines/SortSignature_Origine*.md). Ce fichier n'en est que la
 * traduction TECHNIQUE : données pures, aucune logique de jeu.
 *
 * Modèle Vesper : chaque Origine possède un « talent signature », décliné en
 * un sort par Voie (spécialisation). Le champ `voie` porte l'ID snake_case de
 * la Voie (voir origines.ts) ; le joueur n'a qu'UNE Voie par partie, si bien
 * que `sortsDeJoueur()` (Origine + Voie) donne exactement un sort signature.
 *
 * Convention Dofus : `coutPA` est payé au lancement (le moteur de combat, à
 * venir, gèlera la règle exacte). `porteeMin`/`porteeMax` sont en CASES.
 */
import type { ElementId, OrigineId } from "./origines";

/** Définition complète d'un sort. */
export interface Sort {
  /** Identifiant stable (snake_case, sert aux futurs effets/sauvegardes). */
  id: string;
  nom: string;
  /** Coût en Points d'Action (premier jet d'équilibrage, à valider). */
  coutPA: number;
  /** Portée minimale, en cases. */
  porteeMin: number;
  /** Portée maximale, en cases. */
  porteeMax: number;
  /**
   * Rayon de zone en cases : 0 = cible unique, 1 = croix de 5 cases,
   * 2 = carré de 13 cases… Le moteur de combat interprètera cette valeur.
   * NB : en 1v1, la zone est surtout décorative (une seule cible).
   */
  zone: number;
  /**
   * Puissance brute des dégâts (premier jet d'équilibrage).
   * `0` = sort de soutien (effet pas encore implémenté : bouton désactivé).
   */
  puissance: number;
  /** Élément des dégâts ; « neutre » = résistance de la cible ignorée. */
  element: ElementId;
  /** Effet court (lore Vesper) — affiché tel quel dans l'UI. */
  effet: string;
  origineId: OrigineId;
  /** ID snake_case de la Voie (spécialisation) dont dépend ce sort. */
  voie: string | null;
}

/**
 * Les 17 sorts signature documentés dans le vault Obsidian
 * (6 Origines × 3 Voies, sauf Nyranéide : 2 Voies).
 */
export const SORTS: readonly Sort[] = [
  // ── Catalyzer — Catalyse élémentaire ─────────────────────────────
  {
    id: "nova_pyrique",
    puissance: 14, element: "feu",
    nom: "Nova Pyrique",
    coutPA: 5, porteeMin: 0, porteeMax: 2, zone: 1,
    effet: "Explosion élémentaire : lourds dégâts de zone + Brûlure persistante au sol.",
    origineId: "catalyzer", voie: "pyroclaste",
  },
  {
    id: "arc_fulgurant",
    puissance: 10, element: "air",
    nom: "Arc Fulgurant",
    coutPA: 4, porteeMin: 1, porteeMax: 3, zone: 0,
    effet: "Éclair transperçant : dégâts + Électrocution, se propage à 2 ennemis proches.",
    origineId: "catalyzer", voie: "voltage",
  },
  {
    id: "lance_aqueuse",
    puissance: 9, element: "eau",
    nom: "Lance Aqueuse",
    coutPA: 3, porteeMin: 1, porteeMax: 4, zone: 0,
    effet: "Eau comprimée : dégâts, critique garanti si la cible est isolée.",
    origineId: "catalyzer", voie: "hydromancien",
  },

  // ── Dorvaal — Symbiose ────────────────────────────────────────────
  {
    id: "hurlement_alpha",
    puissance: 0, element: "neutre",
    nom: "Hurlement Alpha",
    coutPA: 4, porteeMin: 0, porteeMax: 0, zone: 2,
    effet: "Frénésie : bonus massif de dégâts aux créatures, attaque immédiate.",
    origineId: "dorvaal", voie: "betes_primordiales",
  },
  {
    id: "chaines_etherees",
    puissance: 0, element: "neutre",
    nom: "Chaînes Éthérées",
    coutPA: 4, porteeMin: 1, porteeMax: 3, zone: 0,
    effet: "Immobilise une cible et réduit ses PM à 0 pendant 1 tour.",
    origineId: "dorvaal", voie: "esprits_lies",
  },
  {
    id: "sanctuaire_de_pierre",
    puissance: 0, element: "terre",
    nom: "Sanctuaire de Pierre",
    coutPA: 5, porteeMin: 0, porteeMax: 2, zone: 1,
    effet: "Invoque une statue : zone de soin continu + bouclier autour d'elle.",
    origineId: "dorvaal", voie: "sculpteur",
  },

  // ── Demino — Abnégation ───────────────────────────────────────────
  {
    id: "pacte_de_chair",
    puissance: 0, element: "neutre",
    nom: "Pacte de Chair",
    coutPA: 3, porteeMin: 0, porteeMax: 4, zone: 0,
    effet: "Transfère 50 % des dégâts subis par un allié vers le Demino (2 tours).",
    origineId: "demino", voie: "gardien",
  },
  {
    id: "mur_de_bataille",
    puissance: 0, element: "terre",
    nom: "Mur de Bataille",
    coutPA: 4, porteeMin: 0, porteeMax: 2, zone: 1,
    effet: "Zone protectrice : réduit les dégâts de tous les alliés à l'intérieur.",
    origineId: "demino", voie: "bastion",
  },
  {
    id: "peau_de_roche",
    puissance: 0, element: "terre",
    nom: "Peau de Roche",
    coutPA: 3, porteeMin: 0, porteeMax: 0, zone: 0,
    effet: "Armure massive + renvoi d'une partie des dégâts subis.",
    origineId: "demino", voie: "colosse",
  },

  // ── Tyran — Trempe ────────────────────────────────────────────────
  {
    id: "execution",
    puissance: 20, element: "neutre",
    nom: "Exécution",
    coutPA: 6, porteeMin: 0, porteeMax: 1, zone: 0,
    effet: "Libère toute la Trempe accumulée : attaque capable de one-shot.",
    origineId: "tyran", voie: "veines_brisees",
  },
  {
    id: "carnage_croissant",
    puissance: 6, element: "neutre",
    nom: "Carnage Croissant",
    coutPA: 2, porteeMin: 0, porteeMax: 1, zone: 0,
    effet: "Dégâts de base augmentés à chaque attaque, cumulable jusqu'à un seuil.",
    origineId: "tyran", voie: "veines_carnage",
  },
  {
    id: "roches_vitales",
    puissance: 7, element: "terre",
    nom: "Roches Vitales",
    coutPA: 3, porteeMin: 0, porteeMax: 1, zone: 0,
    effet: "Chaque attaque rend des PV et augmente les résistances du Tyran.",
    origineId: "tyran", voie: "veines_roche",
  },

  // ── Sang Dragon — Sang Vicié ──────────────────────────────────────
  {
    id: "transfusion",
    puissance: 0, element: "eau",
    nom: "Transfusion",
    coutPA: 4, porteeMin: 0, porteeMax: 4, zone: 0,
    effet: "Soin massif monocible + purge de tous les malus de la cible.",
    origineId: "sang_dragon", voie: "hemoglobine",
  },
  {
    id: "benediction_draconique",
    puissance: 0, element: "neutre",
    nom: "Bénédiction Draconique",
    coutPA: 5, porteeMin: 0, porteeMax: 0, zone: 2,
    effet: "Buff de zone : augmente les dégâts et les soins des alliés.",
    origineId: "sang_dragon", voie: "hemototus",
  },
  {
    id: "corrompus_de_sang",
    puissance: 10, element: "neutre",
    nom: "Corrompus de Sang",
    coutPA: 5, porteeMin: 1, porteeMax: 3, zone: 1,
    effet: "Invoque des entités de sang qui explosent en poison de zone.",
    origineId: "sang_dragon", voie: "hematomanie",
  },

  // ── Nyranéide — Métarachnyde ──────────────────────────────────────
  {
    id: "toile_funeste",
    puissance: 0, element: "neutre",
    nom: "Toile Funeste",
    coutPA: 4, porteeMin: 0, porteeMax: 2, zone: 1,
    effet: "Grande toile : immobilise, ralentit et applique un poison léger.",
    origineId: "nyraneide", voie: "tisse_ombre",
  },
  {
    id: "morsure_du_neant",
    puissance: 12, element: "neutre",
    nom: "Morsure du Néant",
    coutPA: 4, porteeMin: 0, porteeMax: 3, zone: 0,
    effet: "Bond burst en forme hybride + auto-soin sur % des dégâts infligés.",
    origineId: "nyraneide", voie: "predation",
  },
];

/** Tous les sorts d'une Origine (toutes Voies confondues). */
export function sortsDeOrigine(origineId: OrigineId): readonly Sort[] {
  return SORTS.filter((s) => s.origineId === origineId);
}

/** Lookup par id stable (futurs effets, cibles, sauvegardes). */
export function getSort(id: string): Sort | undefined {
  return SORTS.find((s) => s.id === id);
}

/**
 * Sorts d'une Origine pour une Voie donnée (filtrage par id snake_case).
 */
export function sortsDeVoie(origineId: OrigineId, voie: string): readonly Sort[] {
  return SORTS.filter((s) => s.origineId === origineId && s.voie === voie);
}

/**
 * Sorts réellement utilisables par le joueur : ceux de son Origine ET de sa
 * Voie. Tant qu'aucune Voie n'est choisie (`voieId === null`, cas d'une
 * sauvegarde P2 antérieure), on retombe sur tous les sorts de l'Origine.
 */
export function sortsDeJoueur(origineId: OrigineId, voieId: string | null): readonly Sort[] {
  if (voieId === null) return sortsDeOrigine(origineId);
  return sortsDeVoie(origineId, voieId);
}