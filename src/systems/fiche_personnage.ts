/**
 * Fiche Personnage — onglet système « 🧙 Personnage » (premier bouton de la
 * bottom bar). Remplace l'ancien HUD hors combat (src/systems/hud.ts,
 * supprimé) : les informations sur le personnage vivent désormais dans ce
 * panneau modal au dimensionnement FIXE — l'équivalent côté personnage de
 * ce que l'Inventaire est côté objets.
 *
 * Deux volets (même châssis --panneau-largeur/--panneau-hauteur) :
 *   - **gauche (fin)** : l'équipement — silhouette CSS + carrés d'emplacements
 *     posés sur le corps, en LECTURE SEULE (on ne peut ni équiper ni retirer
 *     depuis ici ; c'est le rôle de l'Inventaire). Tooltips informatifs sur
 *     chaque slot. Bloc stats (4 stats avec bonus dorés, résilience, poids
 *     équipé) dans un encadré sous la silhouette.
 *   - **droit (large)** : caractéristiques et informations liées au
 *     personnage — Origine, Voie, Niveau, barre XP, barre PV, PA·PM, sorts
 *     connus — plus des lignes réservées « à venir » (cases vides
 *     volontaires : la dimension du panneau ne change jamais selon le
 *     contenu).
 *
 * Même pattern que les autres panneaux : structure construite une seule fois,
 * re-rendu uniquement quand la signature de changement pertinent bouge,
 * Échap ferme, clic hors panneau ferme. Les tooltips passent par le module
 * tooltip.ts (div globale, jamais de `title` natif).
 */
import { wasPressed } from "../input/keyboard";
import { getItem } from "../game/items";
import { bonusTotaux, poidsTotal, SLOTS, SLOT_META, type SlotId } from "../game/equipment";
import type { AvatarState } from "../game/stats";
import { getOrigine, nomDeVoie } from "../game/origines";
import { sortsDeJoueur } from "../game/spells";
import { rendreDeplacable } from "../ui/draggable";
import { passerAuDevant, retirerDeLaPile, estAuDevant } from "../ui/empilement_panneaux";
import { xpNeededForLevel } from "../game/progression";
import { brancherTooltip } from "./tooltip";
import { tooltipBonusItem, LIBELLE_STAT } from "./character_sheet";
import type { System } from "../game/world";

export interface FichePersonnageApi {
  /** Le panneau est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le panneau (rend si nécessaire). */
  open(): void;
  /** Ferme le panneau. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton 🧙 Personnage). */
  toggle(): void;
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Ligne « label → valeur » (classes génériques .fiche-ligne en CSS). */
function ligne(label: string, valeur: string): HTMLDivElement {
  const row = div("fiche-ligne");
  const l = div("fiche-label");
  l.textContent = label;
  const v = div("fiche-valeur");
  v.textContent = valeur;
  row.append(l, v);
  return row;
}

/** Ligne « label → valeur » + barre de progression sous la ligne. */
function ligneBarre(
  label: string,
  classeRemplissage: string,
  actuel: number,
  max: number,
): HTMLDivElement {
  const wrapper = div("fiche-ligne-barre");
  wrapper.appendChild(ligne(label, `${actuel} / ${max}`));
  const barre = div("fiche-barre");
  const remplissage = div(`fiche-barre-remplissage ${classeRemplissage}`);
  remplissage.style.width = `${max > 0 ? Math.min(100, Math.round((actuel / max) * 100)) : 0}%`;
  barre.appendChild(remplissage);
  wrapper.appendChild(barre);
  return wrapper;
}

/**
 * Monte la fiche Personnage dans `container` (le `<div id="fiche-perso">` du
 * body). Lecture seule : aucune mutation de l'avatar n'est possible ici.
 * @param getAvatar lit l'avatar courant (peut être undefined entre deux
 *        choix d'Origine — le panneau affiche alors un message vide).
 */
export function setupFichePersonnage(
  container: HTMLElement,
  getAvatar: () => AvatarState | undefined,
): { api: FichePersonnageApi; system: System } {
  let ouvert = false;
  let lastSignature = "";

  const signature = (): string => {
    const a = getAvatar();
    if (a === undefined) return "sans-avatar";
    const eq = Object.entries(a.equipement).sort(([s1], [s2]) => (s1 < s2 ? -1 : 1));
    return `${a.origineId}|${a.voieId}|${a.niveau}|${a.xp}|${a.pv}/${a.pvMax}|${a.pa}/${a.paMax}|${eq
      .map(([s, i]) => `${s}:${i}`)
      .join(",")}`;
  };

  // ── Construction de la structure (une seule fois) ──────────────────────
  container.textContent = "";
  const panel = div("fiche-panel sac-panel");
  const header = div("fiche-header");
  const iconeHeader = div("panneau-icone");
  iconeHeader.textContent = "🧙";
  const titre = div("fiche-titre");
  titre.textContent = "Personnage";
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "fiche-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  header.append(iconeHeader, titre, btnFermer);
  // `sac-contenu` impose la disposition en DEUX VOLETS côte à côte
  // (flex-direction: row) : gauche fin (équipement), droit large (valeurs).
  const contenu = div("fiche-contenu sac-contenu");
  panel.append(header, contenu);
  container.appendChild(panel);
  rendreDeplacable(panel, "personnage");
  // Clic dans le panneau : le passer au premier plan (plusieurs panneaux
  // peuvent rester ouverts en même temps — voir empilement_panneaux.ts).
  container.addEventListener("pointerdown", () => passerAuDevant(container));

  /** Rend le panneau (deux volets). */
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
    contenu.appendChild(voletCaracteristiques(a));
  }

