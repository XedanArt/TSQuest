/**
 * Tooltip global (DOM, div unique).
 *
 * Le `title` natif est lent à apparaître, non stylable, et disparaît quand
 * l'élément survolé est détruit (re-rendu de la barre du bas). Ce module
 * fournit une div fixe unique qui suit la souris, avec marge et clamp
 * dans le viewport.
 *
 * Usage : `brancherTooltip(el, () => "texte")` — le contenu est calculé
 * AU SURVOL (closure sur l'état courant), donc toujours à jour.
 *
 * Sécurité : masqué sur mousedown (phase capture) pour qu'aucun « tooltip
 * fantôme » ne survive à l'élément qui l'a fait apparaître quand un clic
 * détruit ou re-rend ce panneau.
 */

let conteneur: HTMLDivElement | null = null;

function assurerConteneur(): HTMLDivElement {
  if (conteneur === null) {
    conteneur = document.createElement("div");
    conteneur.id = "tooltip";
    document.body.appendChild(conteneur);
    // Masqué sur n'importe quel clic : jamais de tooltip orphelin.
    document.addEventListener("mousedown", cacherTooltip, true);
  }
  return conteneur;
}

/** Masque le tooltip (sans effet s'il est déjà caché). */
export function cacherTooltip(): void {
  if (conteneur !== null) conteneur.style.display = "none";
}

/** Affiche le tooltip près de la souris, clampé dans le viewport. */
export function afficherTooltip(event: MouseEvent, texte: string): void {
  if (texte.trim() === "") return;
  const c = assurerConteneur();
  c.textContent = texte;
  c.style.display = "block";
  positionner(c, event.clientX, event.clientY);
}

function positionner(c: HTMLDivElement, clientX: number, clientY: number): void {
  const marge = 14;
  const r = c.getBoundingClientRect();
  let gauche = clientX + marge;
  let haut = clientY + marge;
  if (gauche + r.width > window.innerWidth - 8) gauche = clientX - r.width - marge;
  if (haut + r.height > window.innerHeight - 8) haut = clientY - r.height - marge;
  c.style.left = `${Math.max(8, gauche)}px`;
  c.style.top = `${Math.max(8, haut)}px`;
}

/**
 * Branche un tooltip sur un élément : contenu calculé au survol.
 * Retourne l'élément pour chaînage.
 */
export function brancherTooltip<T extends HTMLElement>(el: T, contenu: () => string): T {
  el.addEventListener("mouseenter", (e) => afficherTooltip(e, contenu()));
  el.addEventListener("mousemove", (e) => {
    if (conteneur !== null && conteneur.style.display === "block") {
      positionner(conteneur, e.clientX, e.clientY);
    }
  });
  el.addEventListener("mouseleave", cacherTooltip);
  return el;
}