/**
 * Journal (livre de quêtes) : panneau modal DOM ouvert depuis le bouton 📜
 * de la bottom bar. Deux onglets :
 *   - « Quêtes » : les entrées du QuestLog, triées par état
 *     (à rendre > en cours > terminée), avec badge et progression ;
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

  const signature = (): string => {
    if (!ouvert) return "fermé";
    const quetes = questLog
      .entrees()
      .map(({ def, entry }) => `${def.id}:${entry.etat}:${entry.progression}`)
      .join("|");
    return `${onglet}|${quetes}`;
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
  header.append(titre, onglets, btnFermer);
  const contenu = div("journal-contenu");
  panel.append(header, contenu);
  container.appendChild(panel);
  container.addEventListener("click", (e) => {
    // Clic hors du panneau (sur le voile) : fermeture.
    if (e.target === container) api.close();
  });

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
    for (const { def, entry } of entrees) {
      contenu.appendChild(carteQuete(def, entry));
    }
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
    // Re-rend si l'état a changé (quêtes progressées pendant qu'il est ouvert).
    if (signature() !== lastSignature) render();
  };

  return { api, system };
}