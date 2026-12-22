/**
 * Progression du joueur (P2 étape 5) : XP, montée de niveau, butin.
 *
 * Formule d'XP volontairement simple et lisible (premier jet à équilibrer) :
 *
 *   xpNeededForLevel(n) = 50 + (n - 1) × 30
 *
 * c'est-à-dire le nombre de points d'XP nécessaires pour passer du niveau n
 * au niveau n+1. Le Rongeur (20 XP) demande donc 3 victoires pour le premier
 * niveau, puis la courbe s'allonge doucement.
 *
 * Décision assumée (documentée dans docs/22) : monter de niveau RECALCULE
 * l'avatar via `computeAvatar` → les PV/PM/PA sont restaurés au maximum.
 * C'est une récompense classique du genre ; un système « PV courants préservés
 * proportionnellement » viendra si le jeu le demande.
 *
 * Rien ici ne dépend du DOM ni de Pixi : données pures, testable.
 */
import type { OrigineDef } from "./origines";
import type { AvatarState } from "./stats";
import { computeAvatar } from "./stats";
import { recevoirButin } from "./items";

/** XP nécessaire pour passer du niveau `niveau` au niveau suivant. */
export function xpNeededForLevel(niveau: number): number {
  return 50 + (Math.max(1, Math.floor(niveau)) - 1) * 30;
}

/** Résultat d'un gain d'XP, utilisé par l'UI pour notifier le joueur. */
export interface GainXp {
  niveauxGagnes: number;
  nouveauNiveau: number;
}

/**
 * Applique un gain d'XP au joueur : accumulation, montée(s) de niveau,
 * restauration des ressources si niveau gagné. Mutation EN PLACE de l'avatar
 * (le composant `avatar` de l'entité garde la même référence).
 */
export function appliquerXp(
  avatar: AvatarState,
  origine: OrigineDef,
  xpGagne: number,
): GainXp {
  if (xpGagne < 0) throw new Error("xpGagne doit être positif");
  avatar.xp += xpGagne;

  let niveauxGagnes = 0;
  // Boucle : un gros gain peut franchir plusieurs paliers d'un coup.
  while (avatar.xp >= xpNeededForLevel(avatar.niveau)) {
    avatar.xp -= xpNeededForLevel(avatar.niveau);
    avatar.niveau += 1;
    niveauxGagnes += 1;
  }

  if (niveauxGagnes > 0) {
    // Recalcul complet à la nouvelle valeur. computeAvatar remet voieId à
    // null, xp à 0 et l'équipement à {} : on restaure voieId et l'équipement
    // ensuite (les bonus d'équipement survivent aux montées de niveau).
    const voieAvant = avatar.voieId;
    const equipementAvant = avatar.equipement;
    Object.assign(avatar, computeAvatar(origine, avatar.niveau));
    avatar.voieId = voieAvant;
    avatar.equipement = equipementAvant;
  }

  return { niveauxGagnes, nouveauNiveau: avatar.niveau };
}

/**
 * Applique XP + butin à l'avatar (mutation en place). C'est la fonction
 * appelée depuis le jeu après une victoire ; `appliquerXp` reste le cœur
 * testable, sans inventaire.
 */
export function appliquerXpEtButin(
  avatar: AvatarState,
  origine: OrigineDef,
  xpGagne: number,
  butin: Record<string, number>,
): GainXp {
  const voieAvant = avatar.voieId;
  const inventaireAvant = avatar.inventaire;
  const gain = appliquerXp(avatar, origine, xpGagne);
  avatar.voieId = voieAvant;
  avatar.inventaire = recevoirButin(inventaireAvant, butin);
  return gain;
}

/**
 * XP total cumulé nécessaire pour atteindre le niveau `niveau` (1 inclus) :
 * utile pour une future barre de progression « xp / seuil ».
 */
export function xpTotalPourNiveau(niveau: number): number {
  let total = 0;
  for (let n = 1; n < Math.max(1, Math.floor(niveau)); n++) total += xpNeededForLevel(n);
  return total;
}