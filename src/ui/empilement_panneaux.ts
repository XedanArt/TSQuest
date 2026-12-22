/**
 * Empilement des panneaux (Personnage, Inventaire, Journal, Sorts,
 * Options) : permet d'en ouvrir plusieurs EN MÊME TEMPS, comme dans
 * Dofus.
 *
 * Principe :
 * - Chaque panneau ouvert est empilé (pile du module).
 * - Le panneau « au-dessus » de la pile est celui qui reçoit les clics
 *   et se referme avec Échap.
 * - Cliquer n'importe où DANS un panneau le remette au sommet de la
 *   pile (z-index synchronisé).
 *
 * Le z-index de base des conteneurs est 12 (voir CSS dans index.html) ;
 * on l'attribue ici de 13 en 14… selon la position dans la pile, ce qui
 * laisse la place sous la bottom bar-toasts (z-index 40).
 */

/** Pile des conteneurs ouverts, du moins au plus récent (dernier = devant). */
const pile: HTMLElement[] = [];

/** Z-index de base des conteneurs (doit correspondre au CSS d'index.html). */
const Z_INDEX_BASE = 12;

/** Réattribue les z-index de tous les conteneurs de la pile (13, 14, …). */
function resynchroniser(): void {
  for (let i = 0; i < pile.length; i += 1) {
    pile[i].style.zIndex = String(Z_INDEX_BASE + 1 + i);
  }
}

/**
 * Passe le conteneur au sommet de la pile : il s'affiche au-dessus des
 * autres panneaux ouverts et capte les clics / Échap.
 */
export function passerAuDevant(conteneur: HTMLElement): void {
  const i = pile.indexOf(conteneur);
  if (i !== -1) pile.splice(i, 1);
  pile.push(conteneur);
  resynchroniser();
}

/** Retire le conteneur de la pile (panneau fermé). */
export function retirerDeLaPile(conteneur: HTMLElement): void {
  const i = pile.indexOf(conteneur);
  if (i !== -1) pile.splice(i, 1);
  resynchroniser();
}

/** Le conteneur est-il le panneau ouvert le plus « au-dessus » ? */
export function estAuDevant(conteneur: HTMLElement): boolean {
  return pile.length > 0 && pile[pile.length - 1] === conteneur;
}