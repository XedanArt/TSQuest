/**
 * Barre inférieure (façon Dofus / BG3) : bandeau fixe en bas de l'écran.
 *
 * Quatre sections, de gauche à droite :
 *  1. **Orbe de PV** avec le portrait du joueur (remplissage « liquide »).
 *  2. **Slots rapides** (grille 2×2) — 4 emplacements configurables pour des
 *     CONSOMMABLES. Clic gauche : utiliser le slot (ou choisir un consommable
 *     s'il est vide) ; clic droit (slot rempli) : changer / vider. Un
 *    cooldown en secondes s'affiche en coin après usage.
 *  3. **Barre de sorts** : grille FIXE de 3 rangées × 10 colonnes ; les
 *     sorts connus remplissent les cases de gauche à droite, le reste est
 *     composé de cases vides (jamais de « vide » → taille toujours stable).
 *     En combat, ces cases deviennent les sorts du combat (clic → le
 *     SÉLECTIONNE, puis clic sur la carte ennemie du panneau `#combat`
 *     → lancement sur la cible).
 *  4. **Section combat** (affichée UNIQUEMENT pendant un combat) : boutons
 *     ✅ Prêt / 🗡️ Frappe / ⏭️ Fin du tour + mini-log scrollable des tours.
 *  5. **Boutons système** (grille 4×2) : 5 boutons réels (🧙 Personnage,
 *     🎒 Inventaire, 📜 Journal, 📖 Sorts, ⚙️ Options) + 3 emplacements
 *     réservés à venir, pour anticiper la place des futurs panneaux.
 *
 * Toutes les cases utilisent la même taille (variable CSS `--bb-case`) et
 * la hauteur de la barre est figée : aucun élément ne peut redimensionner.
 *
 * Comme les autres panneaux, la structure est construite UNE seule fois puis le
 * contenu n'est rafraîchi que quand une clé de changement pertinent bouge
 * (origine, voie, PV, contenu des slots, cooldowns) — pas de re-render.
 *
 * Aucun asset image n'existe encore dans le projet : portraits et icônes
 * sont des EMOJIS placeholder (maps en bas de module), facilement
 * remplaçables par de vraies images plus tard.
 *
 * La barre N'EST PLUS masquée pendant un combat : la section `.bb-combat`
 * (boutons Prêt/Frappe/Fin du tour + mini-log) prend le relais et les
 * cases de sorts cliquables. Le panneau `#combat` devient le bloc
 * esthétique central d'initiative (cards PV dans l'ordre d'initiative,
 * phase, pips PA) ; sa phase « préparée » accueille le choix de place.
 */
import { sortsDeJoueur } from "../game/spells";
import { getItem } from "../game/items";
import type { ElementId } from "../game/origines";
import type { Sort } from "../game/spells";
import type { PlayerEntity, System } from "../game/world";
import type { CombatUi } from "./combat_ui";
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

/** Icône placeholder par élément (même palette que le panneau de combat).
 * Exporté : le panneau Sorts (spellbook.ts) s'en sert pour ses cases. */
export const ICON_PAR_ELEMENT: Record<ElementId, string> = {
  feu: "🔥",
  air: "💨",
  eau: "💧",
  terre: "🪨",
  neutre: "⚔️",
};

/** Boutons système : [icône, tooltip]. Les 5 index sont câblés dans main.ts
 * (0=🧙 Personnage, 1=🎒 Inventaire, 2=📜 Journal, 3=📖 Sorts, 4=⚙️ Options). */
const BOUTONS_SYSTEME: readonly (readonly [string, string])[] = [
  ["🧙", "Personnage"],
  ["🎒", "Inventaire"],
  ["📜", "Journal"],
  ["📖", "Sorts"],
  ["⚙️", "Options"],
];

/**
 * Contrat des slots rapides, implémenté dans main.ts (qui détient l'état :
 * inventaire, cooldowns, persistance). La bottom bar se contente d'afficher
 * le contenu et de relayer les clics — aucune logique de jeu ici.
 */
