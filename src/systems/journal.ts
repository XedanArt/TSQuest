/**
 * Journal (livre de quêtes) : panneau modal DOM ouvert depuis le bouton 📜
 * de la bottom bar. Partage le châssis commun (--panneau-largeur /
 * --panneau-hauteur) avec Inventaire, Sorts, Options. Deux onglets :
 *   - « Quêtes » : DEUX COLONNES fixes — à gauche la liste des quêtes
 *     (icône d'état + nom, scroll interne sans redimensionner le
 *     panneau), à droite le détail de la quête sélectionnée ;
 *   - « Informations » : placeholder (« bientôt »), réservé au lore/
 *     bestiaire plus tard.
 *
 * Comme les autres systèmes d'UI : la structure est construite une fois,
 * puis re-rendue uniquement quand une signature de changement pertinent
 * bouge (états des quêtes, onglet actif). Échap ferme le panneau.
 */
import { wasPressed } from "../input/keyboard";
import type { System } from "../game/world";
import type { QuestLog, QuestDef, QuestEntry, QuestEtat } from "../game/quests";
import { rendreDeplacable } from "../ui/draggable";
import { passerAuDevant, retirerDeLaPile, estAuDevant } from "../ui/empilement_panneaux";

export interface JournalApi {
  /** Le journal est-il ouvert ? */
  isOpen(): boolean;
  /** Ouvre le panneau (rend si nécessaire). */
  open(): void;
  /** Ferme le panneau. */
  close(): void;
  /** Bascule ouverture/fermeture (clic sur le bouton 📜). */
  toggle(): void;
}

type Onglet = "quetes" | "informations";

/** Libellés des badges d'état. */
const LIBELLE_ETAT: Record<QuestEtat, string> = {
  a_rendre: "À rendre",
  active: "En cours",
  terminee: "Terminée",
};

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/**
 * Monte le journal dans `container` (le `<div id="journal">` du body).
 * @param questLog le livre de quêtes lu par le panneau.
 */
