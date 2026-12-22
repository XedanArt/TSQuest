/**
 * Barre inférieure (façon Dofus / BG3) : bandeau fixe en bas de l'écran.
 *
 * Quatre sections, de gauche à droite :
 *  1. **Orbe de PV** avec le portrait du joueur (remplissage « liquide »).
 *  2. **Slots rapides** (carré coupé en 4, grille 2×2) — emplacements
 *     d'armes/objets pour l'instant vides (logique à venir).
 *  3. **Barre de sorts** : grille de 3 rangées × N colonnes de petits
 *     carrés, peuplée depuis `sortsDeJoueur()` (Origine + Voie).
 *  4. **Boutons système** (grille 2×2) : le bouton 📜 ouvre le Journal
 *     (quêtes) ; les autres restent des placeholders visuels.
 *
 * Comme `hud.ts`, la structure est construite UNE seule fois puis le
 * contenu n'est rafraîchi que quand une clé de changement pertinent bouge
 * (origine, voie, PV) — pas de re-render à chaque frame.
 *
 * Aucun asset image n'existe encore dans le projet : portraits et icônes
 * sont des EMOJIS placeholder (maps en bas de module), facilement
 * remplaçables par de vraies images plus tard.
 *
 * La barre est masquée pendant un combat (classe `.cache`, même mécanisme
 * que `#hint`) : le panneau de combat affiche déjà PV et PA.
 */
import { sortsDeJoueur } from "../game/spells";
import type { ElementId } from "../game/origines";
import type { Sort } from "../game/spells";
import type { PlayerEntity, System } from "../game/world";
import { getItem } from "../game/items";
import { SLOTS, SLOT_META, type Equipement } from "../game/equipment";
import { brancherTooltip } from "./tooltip";

/** Portrait placeholder par Origine (emoji, remplaçable par un asset).
 * Exporté : la vue de dialogue et l'interaction s'en servent pour le
 * portrait du joueur (côté « premier plan »). */
export const PORTRAIT_PAR_ORIGINE: Record<string, string> = {
  catalyzer: "⚗️",
  dorvaal: "🐺",
  demino: "🛡️",
  tyran: "🦖",
  sang_dragon: "🐉",
  nyraneide: "🌿",
};

/** Icône placeholder par élément (même palette que le panneau de combat). */
const ICON_PAR_ELEMENT: Record<ElementId, string> = {
  feu: "🔥",
  air: "💨",
  eau: "💧",
  terre: "🪨",
  neutre: "⚔️",
};

/** Boutons système : [icône, tooltip]. 🎒 (Sac) et 📜 (Journal) sont câblés. */
const BOUTONS_SYSTEME: readonly (readonly [string, string])[] = [
  ["🎒", "Sac — équipement & inventaire"],
  ["📜", "Journal — quêtes & informations"],
  ["📖", "Livre des sorts — à venir"],
  ["⚙️", "Options — à venir"],
];

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Tooltip d'un sort de la barre : nom, coût PA, portée, effet. */
function infoBulleSort(sort: Sort): string {
  const portee =
    sort.porteeMin === sort.porteeMax
      ? `portée ${sort.porteeMin}`
      : `portée ${sort.porteeMin}–${sort.porteeMax}`;
  return `${sort.nom} — ${sort.coutPA} PA · ${portee} · ${sort.effet}`;
}

/**
 * Construit la bottom bar dans `el` (le `<div id="bottom-bar">` du HTML)
 * et retourne le système de rafraîchissement (à ajouter à la boucle).
 *
 * @param onSysClick - (optionnel) appelé avec l'index du bouton système
 * cliqué (0=🎒 1=📜 2=📖 3=⚙️). main.ts branche l'index 1 sur le Journal.
 */
