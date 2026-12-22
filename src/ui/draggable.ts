/**
 * Déplacement à la souris des panneaux modaux (« Personnage », « Inventaire »,
 * « Journal », « Sorts », « Options » et tout panneau futur).
 *
 * Principe : on attrape le panneau par son EN-TÊTE (poignée) pour le déplacer.
 * Le panneau reste toujours entièrement visible dans l'écran : la position est
 * bornée aux limites de la fenêtre. La position de chaque panneau est mémorisée
 * pour la session (même si le panneau est reconstruit à chaque ouverture).
 *
 * Usage : après avoir monté un panneau, appeler
 *     rendreDeplacable(panneau, "cle-unique");
 * La clé identifie le panneau pour la mémorisation de position. Elle doit être
 * stable (la même chaîne pour un même type de panneau) mais différente d'un
 * type de panneau à l'autre.
 */

/** Position mémorisée de chaque panneau déplaçable, par clé (session). */
const positions = new Map<string, { x: number; y: number }>();

/** Seuil (px) de souris à parcouru avant de considérer un glisser (pas un clic). */
const SEUIL_GLISSE = 4;

function borner(valeur: number, min: number, max: number): number {
  return Math.min(Math.max(valeur, min), Math.max(min, max));
}

/** Applique la position (translate) d'un panneau. */
function appliquerPosition(panneau: HTMLElement, x: number, y: number): void {
  panneau.style.transform = `translate(${x}px, ${y}px)`;
}

/**
 * Rend un panneau déplaçable à la souris : on le déplace en tenant son
 * en-tête (ou la poignée fournie), dans la limite de l'écran.
 *
 * @param panneau  l'élément racine du panneau à déplacer.
 * @param cle      clé stable identifiant le panneau (mémorise la position).
 * @param poignee  élément servant de poignée de déplacement. Par défaut :
 *                 le premier en-tête trouvé (`.fiche-header`,
 *                 `.journal-header`) ou le premier enfant du panneau.
 */
export function rendreDeplacable(
  panneau: HTMLElement,
  cle: string,
  poignee?: HTMLElement,
): void {
  const poigneeElement =
    poignee ??
    panneau.querySelector<HTMLElement>(".fiche-header, .journal-header") ??
    panneau.firstElementChild;
  if (poigneeElement === null) return;

  // Position mémorisée déjà appliquée (panneau reconstruit à l'ouverture).
  const memorisee = positions.get(cle);
  if (memorisee !== undefined) {
    appliquerPosition(panneau, memorisee.x, memorisee.y);
  }

  poigneeElement.addEventListener("pointerdown", (eventBrut: Event) => {
    const ev = eventBrut as PointerEvent;
    if (ev.button !== 0) return; // clic gauche uniquement
    // Ne pas intercepter les clics sur les boutons de l'en-tête (fermer…).
    if ((ev.target as HTMLElement).closest("button") !== null) return;

    ev.preventDefault();
    const departSouris = { x: ev.clientX, y: ev.clientY };
    const memoriseeAuDepart = positions.get(cle) ?? { x: 0, y: 0 };
    let enGlissement = false;
    let derniere = { ...memoriseeAuDepart };

    const surDeplacement = (eventBrutMove: Event): void => {
      const evMove = eventBrutMove as PointerEvent;
      if (!enGlissement) {
        const dx = Math.abs(evMove.clientX - departSouris.x);
        const dy = Math.abs(evMove.clientY - departSouris.y);
        if (dx < SEUIL_GLISSE && dy < SEUIL_GLISSE) return;
        enGlissement = true;
        document.body.classList.add("panneau-en-cours-de-deplacement");
      }
      const x = borner(
        memoriseeAuDepart.x + (evMove.clientX - departSouris.x),
        0,
        window.innerWidth - panneau.offsetWidth,
      );
      const y = borner(
        memoriseeAuDepart.y + (evMove.clientY - departSouris.y),
        0,
        window.innerHeight - panneau.offsetHeight,
      );
      derniere = { x, y };
      appliquerPosition(panneau, x, y);
    };

    const surFin = (): void => {
      window.removeEventListener("pointermove", surDeplacement as EventListener);
      window.removeEventListener("pointerup", surFin as EventListener);
      window.removeEventListener("pointercancel", surFin as EventListener);
      document.body.classList.remove("panneau-en-cours-de-deplacement");
      if (enGlissement) {
        positions.set(cle, derniere);
      }
    };

    window.addEventListener("pointermove", surDeplacement as EventListener);
    window.addEventListener("pointerup", surFin as EventListener);
    window.addEventListener("pointercancel", surFin as EventListener);
  });
}