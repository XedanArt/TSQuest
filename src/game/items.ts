/**
 * Catalogue d'objets (données pures).
 *
 * Premier jet volontairement minimal (P2 étape 5) : un « trophée signature »
 * par ennemi, déposé au butin de victoire. Pas d'équipement, pas de poids,
 * pas de piles au-delà du compteur : l'inventaire est un simple
 * `Record<itemId, quantité>` porté par `AvatarState.inventaire`.
 *
 * Quand l'équipement arrivera, chaque objet recevra ici des champs
 * optionnels (`bonus?: Partial<Stats>`) et `computeAvatar` les additionnera.
 */

export interface ItemDef {
  id: string;
  nom: string;
  description: string;
}

export const ITEMS: readonly ItemDef[] = [
  {
    id: "croc_de_rongeur",
    nom: "Croc du Rongeur",
    description: "Croc jaunissant arraché au Rongeur des Tunnels. On raconte qu'il gruge les souvenirs.",
  },
  {
    id: "braise_eternelle",
    nom: "Braise Éternelle",
    description: "Braise qui refuse de s'éteindre, prélevée sur une Flamme Sauvage. Tiède au toucher.",
  },
  {
    id: "essence_d_ombre",
    nom: "Essence d'Ombre",
    description: "Condensé sombre laissé par une Ombre Rampante. Le regard s'y perd un instant.",
  },
];

/** Lookup par id ; repli sur un libellé brut pour un objet inconnu. */
export function getItem(id: string): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}

/** Nom lisible d'un objet (repli sur l'id brut si inconnu). */
export function nomDeItem(id: string): string {
  return getItem(id)?.nom ?? id;
}

/**
 * Ajoute un butin dans l'inventaire (mutation en place du record).
 * Le `Record` est copié : l'appelant garde la main sur l'identité de l'objet
 * (ici `AvatarState.inventaire` est remplacé, ce qui est sans conséquence).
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