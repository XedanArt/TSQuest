/**
 * Inventaire (P2 étape 8, refondu) : panneau modal DOM en DEUX VOLETS
 * ouvert depuis le bouton 🎒 de la bottom bar. Partage le châssis commun
 * (--panneau-largeur / --panneau-hauteur) avec Journal, Sorts, Options.
 *
 *   - **volet gauche (fin)** : l'équipement. Une silhouette CSS sert de
 *     fond et les carrés d'emplacements y sont posés aux endroits du
 *     corps (tête/coiffe, cou/amulette, dos/cape, main/arme, torse/armure,
 *     doigt/anneau, bassin/ceinture, pieds/botte). Un clic sur un slot
 *     rempli retire l'objet (retour à l'inventaire). Un mini-bloc de
 *     caractéristiques (niveau, 4 stats avec bonus « +X », résistances,
 *     poids) complète le volet.
 *   - **volet droit (large)** : l'inventaire en TROIS COLONNES fixes
 *     (Équipements / Consommables / Ressources), chacune avec sa grille
 *     de cases à taille fixe — les cases vides pointillées garantissent
 *     une dimension stable quel que soit le contenu. Un clic sur un
 *     équipement possédé l'équipe (l'ancien objet du slot revient à
 *     l'inventaire).
 *
 * Même pattern que le journal : structure construite une seule fois,
 * re-rendu uniquement quand une signature de changement pertinent bouge,
 * Échap ferme, clic hors panneau ferme. Les tooltips passent par le
 * module tooltip.ts (div globale, jamais de `title` natif).
 *
 * Les bonus d'équipement ne sont JAMAIS additionnés en place aux stats
 * de l'avatar (ADR-010) : le bloc stats affiche les valeurs de base avec
 * les bonus en doré à côté, `statsEffectives()` (src/game/stats.ts) étant
 * le seul point d'application.
 */
import { wasPressed } from "../input/keyboard";
import { getItem, type CategorieItem, type ItemDef } from "../game/items";
import { equiper, retirer, bonusTotaux, poidsTotal, SLOTS, SLOT_META, type SlotId } from "../game/equipment";
import type { AvatarState } from "../game/stats";
import { brancherTooltip, cacherTooltip } from "./tooltip";
import { rendreDeplacable } from "../ui/draggable";
import { passerAuDevant, retirerDeLaPile, estAuDevant } from "../ui/empilement_panneaux";
import type { System } from "../game/world";