export function setupJournal(container: HTMLElement, questLog: QuestLog): { api: JournalApi; system: System } {
  let ouvert = false;
  let onglet: Onglet = "quetes";
  let lastSignature = "";
  /** Quête sélectionnée dans la colonne de liste (null = aucune /
   *  re-validée à chaque render : si elle a disparu, la première
   *  s'affiche). */
  let selectionId: string | null = null;

  const signature = (): string => {
    if (!ouvert) return "fermé";
    const quetes = questLog
      .entrees()
      .map(({ def, entry }) => `${def.id}:${entry.etat}:${entry.progression}`)
      .join("|");
    return `${onglet}|${selectionId ?? ""}|${quetes}`;
  };

  // ── Construction de la structure (une seule fois) ──────────────────────
  container.textContent = "";
  const panel = div("journal-panel");
  const header = div("journal-header");
  const titre = div("journal-titre");
  titre.textContent = "Journal";
  const onglets = div("journal-onglets");
  const btnFermer = document.createElement("button");
  btnFermer.type = "button";
  btnFermer.className = "journal-fermer";
  btnFermer.textContent = "✕";
  btnFermer.title = "Fermer (Échap)";
  btnFermer.addEventListener("click", () => api.close());
  const iconeHeader = div("panneau-icone");
  iconeHeader.textContent = "📜";
  header.append(iconeHeader, titre, onglets, btnFermer);
  const contenu = div("journal-contenu");
  panel.append(header, contenu);
  container.appendChild(panel);
  rendreDeplacable(panel, "journal");
  // Clic dans le panneau : le passer au premier plan (plusieurs panneaux
  // peuvent rester ouverts en même temps — voir empilement_panneaux.ts).
  container.addEventListener("pointerdown", () => passerAuDevant(container));

  const btnOnglets: Record<Onglet, HTMLButtonElement> = {
    quetes: document.createElement("button"),
    informations: document.createElement("button"),
  };
  btnOnglets.quetes.type = "button";
  btnOnglets.informations.type = "button";
  btnOnglets.quetes.addEventListener("click", () => {
    onglet = "quetes";
    render();
  });
  btnOnglets.informations.addEventListener("click", () => {
    onglet = "informations";
    render();
  });
  onglets.append(btnOnglets.quetes, btnOnglets.informations);

  /** Re-rend le contenu de l'onglet courant (uniquement si ouvert). */
  function render(): void {
    btnOnglets.quetes.textContent = "Quêtes";
    btnOnglets.informations.textContent = "Informations";
    btnOnglets.quetes.className = "journal-onglet" + (onglet === "quetes" ? " actif" : "");
    btnOnglets.informations.className = "journal-onglet" + (onglet === "informations" ? " actif" : "");

    if (!ouvert) {
      container.style.display = "none";
      lastSignature = "";
      return;
    }
    container.style.display = "flex";
    lastSignature = signature();

    contenu.textContent = "";
    if (onglet === "informations") {
      const vide = div("journal-vide");
      vide.textContent = "Bientôt : informations sur le monde, le bestiaire et les origines.";
      contenu.appendChild(vide);
      return;
    }

    const entrees = questLog.entrees();
    if (entrees.length === 0) {
      const vide = div("journal-vide");
      vide.textContent = "Aucune quête acceptée pour le moment. Parle aux habitants de la clairière…";
      contenu.appendChild(vide);
      return;
    }

    // Re-validation de la sélection : si la quête sélectionnée n'existe
    // plus (retournée, etc.), on tombe sur la première.
    if (selectionId === null || !entrees.some((e) => e.def.id === selectionId)) {
      selectionId = entrees[0].def.id;
    }

    // DEUX COLONNES verticales dans UN SEUL conteneur flex-row :
    // liste à gauche, détail à droite (jamais empilées).
    const deuxColonnes = div("journal-2col");
    deuxColonnes.appendChild(colonneListe(entrees));
    deuxColonnes.appendChild(colonneDetail(entrees));
    contenu.appendChild(deuxColonnes);
  }

  /** Icône d'état d'une quête (liste de gauche). */
  function iconeEtat(etat: QuestEtat): string {
    if (etat === "a_rendre") return "🔔";
    if (etat === "active") return "🔹";
    return "✅";
  }

  /** Colonne gauche : liste des quêtes (icône d'état + nom). Le scroll
   *  interne ne redimensionne jamais le panneau. */
  function colonneListe(entrees: ReturnType<QuestLog["entrees"]>): HTMLDivElement {
    const liste = div("journal-liste");
    for (const { def, entry } of entrees) {
      const ligne = div("journal-liste-ligne" + (def.id === selectionId ? " actif" : ""));
      const icone = div("journal-liste-icone");
      icone.textContent = iconeEtat(entry.etat);
      const nom = div("journal-liste-nom");
      nom.textContent = def.titre;
      ligne.append(icone, nom);
      ligne.classList.add("clicable");
      ligne.addEventListener("click", () => {
        if (selectionId !== def.id) {
          selectionId = def.id;
          render();
        }
      });
      liste.appendChild(ligne);
    }
    return liste;
  }

  /** Colonne droite : détail de la quête sélectionnée (scroll interne). */
  function colonneDetail(entrees: ReturnType<QuestLog["entrees"]>): HTMLDivElement {
    const detail = div("journal-detail");
    const selectionnee = entrees.find((e) => e.def.id === selectionId);
    if (selectionnee === undefined) {
      const vide = div("journal-detail-vide");
      vide.textContent = "Sélectionne une quête à gauche.";
      detail.appendChild(vide);
      return detail;
    }
    detail.appendChild(carteQuete(selectionnee.def, selectionnee.entry));
    return detail;
  }

  /** Carte d'une entrée de quête : titre, badge, donneur, objectif, progression. */
  function carteQuete(def: QuestDef, entry: QuestEntry): HTMLDivElement {
    const carte = div("journal-quete");

    const ligne1 = div("journal-quete-ligne1");
    const titreQ = div("journal-quete-titre");
    titreQ.textContent = def.titre;
    const badge = div("journal-badge");
    badge.dataset.etat = entry.etat;
    badge.textContent = LIBELLE_ETAT[entry.etat];
    ligne1.append(titreQ, badge);

    const donneur = div("journal-quete-donneur");
    donneur.textContent = `Donnée par ${def.donneur}`;

    const objectif = div("journal-quete-objectif");
    objectif.textContent = def.objectifTexte;

    carte.append(ligne1, donneur, objectif);

    // Progression chiffrée pour les objectifs « tuer ».
    if (def.objectif.type === "tuer") {
      const prog = div("journal-quete-progression");
      prog.textContent = `Progression : ${Math.min(entry.progression, def.objectif.nombre)}/${def.objectif.nombre}`;
      carte.appendChild(prog);
    }
    return carte;
  }

  const api: JournalApi = {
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
    // Re-rend si l'état a changé (quêtes progressées pendant qu'il est ouvert).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}