export interface SlotsRapidesApi {
  /** Les 4 entrées (id de consommable ou null) — lecture seule ici. */
  getSlots(): readonly (string | null)[];
  /** Cooldown restant du slot, en secondes (0 = prêt). */
  getCooldown(index: number): number;
  /** Utilise le consommable du slot (effet, inventaire, cooldown…). */
  utiliserSlot(index: number): void;
  /** Assigne (ou libère avec `null`) le consommable d'un slot ; persiste. */
  attribuerSlot(index: number, itemId: string | null): void;
  /** Consommables en stock (quantité > 0) pour le menu d'attribution. */
  obtenirConsommables(): { id: string; nom: string; icone: string; qte: number }[];
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

/** Tooltip d'un sort : nom, coût PA, portée, effet. Exporté : le panneau
 * Sorts (spellbook.ts) réutilise exactement le même texte. */
export function infoBulleSort(sort: Sort): string {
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
 * cliqué (0=🧙 Personnage, 1=🎒 Inventaire, 2=📜 Journal, 3=📖 Sorts,
 * 4=⚙️ Options). main.ts branche les 5 index sur les panneaux correspondants.
 * @param slots - (optionnel) API des slots rapides ; absente, les 4 cases
 * restent décoratives (pointillés), comme avant.
 * @param combat - (optionnel) API du combat ; absente, la section `.bb-combat`
 * n'est pas affichée et les cases de sorts restent inertes.
 */
export function setupBottomBar(
  player: PlayerEntity,
  el: HTMLElement,
  onSysClick?: (index: number) => void,
  slots?: SlotsRapidesApi,
  combat?: CombatUi,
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

  // ── 2. Slots rapides : 4 emplacements configurables (consommables).
  //     Construits UNE fois ; seul leur CONTENU change (icône + cooldown).
  const quick = div("bb-section bb-quick");
  brancherTooltip(quick, () =>
    slots !== undefined ? "Slots rapides — consommables" : "Slots rapides — réservés",
  );
  const caseSlots: HTMLDivElement[] = [];
  for (let i = 0; i < 4; i++) {
    const caseSlot = div("bb-slot bb-slot-vide");
    caseSlot.textContent = "·";
    brancherTooltip(caseSlot, () => infoBulleSlot(i));
    if (slots !== undefined) {
      caseSlot.addEventListener("click", () => {
        if (slots.getSlots()[i] === null) ouvrirMenuSlot(i);
        else slots.utiliserSlot(i);
      });
      caseSlot.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        if (slots.getSlots()[i] !== null) ouvrirMenuSlot(i);
      });
    }
    caseSlots.push(caseSlot);
    quick.appendChild(caseSlot);
  }

  /** Tooltip dynamique d'un slot rapide (vide / assigné / en cooldown). */
  function infoBulleSlot(i: number): string {
    if (slots === undefined) return `Emplacement rapide ${i + 1}/4 — réservé`;
    const id = slots.getSlots()[i];
    const cd = Math.ceil(slots.getCooldown(i));
    if (id === null) return `Emplacement rapide ${i + 1}/4 — vide (clic : choisir un consommable)`;
    const def = getItem(id);
    const base = def !== undefined ? `${def.nom} — ${def.description}` : id;
    return cd > 0 ? `${base} · recharge ${cd}s` : `${base} · clic : utiliser · clic droit : changer`;
  }

  // ── Menu d'attribution d'un slot (petit popup au-dessus de la barre).
  //     Construit à la demande, détruit au clic extérieur ou Échap. ──────
  let menuSlot: HTMLDivElement | null = null;

  function fermerMenuSlot(): void {
    if (menuSlot === null) return;
    menuSlot.remove();
    menuSlot = null;
    document.removeEventListener("mousedown", surClicExterieurMenu, true);
    document.removeEventListener("keydown", surEchapMenu, true);
  }

  function surClicExterieurMenu(ev: MouseEvent): void {
    if (menuSlot !== null && ev.target instanceof Node && menuSlot.contains(ev.target)) return;
    fermerMenuSlot();
  }

  function surEchapMenu(ev: KeyboardEvent): void {
    if (ev.key === "Escape") { ev.stopPropagation(); fermerMenuSlot(); }
  }

