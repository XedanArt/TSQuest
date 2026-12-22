/**
 * Stats de l'avatar (P2 — système de classes).
 *
 * Modèle de données (inspiré du template Obsidian « Avatar_Stats_Template ») :
 * - Vitals : PV / PM / PA — ressources de jeu, pas des « stats » comparables ;
 * - Stats primaires : Force, Agilité, Intelligence, Chance ;
 * - Résistances : Feu, Eau, Terre, Air (Vesper).
 *
 * Tout est DONNÉES PURES : aucune méthode, aucun état global. Les systèmes
 * lisent/écrivent `player.avatar` ; le jour où un équipement arrive, il
 * s'ajoutera comme un multiplicateur/sommeur ici (et nulle part ailleurs).
 */
import type { OrigineDef, OrigineId, Resistances } from "./origines";
import { bonusTotaux, type Equipement } from "./equipment";

/** État complet d'un avatar, attaché à l'entité joueur (`Components.avatar`). */
export interface AvatarState {
  origineId: OrigineId;
  /** Voie (spécialisation) choisie ; `null` = aucune (sauvegarde P2 antérieure). */
  voieId: string | null;
  niveau: number;
  /** Points d'expérience cumulés ( progression : voir progression.ts ). */
  xp: number;
  /** Ressources courantes. */
  pv: number;
  pm: number;
  pa: number;
  /** Maximums (pour affichage « x/y » et futurs heal/dommages). */
  pvMax: number;
  pmMax: number;
  paMax: number;
  /** Stats primaires. */
  force: number;
  agilite: number;
  intelligence: number;
  chance: number;
  /** Résistances élémentaires, en pourcentages (0-100). */
  resistances: Resistances;
  /** Butin accumulé : id d'objet → nombre possédé (voir items.ts). */
  inventaire: Record<string, number>;
  /**
   * Équipement courant (slot → id d'objet). Les bonus ne sont JAMAIS
   * additionnés ici en place (computeAvatar les écraserait à la montée de
   * niveau) : voir `statsEffectives` ci-dessous.
   */
  equipement: Equipement;
}

/**
 * Construit l'état d'un avatar à un niveau donné.
 *
 * Croissance linéaire : `valeur(niveau) = base + croissance × (niveau - 1)`.
 * Le niveau 1 correspond exactement aux valeurs de l'Origine (Obsidian).
 */
export function computeAvatar(origine: OrigineDef, niveau: number): AvatarState {
  const n = Math.max(1, Math.floor(niveau));
  const g = origine.croissance;
  const b = origine.base;
  const pvMax = b.pv + g.pv * (n - 1);
  return {
    origineId: origine.id,
    voieId: null,
    niveau: n,
    xp: 0,
    pv: pvMax,
    pm: b.pm + g.pm * (n - 1),
    pa: b.pa + g.pa * (n - 1),
    pvMax,
    pmMax: b.pm + g.pm * (n - 1),
    paMax: b.pa + g.pa * (n - 1),
    force: b.force + g.force * (n - 1),
    agilite: b.agilite + g.agilite * (n - 1),
    intelligence: b.intelligence + g.intelligence * (n - 1),
    chance: b.chance + g.chance * (n - 1),
    resistances: { ...origine.resistances },
    inventaire: {},
    equipement: {},
  };
}

/**
 * Stats effectives = stats de base + bonus d'équipement.
 *
 * Les bonus d'équipement ne sont PAS additionnés en place à `avatar.force`
 * etc. : `computeAvatar` (montée de niveau) les écraserait. Cette fonction
 * est LE point où les bonus s'appliquent (fiche personnage, combat).
 * Pure : retourne un nouvel objet, ne mute pas l'avatar.
 */
export function statsEffectives(avatar: AvatarState): AvatarState {
  const b = bonusTotaux(avatar.equipement);
  return {
    ...avatar,
    force: avatar.force + b.force,
    agilite: avatar.agilite + b.agilite,
    intelligence: avatar.intelligence + b.intelligence,
    chance: avatar.chance + b.chance,
  };
}

/**
 * Formule de dégâts d'un sort (placeholder équilibré, version P2).
 *
 *   dégâts = puissance × (1 + statPrincipal / 100) × (1 - résistance / 100)
 *
 * - `puissance` : puissance de base du sort (à venir avec les sorts, P2) ;
 * - `statPrincipal` : la stat liée au sort (Int, Force…) ;
 * - résistance bornée à 75 % (pas d'invulnérabilité par empilement).
 *
 * Volontairement simple et lisible : l'équilibrage fin viendra avec les sorts.
 */
export function computeSpellDamage(
  puissance: number,
  statPrincipal: number,
  resistanceCible: number,
): number {
  const res = Math.min(Math.max(resistanceCible, 0), 75);
  return Math.max(1, Math.round(puissance * (1 + statPrincipal / 100) * (1 - res / 100)));
}

/**
 * Chance critique (%) en fonction de l'Agilité. Placeholder documenté :
 * 5 % de base + 1 % par point d'Agilité, plafonné à 50 %.
 */
export function critChance(agilite: number): number {
  return Math.min(50, 5 + agilite);
}

/**
 * Stat principale d'une origine (utilisée par les sorts et la fiche Personnage) :
 * celle qui domine le plus par rapport aux autres.
 */
export function mainStat(a: AvatarState): { nom: string; valeur: number } {
  const entries: Array<[string, number]> = [
    ["Force", a.force],
    ["Agilité", a.agilite],
    ["Intelligence", a.intelligence],
    ["Chance", a.chance],
  ];
  let best = entries[0];
  for (const e of entries) if (e[1] > best[1]) best = e;
  return { nom: best[0], valeur: best[1] };
}