export function setupBottomBar(
  player: PlayerEntity,
  el: HTMLElement,
  onSysClick?: (index: number) => void,
): System {
  let last = "";

  el.textContent = "";

  // ── 1. Orbe de PV (portrait + remplissage liquide) ────────────────────
  const sectionHp = div("bb-section bb-hp");
  const orbe = div("orb-pv");
  const remplissage = div("orb-remplissage");
  const portrait = div("orb-portrait");
  const textePv = div("orb-texte");
  orbe.append(remplissage, portrait, textePv);
  brancherTooltip(orbe, () => "Points de vie");
  sectionHp.appendChild(orbe);

  // ── 2. Slots rapides : 3 emplacements d'équipement + 1 placeholder ─────
  const quick = div("bb-section bb-quick");
  brancherTooltip(quick, () => "Équipement — voir la Fiche personnage (bouton 🎒)");
  let eqSignature = "";

  /** Ne repeuple les slots d'équipement que si l'équipement a changé. */
  function peuplerEquipement(eq: Equipement): void {
    const sig = SLOTS.map((s) => eq[s] ?? "").join(",");
    if (sig === eqSignature) return;
    eqSignature = sig;
    quick.textContent = "";
    for (const slot of SLOTS) {
      const itemId = eq[slot];
      const def = itemId !== undefined ? getItem(itemId) : undefined;
      const caseSlot = div("bb-slot bb-slot-equipe");
      if (def !== undefined && itemId !== undefined) {
        caseSlot.textContent = def.icone ?? SLOT_META[slot].icone;
        caseSlot.classList.add("clicable");
        brancherTooltip(caseSlot, () => {
          const d = getItem(itemId);
          if (d === undefined) return "";
          const bonus = Object.entries(d.bonus ?? {})
            .map(([stat, v]) => `+${v} ${stat}`)
            .join(" · ");
          return `${d.nom} (${SLOT_META[slot].nom})${bonus === "" ? "" : ` — ${bonus}`}`;
        });
      } else {
        caseSlot.textContent = SLOT_META[slot].icone;
        caseSlot.classList.add("bb-slot-vide");
        brancherTooltip(caseSlot, () => `${SLOT_META[slot].nom} — vide`);
      }
      quick.appendChild(caseSlot);
    }
    // Placeholder 4 (futurs objets rapides).
    const placeholder = div("bb-slot bb-slot-vide");
    placeholder.textContent = "·";
    brancherTooltip(placeholder, () => "Emplacement rapide — à venir");
    quick.appendChild(placeholder);
  }

  // ── 3. Barre de sorts (3 rangées × N colonnes) ────────────────────────
  const sortsZone = div("bb-section bb-spells");
  sortsZone.title = "Sorts";
  let sortsSignature = "";

  /** Ne repeuple la grille que si la liste des sorts a changé. */
  function peuplerSorts(sorts: readonly Sort[]): void {
    const sig = sorts.map((s) => s.id).join(",");
    if (sig === sortsSignature) return;
    sortsSignature = sig;
    sortsZone.textContent = "";
    for (const s of sorts) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bb-slot bb-sort";
      btn.dataset.element = s.element;
      btn.textContent = ICON_PAR_ELEMENT[s.element] ?? "✨";
      brancherTooltip(btn, () => infoBulleSort(s));
      sortsZone.appendChild(btn);
    }
  }

  // ── 4. Boutons système (journal, puis placeholders) ──────────────────
  const sys = div("bb-section bb-system");
  BOUTONS_SYSTEME.forEach(([icone, tip], index) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bb-slot bb-sys-btn";
    b.textContent = icone;
    brancherTooltip(b, () => tip);
    if (onSysClick !== undefined) {
      b.addEventListener("click", () => onSysClick(index));
    }
    sys.appendChild(b);
  });

  el.append(sectionHp, quick, sortsZone, sys);

  // ── Rafraîchissement (uniquement quand la clé change) ──────────────────
  return (world, _dt) => {
    void world;
    void _dt;
    const a = player.avatar;
    const key = a
      ? `${a.origineId}:${a.voieId}:${a.pv}/${a.pvMax}:${SLOTS.map((s) => a.equipement[s] ?? "").join(",")}`
      : "sans-avatar";
    if (key === last) return;
    last = key;

    if (a === undefined) {
      textePv.textContent = "—";
      remplissage.style.height = "0%";
      portrait.textContent = "👤";
      peuplerSorts([]);
      peuplerEquipement({});
      return;
    }

    const pct = Math.min(100, Math.round((a.pv / a.pvMax) * 100));
    remplissage.style.height = `${pct}%`;
    textePv.textContent = `${a.pv} / ${a.pvMax}`;
    portrait.textContent = PORTRAIT_PAR_ORIGINE[a.origineId] ?? "👤";
    peuplerSorts(sortsDeJoueur(a.origineId, a.voieId));
    peuplerEquipement(a.equipement);
  };
}