  // ── Volet gauche : équipement (silhouette + stats, lecture seule) ──────

  function voletEquipement(a: AvatarState): HTMLDivElement {
    const volet = div("sac-volet sac-volet-gauche");
    volet.appendChild(silhouette(a));

    // Stats + poids dans un rectangle englobant (comme l'Inventaire).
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
    zone.appendChild(div("sil-forme sil-tete"));
    zone.appendChild(div("sil-forme sil-torse"));
    zone.appendChild(div("sil-forme sil-jambes"));
    for (const slot of SLOTS) {
      zone.appendChild(caseSlotLectureSeule(a, slot));
    }
    return zone;
  }

  /**
   * Carré d'emplacement d'un slot — STRICTEMENT informatif : pas de clic,
   * pas de classe « clicable », on ne peut rien équiper/retirer depuis la
   * fiche Personnage (c'est le rôle de l'Inventaire).
   */
  function caseSlotLectureSeule(a: AvatarState, slot: SlotId): HTMLDivElement {
    const itemId = a.equipement[slot];
    const def = itemId !== undefined ? getItem(itemId) : undefined;
    const casee = div("sac-slot");
    casee.dataset.slot = slot;
    const icone = div("sac-slot-icone");
    icone.textContent =
      def !== undefined && itemId !== undefined ? (def.icone ?? SLOT_META[slot].icone) : SLOT_META[slot].icone;
    casee.appendChild(icone);
    if (def !== undefined && itemId !== undefined) {
      casee.classList.add("sac-slot-rempli");
      brancherTooltip(casee, () => tooltipBonusItem(itemId));
    } else {
      casee.classList.add("sac-slot-vide");
      brancherTooltip(casee, () => `${SLOT_META[slot].nom} — non équipé`);
    }
    return casee;
  }

  /** Mini-bloc caractéristiques : 4 stats (bonus « +X »), résilience. */
  function blocStats(a: AvatarState): HTMLDivElement {
    const bloc = div("sac-stats");
    const bonus = bonusTotaux(a.equipement);
    for (const cle of ["force", "agilite", "intelligence", "chance"] as const) {
      const l = div("fiche-stat-ligne");
      const nom = div("fiche-stat-nom");
      nom.textContent = LIBELLE_STAT[cle];
      const valeur = div("fiche-stat-valeur");
      valeur.textContent = String(a[cle]);
      l.append(nom, valeur);
      if (bonus[cle] !== 0) {
        const b = div("fiche-stat-bonus");
        b.textContent = `+${bonus[cle]}`;
        brancherTooltip(b, () => "Bonus d'équipement");
        l.appendChild(b);
      }
      bloc.appendChild(l);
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

  // ── Volet droit : caractéristiques et informations liées ───────────────

  function voletCaracteristiques(a: AvatarState): HTMLDivElement {
    const volet = div("sac-volet sac-volet-droit");

    // Identité + progression.
    const encadre = div("sac-encadre");
    encadre.appendChild(ligne("Origine", getOrigine(a.origineId)?.nom ?? a.origineId));
    encadre.appendChild(ligne("Voie", nomDeVoie(a.origineId, a.voieId)));
    encadre.appendChild(ligne("Niveau", String(a.niveau)));
    encadre.appendChild(ligneBarre("XP", "fiche-barre-xp", a.xp, xpNeededForLevel(a.niveau)));
    encadre.appendChild(ligneBarre("PV", "", a.pv, a.pvMax));
    encadre.appendChild(ligne("PA · PM", `${a.pa}/${a.paMax} · ${a.pm}/${a.pmMax}`));
    volet.appendChild(encadre);

    // Sorts réellement utilisables (Origine ET Voie du joueur).
    volet.appendChild(div("fiche-separateur"));
    const titreSorts = div("sac-categorie-titre");
    titreSorts.textContent = "Sorts connus";
    volet.appendChild(titreSorts);
    const sorts = sortsDeJoueur(a.origineId, a.voieId);
    const listeSorts = div("fiche-liste");
    if (sorts.length === 0) {
      const vide = div("fiche-vide");
      vide.textContent = "Aucun sort pour le moment.";
      listeSorts.appendChild(vide);
    } else {
      for (const s of sorts) {
        const l = ligne(s.nom, `${s.coutPA} PA`);
        brancherTooltip(l, () => s.effet);
        listeSorts.appendChild(l);
      }
    }
    volet.appendChild(listeSorts);

    // Emplacements réservés : la structure du volet reste stable quand de
    // nouvelles informations (hauts faits, titres, etc.) arriveront.
    volet.appendChild(div("fiche-separateur"));
    const titreVenant = div("sac-categorie-titre");
    titreVenant.textContent = "À venir";
    volet.appendChild(titreVenant);
    const reserve = div("fiche-liste");
    for (const label of ["Hauts faits", "Autres informations"]) {
      reserve.appendChild(ligne(label, "—"));
    }
    volet.appendChild(reserve);
    return volet;
  }

  const api: FichePersonnageApi = {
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
    // Re-rend si quelque chose de pertinent a changé (combat, butin, etc.).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}