  function ouvrirMenuSlot(i: number): void {
    if (slots === undefined) return;
    fermerMenuSlot();
    const menu = div("bb-picker");
    const ajoute = (label: string, onClick: () => void): void => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bb-picker-btn";
      b.textContent = label;
      b.addEventListener("click", () => { onClick(); fermerMenuSlot(); });
      menu.appendChild(b);
    };
    for (const c of slots.obtenirConsommables()) {
      ajoute(`${c.icone} ${c.nom} ×${c.qte}`, () => slots?.attribuerSlot(i, c.id));
    }
    if (slots.getSlots()[i] !== null) ajoute("✖ Vider l'emplacement", () => slots?.attribuerSlot(i, null));
    if (menu.childElementCount === 0) {
      const vide = div("bb-picker-vide");
      vide.textContent = "Aucun consommable en stock";
      menu.appendChild(vide);
    }
    // Positionné juste au-dessus de la section des slots rapides.
    const rect = quick.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.round(rect.left))}px`;
    menu.style.bottom = `${Math.round(window.innerHeight - rect.top) + 6}px`;
    document.body.appendChild(menu);
    menuSlot = menu;
    document.addEventListener("mousedown", surClicExterieurMenu, true);
    document.addEventListener("keydown", surEchapMenu, true);
  }

  /** Peuplage visuel des 4 slots : icône, cases vides, compte à rebours. */
  function afficherSlots(): void {
    if (slots === undefined) return;
    const entries = slots.getSlots();
    for (let i = 0; i < 4; i++) {
      const caseSlot = caseSlots[i];
      const id = entries[i];
      const cd = Math.ceil(slots.getCooldown(i));
      const def = id !== null ? getItem(id) : undefined;
      caseSlot.textContent = "";
      caseSlot.classList.toggle("bb-slot-vide", id === null || def === undefined);
      caseSlot.classList.toggle("bb-slot-cooldown", cd > 0);
      if (id === null || def === undefined) {
        caseSlot.textContent = "·";
      } else {
        caseSlot.textContent = def.icone ?? "❔";
        if (cd > 0) {
          const overlay = document.createElement("span");
          overlay.className = "bb-cooldown";
          overlay.textContent = String(cd);
          caseSlot.appendChild(overlay);
        }
      }
    }
  }

  // ── 3. Barre de sorts : grille FIXE de 3 rangées × 10 colonnes. ───────
  const sortsZone = div("bb-section bb-spells");
  sortsZone.title = "Sorts";
  let sortsSignature = "";
  /** Boutons de sorts remplis (indice = index du sort) — cliquables en combat. */
  let boutonsSorts: HTMLButtonElement[] = [];

  /** Nombre total de cases de sorts (3 rangées × 10 colonnes). */
  const NB_CASES_SOLDS = 30;

  /** Remplit la grille fixe : sorts connus puis cases vides jusqu'à 30. */
  function peuplerSorts(sorts: readonly Sort[]): void {
    const sig = sorts.map((s) => s.id).join(",");
    if (sig === sortsSignature) return;
    sortsSignature = sig;
    sortsZone.textContent = "";
    boutonsSorts = [];
    const nbRemplies = Math.min(sorts.length, NB_CASES_SOLDS);
    for (let i = 0; i < nbRemplies; i++) {
      const s = sorts[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bb-slot bb-sort";
      btn.dataset.element = s.element;
      btn.textContent = ICON_PAR_ELEMENT[s.element] ?? "✨";
      brancherTooltip(btn, () => infoBulleSort(s));
      // Flow 2 temps : le clic SÉLECTIONNE le sort (surlignage), puis le
      // clic sur la carte ennemie (panneau `#combat`) le lance sur la cible.
      if (combat !== undefined) btn.addEventListener("click", () => combat.selectionnerSort(i));
      boutonsSorts.push(btn);
      sortsZone.appendChild(btn);
    }
    // Cases vides : la grille fait TOUJOURS la même taille, qu'il y ait
    // 0 sort ou 30 sorts connu (l'utilisateur préfère des cases vides).
    for (let i = nbRemplies; i < NB_CASES_SOLDS; i++) {
      const vide = div("bb-slot bb-slot-vide");
      brancherTooltip(vide, () => "Emplacement de sort — libre");
      sortsZone.appendChild(vide);
    }
  }

  // ── 4. Boutons système : 5 réels + 3 emplacements réservés (grille 4×2,
  //     taille figée, place anticipée pour les futurs panneaux). ─────────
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
  for (let i = 0; i < 3; i++) {
    const reserve = div("bb-slot bb-slot-vide");
    reserve.textContent = "·";
    brancherTooltip(reserve, () => "Emplacement réservé — à venir");
    sys.appendChild(reserve);
  }

  // ── 3-bis. Section combat : boutons d'action + mini-log, affichée
  //     UNIQUEMENT pendant un combat (classe .cache sinon). Construite une
  //     seule fois ; son contenu/visibilité suit `combat` via la signature.
  const combatSection = div("bb-section bb-combat cache");
  let boutonsCombatVisibles = false;

  function boutonCombat(label: string, tip: string): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bb-slot bb-combat-btn";
    b.textContent = label;
    brancherTooltip(b, () => tip);
    return b;
  }

  const bPret = boutonCombat("✅ Prêt", "Lancer le combat (initiative)");
  const bFrappe = boutonCombat("🗡️ Frappe", "Attaque basique neutre — portée 0-1 case");
  const bFin = boutonCombat("⏭️ Fin du tour", "Terminer votre tour (phase ennemie)");
  const combatLog = div("bb-combat-log");
  // Boutons empilés verticalement à gauche (3 × une rangée de la barre),
  // mini-log à droite : tout est contenu dans la hauteur de la barre.
  const boutonsCombat = div("bb-combat-boutons");
  boutonsCombat.append(bPret, bFrappe, bFin);
  combatSection.append(boutonsCombat, combatLog);

  if (combat !== undefined) {
    bPret.addEventListener("click", () => combat.preter());
    bFrappe.addEventListener("click", () => combat.frapper());
    bFin.addEventListener("click", () => combat.finDuTour());
  }

  /** Synchronise la section combat avec l'état du moteur (si présent). */
  function afficherCombat(): void {
    const enCombat = combat !== undefined && combat.isActive();
    combatSection.classList.toggle("cache", !enCombat);
    if (!enCombat) {
      // Hors combat : tout est remis à zéro (cases de sorts actives, log vide).
      if (boutonsCombatVisibles) {
        boutonsCombatVisibles = false;
        for (const b of boutonsSorts) {
          b.disabled = false;
          b.classList.remove("sort-selectionne");
        }
        combatLog.textContent = "";
      }
      return;
    }
    boutonsCombatVisibles = true;
    const commence = combat.aCommence();
    const finie = combat.estFinie();
    bPret.style.display = commence || finie ? "none" : "";
    bFrappe.style.display = commence && !finie ? "" : "none";
    bFin.style.display = commence && !finie ? "" : "none";
    bPret.disabled = commence || finie || !combat.peutPreter();
    bFrappe.disabled = finie || !combat.peutFrapper();
    bFin.disabled = finie;
    // Sorts : désactivés si impossible à lancer ; le sort sélectionné
    // (flow cible) est surligné (classe `sort-selectionne`).
    const selection = combat.sortSelectionne();
    for (let i = 0; i < boutonsSorts.length; i++) {
      boutonsSorts[i].disabled = finie || !combat.peutLancerSort(i);
      boutonsSorts[i].classList.toggle("sort-selectionne", selection === i);
    }
    // Mini-log : reconstruit à chaque changement de clé (≤ 40 divs).
    combatLog.textContent = "";
    for (const l of combat.getLignes()) {
      const ligne = document.createElement("div");
      ligne.className = "bb-combat-ligne";
      ligne.textContent = l;
      combatLog.appendChild(ligne);
    }
    combatLog.scrollTop = combatLog.scrollHeight;
  }

  el.append(sectionHp, quick, sortsZone, combatSection, sys);

  // ── Rafraîchissement (uniquement quand la clé change) ──────────────────
  return (world, _dt) => {
    void world;
    void _dt;
    const a = player.avatar;
    // Clé élargie : l'état des slots (ids + cooldowns arrondis à la
    // seconde) doit déclencher un re-render du contenu des 4 cases.
    let slotsKey = "";
    if (slots !== undefined) {
      const cds = slots.getSlots().map((_, i) => Math.ceil(slots.getCooldown(i)));
      slotsKey = `:${slots.getSlots().join(",")}:${cds.join(",")}`;
    }
    const combatKey = combat !== undefined ? `:${combat.signature()}` : "";
    const key = a
      ? `${a.origineId}:${a.voieId}:${a.pv}/${a.pvMax}${slotsKey}${combatKey}`
      : `sans-avatar${slotsKey}${combatKey}`;
    if (key === last) return;
    last = key;

    afficherSlots();
    afficherCombat();

    if (a === undefined) {
      textePv.textContent = "—";
      remplissage.style.height = "0%";
      portrait.textContent = "👤";
      peuplerSorts([]);
      return;
    }

    const pct = Math.min(100, Math.round((a.pv / a.pvMax) * 100));
    remplissage.style.height = `${pct}%`;
    textePv.textContent = `${a.pv} / ${a.pvMax}`;
    portrait.textContent = PORTRAIT_PAR_ORIGINE[a.origineId] ?? "👤";
    peuplerSorts(sortsDeJoueur(a.origineId, a.voieId));
  };
}