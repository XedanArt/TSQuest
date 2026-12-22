/**
 * Catalogue d'objets (données pures).
 *
 * Deux familles d'objets partagent le même inventaire
 * `Record<itemId, quantité>` :
 *  - **trophées** (1 objet signature par ennemi) : souvenirs, sans stats ;
 *  - **équipements** (P2) : portent un `slot` (voir SlotId ci-dessous) et
 *    des `bonus` sur les stats primaires. L'équipement est géré par
 *    equipment.ts ; les stats effectives sont calculées à la volée par
 *    `statsEffectives()` (stats.ts) — les bonus ne sont JAMAIS additionnés
 *    en place aux stats de l'avatar (computeAvatar les écraserait
 *    à chaque montée de niveau).
 *
 * La catégorie d'affichage (volet droit du sac) est dérivée : `categorie`
 * explicite si présent, sinon « equipement » si l'objet a un `slot`,
 * sinon « ressource ».
 *
 * Le poids (`poids`) est tracé mais sans effet en v1 (l'encombrement
 * viendra plus tard).
 */

/**
 * Slot d'équipement. Les ids `arme`/`armure`/`amulette` sont conservés
 * (rétro-compatibilité des sauvegardes) ; les 5 autres ont été ajoutés
 * lors de la refonte « sac » (docs/03_systemes_jeu/25_equipement.md).
 */
export type SlotId =
  | "arme"
  | "armure"
  | "amulette"
  | "coiffe"
  | "cape"
  | "anneau"
  | "ceinture"
  | "botte";

/** Catégorie d'affichage dans le volet inventaire du sac. */
export type CategorieItem = "equipement" | "ressource" | "consommable";

/** Bonus qu'un objet peut apporter aux stats primaires. */
export type BonusStats = Partial<Record<"force" | "agilite" | "intelligence" | "chance", number>>;

/**
 * Effet d'un consommable (utilisable depuis les slots rapides de la
 * bottom bar). Seul l'effet « soin » existe pour l'instant ; d'autres
 * types (boost, réserve de PA…) viendront plus tard.
 */
export interface EffetConsommable {
  type: "soin";
  /** Points de vie rendus (plafonné aux PV max). */
  valeur: number;
  /** Cooldown après usage, en SECONDES — propre à chaque slot rapide. */
  cooldown: number;
}

export interface ItemDef {
  id: string;
  nom: string;
  description: string;
  /** Icône provisoire (emoji) : remplaçable par des assets plus tard. */
  icone?: string;
  /** Slot d'équipement ; absent = non équippable (trophée). */
  slot?: SlotId;
  /** Bonus sur les stats primaires (équipements uniquement). */
  bonus?: BonusStats;
  /** Poids (tracé en v1, sans effet). */
  poids?: number;
  /** Catégorie d'affichage du sac ; dérivée si absent (voir en-tête). */
  categorie?: CategorieItem;
  /** Effet d'un consommable ; absent = non utilisable (slot rapide vide). */
  effet?: EffetConsommable;
}

export const ITEMS: readonly ItemDef[] = [
  {
    id: "croc_de_rongeur",
    nom: "Croc du Rongeur",
    icone: "🦷",
    description: "Croc jaunissant arraché au Rongeur des Tunnels. On raconte qu'il gruge les souvenirs.",
  },
  {
    id: "braise_eternelle",
    nom: "Braise Éternelle",
    icone: "🔥",
    description: "Braise qui refuse de s'éteindre, prélevée sur une Flamme Sauvage. Tiède au toucher.",
  },
  {
    id: "essence_d_ombre",
    nom: "Essence d'Ombre",
    icone: "🌑",
    description: "Condensé sombre laissé par une Ombre Rampante. Le regard s'y perd un instant.",
  },
  {
    id: "plastron_de_croc",
    nom: "Plastron de Croc",
    icone: "🦴",
    slot: "armure",
    bonus: { force: 8 },
    poids: 4,
    description: "Plastron grossier cerclé de crocs jaunissants. Dit-on que le Rongeur le redoute.",
  },
  {
    id: "baguette_de_braise",
    nom: "Baguette de Braise",
    icone: "🪄",
    slot: "arme",
    bonus: { intelligence: 8 },
    poids: 2,
    description: "Branche toujours fumante qui refuse de brûler la main qui la tient.",
  },
  {
    id: "pendentif_ombre",
    nom: "Pendentif d'Ombre",
    icone: "🧿",
    slot: "amulette",
    bonus: { agilite: 8 },
    poids: 1,
    description: "Pierre sombre qui semble bouger du coin de l'œil.",
  },
  {
    id: "coiffe_de_croc",
    nom: "Coiffe de Croc",
    icone: "🪖",
    slot: "coiffe",
    bonus: { intelligence: 6 },
    poids: 2,
    description: "Capuche grossière cerclée de petites défenses. Le Rongeur des Tunnels la lui a laissée.",
  },
  {
    id: "cape_de_braise",
    nom: "Cape de Braise",
    icone: "🧣",
    slot: "cape",
    bonus: { force: 6 },
    poids: 1,
    description: "Étoffe noircie dont les bords restent toujours tièdes, prélevée sur une Flamme Sauvage.",
  },
  {
    id: "anneau_d_ombre",
    nom: "Anneau d'Ombre",
    icone: "💍",
    slot: "anneau",
    bonus: { chance: 6 },
    poids: 0,
    description: "Bandeau sombre qui semble absorber la lumière autour du doigt.",
  },
  // ── Consommables (slots rapides de la bottom bar) ────────────────────
  {
    id: "potion_de_soin",
    nom: "Potion de Soin",
    icone: "🧪",
    categorie: "consommable",
    effet: { type: "soin", valeur: 40, cooldown: 30 },
    description: "Fiole débordant d'un liquide écarlate. Rend 40 points de vie.",
  },
  {
    id: "grande_potion_de_soin",
    nom: "Grande Potion de Soin",
    icone: "🍶",
    categorie: "consommable",
    effet: { type: "soin", valeur: 100, cooldown: 60 },
    description: "Gourde généreuse dont la réserve semble inépuisable. Rend 100 points de vie.",
  },
];

/** Lookup par id ; `undefined` si inconnu. */
export function getItem(id: string): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}

/** Nom lisible d'un objet (repli sur l'id brut si inconnu). */
export function nomDeItem(id: string): string {
  return getItem(id)?.nom ?? id;
}

/**
 * Retire `qte` unités d'un objet de l'inventaire (copie du record).
 * La quantité ne descend jamais sous 0 ; si elle atteint 0, l'entrée est
 * supprimée du record (pas de clé à zéro qui traîne).
 */
export function perdreItem(
  inventaire: Record<string, number>,
  id: string,
  qte: number,
): Record<string, number> {
  const nouveau: Record<string, number> = { ...inventaire };
  const restante = (nouveau[id] ?? 0) - qte;
  if (restante <= 0) delete nouveau[id];
  else nouveau[id] = restante;
  return nouveau;
}

/**
 * Ajoute un butin dans l'inventaire (copie du record).
 * L'appelant garde la main sur l'identité de l'objet (ici
 * `AvatarState.inventaire` est remplacé, ce qui est sans conséquence).
 */
export function recevoirButin(
  inventaire: Record<string, number>,
  butin: Record<string, number>,
): Record<string, number> {
  const nouveau: Record<string, number> = { ...inventaire };
  for (const [id, qte] of Object.entries(butin)) {
    if (qte <= 0) continue;
    nouveau[id] = (nouveau[id] ?? 0) + qte;
  }
  return nouveau;
}