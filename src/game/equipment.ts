/**
 * Équipement (logique pure) : slots, bonus agrégés, équiper/retirer.
 *
 * Décision de design (docs/03_systemes_jeu/25_equipement.md) : les bonus
 * d'équipement ne sont PAS additionnés en place aux stats de l'avatar —
 * `computeAvatar` (montée de niveau) les écraserait. `AvatarState` porte
 * un `equipement` léger (slot → id d'objet) et `statsEffectives()`
 * (stats.ts) calcule les stats effectives à la volée.
 *
 * Limites v1 assumées : seuls les bonus portent sur les 4 stats primaires ;
 * le poids est tracé mais sans effet (l'encombrement viendra plus tard).
 */
import { getItem, type BonusStats, type SlotId } from "./items";
import type { AvatarState } from "./stats";

export type { SlotId };

/** Équipement courant : slot → id d'objet. */
export type Equipement = Partial<Record<SlotId, string>>;

/**
 * Les 8 slots d'équipement, dans l'ordre « anatomique » d'affichage du
 * sac (tête → pieds). Les ids `arme`/`armure`/`amulette` sont conservés
 * pour la rétro-compatibilité des sauvegardes.
 */
export const SLOTS: readonly SlotId[] = [
  "coiffe",
  "cape",
  "amulette",
  "arme",
  "armure",
  "anneau",
  "ceinture",
  "botte",
];

/** Métadonnées d'affichage par slot (nom + icône provisoire). */
export const SLOT_META: Record<SlotId, { nom: string; icone: string }> = {
  coiffe: { nom: "Coiffe", icone: "🪖" },
  cape: { nom: "Cape", icone: "🧣" },
  amulette: { nom: "Amulette", icone: "📿" },
  arme: { nom: "Arme", icone: "🗡️" },
  armure: { nom: "Armure", icone: "🛡️" },
  anneau: { nom: "Anneau", icone: "💍" },
  ceinture: { nom: "Ceinture", icone: "🪢" },
  botte: { nom: "Botte", icone: "🥾" },
};

/**
 * Bonus totaux de tous les objets équipés. Pur : lit le catalogue via
 * `getItem`, ne mute rien.
 */
export function bonusTotaux(eq: Equipement): Required<BonusStats> {
  let force = 0;
  let agilite = 0;
  let intelligence = 0;
  let chance = 0;
  for (const slot of SLOTS) {
    const itemId = eq[slot];
    if (itemId === undefined) continue;
    const bonus = getItem(itemId)?.bonus;
    if (bonus === undefined) continue;
    force += bonus.force ?? 0;
    agilite += bonus.agilite ?? 0;
    intelligence += bonus.intelligence ?? 0;
    chance += bonus.chance ?? 0;
  }
  return { force, agilite, intelligence, chance };
}

/** Poids total de l'équipement (tracé en v1, sans effet pour l'instant). */
export function poidsTotal(eq: Equipement): number {
  let total = 0;
  for (const slot of SLOTS) {
    const itemId = eq[slot];
    if (itemId === undefined) continue;
    total += getItem(itemId)?.poids ?? 0;
  }
  return total;
}

/**
 * Équipe un objet : retire 1 de l'inventaire et le place dans le slot ;
 * l'ancien objet du slot retourne à l'inventaire (échange).
 * Retourne `false` si l'objet est inconnu, n'a pas le bon `slot`, ou
 * n'est pas possédé.
 */
export function equiper(avatar: AvatarState, slot: SlotId, itemId: string): boolean {
  const def = getItem(itemId);
  if (def === undefined || def.slot !== slot) return false;
  const qte = avatar.inventaire[itemId] ?? 0;
  if (qte <= 0 || avatar.equipement[slot] === itemId) return false;

  avatar.inventaire[itemId] = qte - 1;
  if (avatar.inventaire[itemId] <= 0) delete avatar.inventaire[itemId];
  const ancien = avatar.equipement[slot];
  if (ancien !== undefined) avatar.inventaire[ancien] = (avatar.inventaire[ancien] ?? 0) + 1;
  avatar.equipement[slot] = itemId;
  return true;
}

/** Retire l'objet d'un slot (retour à l'inventaire). `false` si slot vide. */
export function retirer(avatar: AvatarState, slot: SlotId): boolean {
  const itemId = avatar.equipement[slot];
  if (itemId === undefined) return false;
  delete avatar.equipement[slot];
  avatar.inventaire[itemId] = (avatar.inventaire[itemId] ?? 0) + 1;
  return true;
}