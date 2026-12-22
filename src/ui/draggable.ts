/**
 * Déplacement à la souris des panneaux modaux (« Personnage », « Inventaire »,
 * « Journal », « Sorts », « Options » et tout panneau futur).
 *
 * Principe : on attrape le panneau par son EN-TÊTE (poignée) pour le déplacer.
 * Le déplacement est « laxiste » : un panneau peut dépasser de l'écran
 * (ex. son coin haut-droit posé contre le bord gauche), à condition qu'une
 * bande d'au moins MARGE_VISIBLE px reste visible pour le retrouver.
 *
 * Les positions sont mémorisées par clé ET persistées dans le localStorage :
 * elles survivent donc aux rechargements de page et aux sessions suivantes.
 *
 * Usage : après avoir monté un panneau, appeler
 *     rendreDeplacable(panneau, "cle-unique");
 * La clé identifie le panneau pour la mémorisation de position. Elle doit être
 * stable (la même chaîne pour un même type de panneau) mais différente d'un
 * type de panneau à l'autre.
 */

/** Clé localStorage sous laquelle les positions sont persistées. */
const CLE_STOCKAGE = "tsquest:positions-panneaux";

/** Bande minimale (px) qui doit rester visible pour pouvoir récupérer le panneau. */
const MARGE_VISIBLE = 60;

/** Seuil (px) de souris à parcouru avant de considérer un glisser (pas un clic). */
const SEUIL_GLISSE = 4;

/** Position mémorisée de chaque panneau déplaçable, par clé. */
const positions = new Map<string, { x: number; y: number }>(chargerPositions());

function borner(valeur: number, min: number, max: number): number {
  return Math.min(Math.max(valeur, min), Math.max(min, max));
}

/** Lit les positions persistées (localStorage). Tolérant : toute donnée invalide est ignorée. */
function chargerPositions(): Map<string, { x: number; y: number }> {
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (brut === null) return new Map();
    const donnees = JSON.parse(brut) as Record<string, { x: number; y: number }>;
    const map = new Map<string, { x: number; y: number }>();
    for (const [cle, pos] of Object.entries(donnees)) {
      if (typeof pos?.x === "number" && typeof pos?.y === "number") {
        map.set(cle, { x: pos.x, y: pos.y });
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

/** Mémorise une position en mémoire ET dans le localStorage. */
function memoriserPosition(cle: string, x: number, y: number): void {
  positions.set(cle, { x, y });
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(Object.fromEntries(positions)));
  } catch {
    // localStorage indisponible (navigation privée…) : la session suffit.
  }
}

/**
 * Borne « laxiste » d'une position : le panneau peut sortir de l'écran de
 * n'importe quel côté, tant qu'une bande de MARGE_VISIBLE px reste visible.
 * Bornage resynchronisé à l'affichage (au cas où la fenêtre aurait changé
 * entre-temps, ou après un redimensionnement).
 */
function bornerPosition(
  panneau: HTMLElement,
  x: number,
  y: number,
): { x: number; y: number } {
  return {
    x: borner(x, -(panneau.offsetWidth - MARGE_VISIBLE), window.innerWidth - MARGE_VISIBLE),
    y: borner(y, -(panneau.offsetHeight - MARGE_VISIBLE), window.innerHeight - MARGE_VISIBLE),
  };
}

/** Applique la position (translate) d'un panneau. */
function appliquerPosition(panneau: HTMLElement, x: number, y: number): void {
  panneau.style.transform = `translate(${x}px, ${y}px)`;
}

/**
 * Rend un panneau déplaçable à la souris : on le déplace en tenant son
 * en-tête (ou la poignée fournie), avec un bornage permissif (une bande
 * MARGE_VISIBLE px doit rester visible). La position est persistée.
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
    const borne = bornerPosition(panneau, memorisee.x, memorisee.y);
    appliquerPosition(panneau, borne.x, borne.y);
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
      derniere = bornerPosition(
        panneau,
        memoriseeAuDepart.x + (evMove.clientX - departSouris.x),
        memoriseeAuDepart.y + (evMove.clientY - departSouris.y),
      );
      appliquerPosition(panneau, derniere.x, derniere.y);
    };

    const surFin = (): void => {
      window.removeEventListener("pointermove", surDeplacement as EventListener);
      window.removeEventListener("pointerup", surFin as EventListener);
      window.removeEventListener("pointercancel", surFin as EventListener);
      document.body.classList.remove("panneau-en-cours-de-deplacement");
      if (enGlissement) {
        memoriserPosition(cle, derniere.x, derniere.y);
      }
    };

    window.addEventListener("pointermove", surDeplacement as EventListener);
    window.addEventListener("pointerup", surFin as EventListener);
    window.addEventListener("pointercancel", surFin as EventListener);
  });
}
