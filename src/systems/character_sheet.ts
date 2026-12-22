/**
 * Sac (P2 étape 8, refondu) : panneau modal DOM en DEUX VOLETS ouvert
 * depuis le bouton 🎒 de la bottom bar.
 *
 *   - **volet gauche (fin)** : l'équipement. Une silhouette CSS sert de
 *     fond et les carrés d'emplacements y sont posés aux endroits du
 *     corps (tête/coiffe, cou/amulette, dos/cape, main/arme, torse/armure,
 *     doigt/anneau, bassin/ceinture, pieds/botte). Un clic sur un slot
 *     rempli retire l'objet (retour à l'inventaire). Un mini-bloc de
 *     caractéristiques (niveau, 4 stats avec bonus « +X », résistances,
 *     poids) complète le volet.
 *   - **volet droit (large)** : l'inventaire, groupé par catégorie
 *     (équipements / ressources / consommables). Un clic sur un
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
import type { System } from "../game/world";

export interface CharacterSheetApi {
  /** Le sac est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le sac (rend si nécessaire). */
  open(): void;
  /** Ferme le sac. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton 🎒). */
  toggle(): void;
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Libellé court d'une stat primaire. */
const LIBELLE_STAT: Record<"force" | "agilite" | "intelligence" | "chance", string> = {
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
  const titre = div("fiche-titre");
  titre.textContent = "Sac — équipement & inventaire";
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "fiche-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  header.append(titre, btnFermer);
  const contenu = div("fiche-contenu sac-contenu");
  panel.append(header, contenu);
  container.appendChild(panel);
  container.addEventListener("click", (e) => {
    // Clic hors du panneau (sur le voile) : fermeture.
    if (e.target === container) api.close();
  });

  /** Rend le sac (deux volets). */
  function render(): void {
    if (!ouvert) {
      container.style.display = "none";
      lastSignature = "";
      return;
    }
    container.style.display = "flex";
    lastSignature = signature();

    contenu.textContent = "";
    const a = getAvatar();
    if (a === undefined) {
      const vide = div("fiche-vide");
      vide.textContent = "Aucun personnage créé pour le moment.";
      contenu.appendChild(vide);
      return;
    }

    contenu.appendChild(voletEquipement(a));
    contenu.appendChild(voletInventaire(a));
  }

  // ── Volet gauche : équipement (silhouette + stats compactes) ──────────

  function voletEquipement(a: AvatarState): HTMLDivElement {
    const volet = div("sac-volet sac-volet-gauche");
    const titreV = div("sac-volet-titre");
    titreV.textContent = `Équipement — niveau ${a.niveau}`;
    volet.appendChild(titreV);

    volet.appendChild(silhouette(a));
    volet.appendChild(blocStats(a));

    const poids = div("fiche-poids");
    poids.textContent = `Poids équipé : ${poidsTotal(a.equipement)}`;
    volet.appendChild(poids);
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
    const nom = div("sac-slot-nom");
    nom.textContent = def !== undefined && itemId !== undefined ? def.nom : SLOT_META[slot].nom;
    casee.append(icone, nom);
    if (def !== undefined && itemId !== undefined) {
      casee.classList.add("sac-slot-rempli");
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
    const volet = div("sac-volet sac-volet-droit");
    const titreV = div("sac-volet-titre");
    titreV.textContent = "Inventaire";
    volet.appendChild(titreV);

    // Regroupement par catégorie (ordre stable : équipements, ressources,
    // consommables).
    const parCategorie = new Map<CategorieItem, Array<[string, number]>>();
    for (const [itemId, qte] of Object.entries(a.inventaire)) {
      const def = getItem(itemId);
      if (def === undefined) continue; // objet inconnu : ignoré (devrait être impossible)
      const cat = categorieDe(def);
      const liste = parCategorie.get(cat);
      if (liste === undefined) parCategorie.set(cat, [[itemId, qte]]);
      else liste.push([itemId, qte]);
    }

    if (Object.keys(a.inventaire).length === 0) {
      const vide = div("fiche-vide");
      vide.textContent = "Inventaire vide. Battez des créatures pour trouver des objets…";
      volet.appendChild(vide);
      return volet;
    }

    // Seules les catégories peuplées sont listées, sauf « consommables »
    // qui affiche toujours un message explicite (pas encore d'objet
    // consommable en v1).
    const ordre: readonly CategorieItem[] = ["equipement", "ressource", "consommable"];
    for (const cat of ordre) {
      const entrees = parCategorie.get(cat);
      if (entrees === undefined && cat !== "consommable") continue;
      volet.appendChild(sectionCategorie(cat, entrees ?? [], a));
    }
    return volet;
  }

  /** Sous-section d'une catégorie de l'inventaire. */
  function sectionCategorie(cat: CategorieItem, entrees: Array<[string, number]>, a: AvatarState): HTMLDivElement {
    const section = div("sac-categorie");
    const titreS = div("sac-categorie-titre");
    titreS.textContent = LIBELLE_CATEGORIE[cat];
    section.appendChild(titreS);

    if (entrees.length === 0) {
      const vide = div("fiche-vide");
      vide.textContent =
        cat === "consommable"
          ? "Aucun consommable pour le moment."
          : "Rien pour l'instant…";
      section.appendChild(vide);
      return section;
    }

    entrees.sort(([a1], [b1]) => (a1 < b1 ? -1 : 1));
    const grille = div("fiche-inv-grid");
    for (const [itemId, qte] of entrees) {
      const def = getItem(itemId);
      if (def === undefined) continue;
      const carte = div("fiche-inv-item");
      const icone = div("fiche-inv-icone");
      icone.textContent = def.icone ?? (def.slot !== undefined ? SLOT_META[def.slot].icone : "❔");
      const nom = div("fiche-inv-nom");
      nom.textContent = def.nom;
      const compte = div("fiche-inv-qte");
      compte.textContent = `×${qte}`;
      carte.append(icone, nom, compte);
      brancherTooltip(carte, () => tooltipBonusItem(itemId));
      if (def.slot !== undefined) {
        // Équipable : clic = équiper.
        const slot = def.slot;
        carte.classList.add("clicable");
        carte.addEventListener("click", () => {
          if (equiper(a, slot, itemId)) {
            cacherTooltip();
            onChange();
          }
        });
      }
      grille.appendChild(carte);
    }
    section.appendChild(grille);
    return section;
  }

  const api: CharacterSheetApi = {
    isOpen: () => ouvert,
    open(): void {
      ouvert = true;
      render();
    },
    close(): void {
      ouvert = false;
      render();
    },
    toggle(): void {
      if (ouvert) api.close();
      else api.open();
    },
  };

  const system: System = () => {
    if (!ouvert) return;
    if (wasPressed("Escape")) {
      api.close();
      return;
    }
    // Re-rend si l'équipement/inventaire a changé (ex. butin de combat).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}

/** Texte du tooltip d'un objet : nom, slot, bonus, description. */
function tooltipBonusItem(itemId: string): string {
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