/**
 * Notifications éphémères (« toasts ») : petits messages empilés en haut
 * de l'écran, qui apparaissent puis s'effacent d'eux-mêmes.
 *
 * Usage : `notifier("+20 XP")`, `notifier("Niveau 2 atteint !")`…
 * Aucune logique de jeu ici : c'est de l'affichage pur, appelable
 * depuis n'importe quel système. Le style (conteneur `#toasts`) vit
 * dans index.html.
 */

/** Conteneur créé paresseusement (une seule fois par session). */
let conteneur: HTMLDivElement | null = null;

function ensureConteneur(): HTMLDivElement {
  if (conteneur === null) {
    conteneur = document.createElement("div");
    conteneur.id = "toasts";
    document.body.appendChild(conteneur);
  }
  return conteneur;
}

/**
 * Affiche un message en haut de l'écran. Disparition automatique après
 * `dureeMs` millisecondes (fondu de sortie inclus).
 */
export function notifier(message: string, dureeMs = 3200): void {
  const conteneur = ensureConteneur();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  conteneur.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add("toast-sortant");
    window.setTimeout(() => toast.remove(), 400);
  }, dureeMs);
}