export interface CharacterSheetApi {
  /** Le sac est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le sac (rend si nécessaire). */
  open(): void;
  /** Ferme le sac. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton 🎒 Inventaire). */
  toggle(): void;
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Libellé court d'une stat primaire. Exporté : réutilisé par la fiche Personnage. */
export const LIBELLE_STAT: Record<"force" | "agilite" | "intelligence" | "chance", string> = {
  force: "Force",
  agilite: "Agilité",
  intelligence: "Intelligence",
  chance: "Chance",
};

/** Libellé d'affichage d'une catégorie d'inventaire. */
const LIBELLE_CATEGORIE: Record<CategorieItem, string> = {
  equipement: "Équipements",
  ressource: "Ressources",
  consommable: "Consommables",
};

/** Catégorie d'affichage d'un objet : `categorie` explicite, sinon dérivée. */
function categorieDe(def: ItemDef): CategorieItem {
  return def.categorie ?? (def.slot !== undefined ? "equipement" : "ressource");
}

/**
 * Monte le sac dans `container` (le `<div id="fiche">` du body).
 * @param getAvatar lit l'avatar courant (peut être undefined entre deux
 *        choix d'Origine — le sac affiche alors un message vide).
 * @param onChange appelé après toute mutation (équipement) : main.ts en
 *        profite pour persister la sauvegarde.
 */
export function setupCharacterSheet(
  container: HTMLElement,
  getAvatar: () => AvatarState | undefined,
  onChange: () => void,
): { api: CharacterSheetApi; system: System } {
  let ouvert = false;
  let lastSignature = "";

  const signature = (): string => {
    const a = getAvatar();
    if (a === undefined) return "sans-avatar";
    const eq = Object.entries(a.equipement).sort(([s1], [s2]) => (s1 < s2 ? -1 : 1));
    const inv = Object.entries(a.inventaire).sort(([s1], [s2]) => (s1 < s2 ? -1 : 1));
    return `${a.niveau}|${eq.map(([s, i]) => `${s}:${i}`).join(",")}|${inv.map(([i, q]) => `${i}:${q}`).join(",")}`;
  };

  // ── Construction de la structure (une seule fois) ──────────────────────
  container.textContent = "";
  const panel = div("fiche-panel sac-panel");
  const header = div("fiche-header");
  const iconeHeader = div("panneau-icone");
  iconeHeader.textContent = "🎒";
  const titre = div("fiche-titre");
  titre.textContent = "Inventaire";
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "fiche-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  header.append(iconeHeader, titre, btnFermer);
  const contenu = div("fiche-contenu sac-contenu");
  panel.append(header, contenu);
  container.appendChild(panel);
  rendreDeplacable(panel, "sac");
  // Clic dans le panneau : le passer au premier plan (plusieurs panneaux
  // peuvent rester ouverts en même temps — voir empilement_panneaux.ts).
  container.addEventListener("pointerdown", () => passerAuDevant(container));

  /** Rend l'inventaire (deux volets). */
  function render(): void {
    if (!ouvert) {
      container.style.display = "none";
      lastSignature = "";
      return;
    }
    container.style.display = "flex";
    lastSignature = signature();

    contenu.textContent = "";
    afficherDetail(null);
    const a = getAvatar();
    if (a === undefined) {
      const vide = div("fiche-vide");
      vide.textContent = "Aucun personnage créé pour le moment.";
      contenu.appendChild(vide);
      return;
    }

    contenu.appendChild(voletEquipement(a));
    contenu.appendChild(voletInventaire(a));
    // Une fois les grilles en place dans le DOM : ajuster le nombre de
    // cases vides pour qu'elles descendent jusqu'en bas du volet (hauteur
    // réelle de l'écran). requestAnimationFrame = après le layout.
    requestAnimationFrame(ajusterGrilles);
  }

  // ── Volet gauche : équipement (silhouette + stats compactes) ──────────

  function voletEquipement(a: AvatarState): HTMLDivElement {
    const volet = div("sac-volet sac-volet-gauche");
    const titreV = div("sac-volet-titre");
    titreV.textContent = `Équipement — niveau ${a.niveau}`;
    volet.appendChild(titreV);

    volet.appendChild(silhouette(a));

    // Stats + poids dans un rectangle englobant unique.
    const encadre = div("sac-encadre");
    encadre.appendChild(blocStats(a));
    const poids = div("fiche-poids");
    poids.textContent = `Poids équipé : ${poidsTotal(a.equipement)}`;
    encadre.appendChild(poids);
    volet.appendChild(encadre);
    return volet;
  }

  /** Silhouette CSS + carrés d'emplacements positionnés sur le corps. */
  function silhouette(a: AvatarState): HTMLDivElement {
    const zone = div("silhouette");
    // Formes de la silhouette (filigrane).
    zone.appendChild(div("sil-forme sil-tete"));
    zone.appendChild(div("sil-forme sil-torse"));
    zone.appendChild(div("sil-forme sil-jambes"));
    // Un carré par slot, positionné via [data-slot] dans index.html.
    for (const slot of SLOTS) {
      zone.appendChild(caseSlot(a, slot));
    }
    return zone;
  }

  /** Carré d'emplacement d'un slot (vide ou rempli). */
  function caseSlot(a: AvatarState, slot: SlotId): HTMLDivElement {
    const itemId = a.equipement[slot];
    const def = itemId !== undefined ? getItem(itemId) : undefined;
    const casee = div("sac-slot");
    casee.dataset.slot = slot;
    const icone = div("sac-slot-icone");
    icone.textContent = def !== undefined && itemId !== undefined ? (def.icone ?? SLOT_META[slot].icone) : SLOT_META[slot].icone;
    // Icône seule : le nom s'affiche dans la vue dédiée (.sac-detail).
    casee.appendChild(icone);
    if (def !== undefined && itemId !== undefined) {
      casee.classList.add("sac-slot-rempli");
      casee.addEventListener("mouseenter", () => afficherDetail(itemId));
      brancherTooltip(casee, () => tooltipBonusItem(itemId));
      casee.classList.add("clicable");
      casee.addEventListener("click", () => {
        if (retirer(a, slot)) {
          cacherTooltip();
          onChange();
        }
      });
    } else {
      casee.classList.add("sac-slot-vide");
      brancherTooltip(casee, () => `${SLOT_META[slot].nom} — emplacement vide`);
    }
    return casee;
  }

  /** Mini-bloc caractéristiques : 4 stats (bonus « +X »), résistances. */
  function blocStats(a: AvatarState): HTMLDivElement {
    const bloc = div("sac-stats");
    const bonus = bonusTotaux(a.equipement);
    for (const cle of ["force", "agilite", "intelligence", "chance"] as const) {
      const ligne = div("fiche-stat-ligne");
      const nom = div("fiche-stat-nom");
      nom.textContent = LIBELLE_STAT[cle];
      const valeur = div("fiche-stat-valeur");
      valeur.textContent = String(a[cle]);
      ligne.append(nom, valeur);
      if (bonus[cle] !== 0) {
        const b = div("fiche-stat-bonus");
        b.textContent = `+${bonus[cle]}`;
        brancherTooltip(b, () => "Bonus d'équipement");
        ligne.appendChild(b);
      }
      bloc.appendChild(ligne);
    }
    const res = div("fiche-stat-ligne");
    const nomRes = div("fiche-stat-nom");
    nomRes.textContent = "Résilience";
    const valRes = div("fiche-stat-valeur");
    valRes.textContent = `${a.resistances.feu}% · ${a.resistances.air}% · ${a.resistances.eau}% · ${a.resistances.terre}%`;
    res.append(nomRes, valRes);
    bloc.appendChild(res);
    return bloc;
  }

  // ── Volet droit : inventaire groupé par catégorie ─────────────────────

  function voletInventaire(a: AvatarState): HTMLDivElement {
    // Pas de titre interne : « Inventaire » figure déjà dans le header du
    // panneau ; l'espace libéré revient aux trois colonnes de cases.
    const volet = div("sac-volet sac-volet-droit");

    // Regroupement par catégorie.
    const parCategorie = new Map<CategorieItem, Array<[string, number]>>();
    for (const [itemId, qte] of Object.entries(a.inventaire)) {
      const def = getItem(itemId);
      if (def === undefined) continue; // objet inconnu : ignoré (devrait être impossible)
      const cat = categorieDe(def);
      const liste = parCategorie.get(cat);
      if (liste === undefined) parCategorie.set(cat, [[itemId, qte]]);
      else liste.push([itemId, qte]);
    }

    // Trois colonnes fixes : Équipements / Consommables / Ressources.
    // TOUJOURS affichées, même vides (cases vides pointillées) : la
    // dimension du volet ne change jamais selon le contenu.
    const colonnes = div("sac-colonnes");
    const ordre: readonly CategorieItem[] = ["equipement", "consommable", "ressource"];
    for (const cat of ordre) {
      colonnes.appendChild(colonneCategorie(cat, parCategorie.get(cat) ?? [], a));
    }
    volet.appendChild(colonnes);
    // Vue dédiée « objet survolé » : bandeau bas du volet, toujours présent.
    volet.appendChild(detailObjet);
    return volet;
  }

  /** Nombre minimal de cases affichées par colonne d'inventaire (base : 4
   * rangées de 4). À l'ouverture/rendu du panneau, `ajusterGrilles()`
   * AJOUTE ensuite des cases vides jusqu'à atteindre le bas du volet — la
   * hauteur réelle de l'écran fait foi, jamais de scroll ni de débordement
   * horizontal (la grille impose exactement 4 colonnes). */
  const CASES_PAR_COLONNE = 16;

  /** Remplit dynamiquement chaque grille de catégorie : mesure la hauteur
   * réellement disponible et ajoute (ou retire) des cases vides pour que la
   * grille descende jusqu'en bas du volet. Appelé après chaque rendu. */
  function ajusterGrilles(): void {
    for (const grille of container.querySelectorAll<HTMLElement>(".sac-colonne-grille")) {
      const style = getComputedStyle(grille);
      const interligne = parseFloat(style.rowGap);
      const hauteurCase = parseFloat(style.gridAutoRows);
      const pasReel = (Number.isFinite(hauteurCase) ? hauteurCase : 40) + (Number.isFinite(interligne) ? interligne : 0);
      const hauteur = grille.clientHeight;
      if (hauteur <= 0 || pasReel <= 0) continue;
      const rangnees = Math.max(1, Math.floor((hauteur + interligne) / pasReel));
      const cible = rangnees * 4; // 4 colonnes garanties par grille.
      let actuelles = grille.children.length;
      const categorie = grille.parentElement?.querySelector(".sac-categorie-titre")?.textContent ?? "inventaire";
      while (actuelles < cible) {
        const vide = div("panneau-case panneau-case-vide");
        vide.textContent = "·";
        brancherTooltip(vide, () => `Emplacement libre — ${categorie.toLowerCase()}`);
        grille.appendChild(vide);
        actuelles++;
      }
      // Fenêtre rétrécie : retirer les cases vides superflues (jamais les
      // cases remplies, qui restent en tête de grille).
      while (actuelles > cible && grille.lastElementChild !== null) {
        const dernier = grille.lastElementChild;
        if (!dernier.classList.contains("panneau-case-vide")) break;
        grille.removeChild(dernier);
        actuelles--;
      }
    }
  }

  /** Une colonne d'inventaire : titre + grille fixe de cases (objets
   * d'abord, puis cases vides pointillées jusqu'à CASES_PAR_COLONNE).
   * Le scroll interne d'une colonne ne redimensionne jamais le panneau. */
  function colonneCategorie(cat: CategorieItem, entrees: Array<[string, number]>, a: AvatarState): HTMLDivElement {
    const colonne = div("sac-colonne");
    const titreS = div("sac-categorie-titre");
    titreS.textContent = LIBELLE_CATEGORIE[cat];
    colonne.appendChild(titreS);

    entrees.sort(([a1], [b1]) => (a1 < b1 ? -1 : 1));
    const grille = div("sac-colonne-grille");
    const nbRemplies = Math.min(entrees.length, CASES_PAR_COLONNE);
    for (let i = 0; i < nbRemplies; i++) {
      const [itemId, qte] = entrees[i];
      const def = getItem(itemId);
      if (def === undefined) continue;
      const casee = div("panneau-case");
      const icone = div("panneau-case-icone");
      icone.textContent = def.icone ?? (def.slot !== undefined ? SLOT_META[def.slot].icone : "❔");
      // Icône seule : le nom s'affiche dans la vue dédiée (.sac-detail).
      casee.appendChild(icone);
      if (qte > 1) {
        const compte = div("panneau-case-qte");
        compte.textContent = `×${qte}`;
        casee.appendChild(compte);
      }
      casee.addEventListener("mouseenter", () => afficherDetail(itemId));
      brancherTooltip(casee, () => tooltipBonusItem(itemId));
      if (def.slot !== undefined) {
        // Équipable : clic = équiper.
        const slot = def.slot;
        casee.classList.add("clicable");
        casee.addEventListener("click", () => {
          if (equiper(a, slot, itemId)) {
            cacherTooltip();
            onChange();
          }
        });
      }
      grille.appendChild(casee);
    }
    // Cases vides : la colonne fait TOUJOURS la même taille (« plutôt des
    // cases vides que rien du tout »).
    for (let i = nbRemplies; i < CASES_PAR_COLONNE; i++) {
      const vide = div("panneau-case panneau-case-vide");
      vide.textContent = "·";
      brancherTooltip(vide, () => `Emplacement libre — ${LIBELLE_CATEGORIE[cat].toLowerCase()}`);
      grille.appendChild(vide);
    }
    colonne.appendChild(grille);
    return colonne;
  }

  // ── Vue dédiée « objet survolé » ──────────────────────────────────────
  // Bandeau permanent en bas du volet droit de l'inventaire : simple
  // rectangle vide par défaut ; survol d'une case remplie → grande icône,
  // nom et description de l'objet.
  const detailObjet = div("sac-detail");
  function afficherDetail(itemId: string | null): void {
    detailObjet.textContent = "";
    if (itemId === null) return;
    const def = getItem(itemId);
    if (def === undefined) return;
    const grandeIcone = div("sac-detail-icone");
    grandeIcone.textContent = def.icone ?? "❔";
    const texte = div("sac-detail-texte");
    const nom = div("sac-detail-nom");
    nom.textContent = def.nom;
    texte.appendChild(nom);
    if (def.description !== undefined && def.description !== "") {
      const desc = div("sac-detail-desc");
      desc.textContent = def.description;
      texte.appendChild(desc);
    }
    detailObjet.append(grandeIcone, texte);
  }

  const api: CharacterSheetApi = {
    isOpen: () => ouvert,
    open(): void {
      ouvert = true;
      passerAuDevant(container);
      render();
    },
    close(): void {
      ouvert = false;
      retirerDeLaPile(container);
      render();
    },
    toggle(): void {
      if (ouvert) api.close();
      else api.open();
    },
  };

  const system: System = () => {
    if (!ouvert) return;
    // Échap ne ferme que le panneau le plus au premier plan : avec plusieurs
    // panneaux ouverts, Échap les ferme un par un (du dessus vers le bas).
    if (wasPressed("Escape")) {
      if (estAuDevant(container)) api.close();
      return;
    }
    // Re-rend si l'équipement/inventaire a changé (ex. butin de combat).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}

/** Texte du tooltip d'un objet : nom, slot, bonus, description.
 * Exporté : réutilisé par la fiche Personnage (slots d'équipement lecture seule). */
export function tooltipBonusItem(itemId: string): string {
  const def = getItem(itemId);
  if (def === undefined) return "";
  const parties: string[] = [def.nom];
  if (def.slot !== undefined) parties.push(SLOT_META[def.slot].nom);
  if (def.bonus !== undefined) {
    const bonus = Object.entries(def.bonus)
      .map(([stat, valeur]) => `+${valeur} ${LIBELLE_STAT[stat as keyof typeof LIBELLE_STAT] ?? stat}`)
      .join(" · ");
    if (bonus !== "") parties.push(bonus);
  }
  if (def.description !== undefined && def.description !== "") parties.push(def.description);
  return parties.join(" — ");
}

/** Type ré-exporté pour la cohérence des imports côté main.ts. */
export type { SlotId };