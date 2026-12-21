/**
 * HUD hors combat : panneau DOM `#hud` (fiche personnage).
 *
 * La structure du panneau est construite UNE seule fois ; le contenu n'est
 * rafraîchi que lorsque quelque chose de pertinent change (origine, voie,
 * niveau, XP, PV, position, inventaire) — pas de re-render inutile à
 * chaque frame (clé de déduplication en bas de module).
 *
 * Aucune logique de jeu ici : lecture seule de `player.avatar` et des
 * données (origines, sorts, progression, objets).
 */
import { getOrigine, nomDeVoie } from "../game/origines";
import { nomDeItem } from "../game/items";
import { sortsDeJoueur } from "../game/spells";
import { xpNeededForLevel } from "../game/progression";
import type { PlayerEntity, System } from "../game/world";

export function setupHud(player: PlayerEntity, el: HTMLElement): System {
  let last = "";

  // ── Structure : construite une seule fois ──────────────────────────────
  el.textContent = "";
  const titre = document.createElement("div");
  titre.className = "hud-titre";
  titre.textContent = "Fiche personnage";
  el.appendChild(titre);

  /** Ligne label → valeur. Retourne le span de valeur. */
  const ligne = (label: string): HTMLSpanElement => {
    const row = document.createElement("div");
    row.className = "hud-ligne";
    const l = document.createElement("span");
    l.className = "hud-label";
    l.textContent = label;
    const v = document.createElement("span");
    v.className = "hud-valeur";
    row.append(l, v);
    el.appendChild(row);
    return v;
  };

  /** Ligne label + barre de progression. Retourne { texte, remplissage }. */
  const ligneBarre = (label: string, classeRemplissage: string) => {
    const row = document.createElement("div");
    row.className = "hud-ligne";
    const l = document.createElement("span");
    l.className = "hud-label";
    l.textContent = label;
    const v = document.createElement("span");
    v.className = "hud-valeur";
    row.append(l, v);
    const barre = document.createElement("div");
    barre.className = "hud-barre";
    const remplissage = document.createElement("div");
    remplissage.className = `hud-barre-remplissage ${classeRemplissage}`;
    remplissage.style.width = "0%";
    barre.appendChild(remplissage);
    el.append(row, barre);
    return { texte: v, remplissage };
  };

  const separateur = (): void => {
    const sep = document.createElement("div");
    sep.className = "hud-separateur";
    el.appendChild(sep);
  };

  const valeurOrigine = ligne("Origine");
  const valeurVoie = ligne("Voie");
  const valeurNiveau = ligne("Niveau");
  const xp = ligneBarre("XP", "hud-barre-xp");
  const pv = ligneBarre("PV", "");
  const valeurRessources = ligne("PA · PM");
  const valeurStats = ligne("Stats");
  const valeurPosition = ligne("Position");

  separateur();
  const sortsConteneur = document.createElement("div");
  sortsConteneur.className = "hud-liste";
  el.appendChild(sortsConteneur);

  separateur();
  const inventaireConteneur = document.createElement("div");
  inventaireConteneur.className = "hud-liste";
  el.appendChild(inventaireConteneur);

  // ── Rafraîchissement (uniquement quand la clé change) ──────────────────
  function rafraichir(): void {
    const a = player.avatar;
    if (a === undefined) {
      valeurPosition.textContent = `(${player.grid.x}, ${player.grid.z})`;
      return;
    }

    const origine = getOrigine(a.origineId);
    valeurOrigine.textContent = origine?.nom ?? a.origineId;
    valeurVoie.textContent = nomDeVoie(a.origineId, a.voieId);
    valeurNiveau.textContent = `${a.niveau}`;

    // XP : progression vers le niveau suivant.
    const seuil = xpNeededForLevel(a.niveau);
    xp.texte.textContent = `${a.xp} / ${seuil}`;
    xp.remplissage.style.width = `${Math.min(100, Math.round((a.xp / seuil) * 100))}%`;

    pv.texte.textContent = `${a.pv} / ${a.pvMax}`;
    pv.remplissage.style.width = `${Math.min(100, Math.round((a.pv / a.pvMax) * 100))}%`;

    valeurRessources.textContent = `${a.pa}/${a.paMax} · ${a.pm}/${a.pmMax}`;
    valeurStats.textContent =
      `F ${a.force} · Ag ${a.agilite} · Int ${a.intelligence} · Cha ${a.chance}`;
    valeurPosition.textContent = `(${player.grid.x}, ${player.grid.z})`;

    // Sorts réellement utilisables (Origine ET Voie du joueur).
    const sorts = sortsDeJoueur(a.origineId, a.voieId);
    sortsConteneur.textContent = sorts.length
      ? sorts.map((s) => `${s.nom} (${s.coutPA} PA)`).join(" · ")
      : "Sorts : aucun";
    sortsConteneur.title = sorts.map((s) => s.effet).join("\n");

    // Inventaire (butin accumulé).
    const entrees = Object.entries(a.inventaire).filter(([, qte]) => qte > 0);
    inventaireConteneur.textContent = entrees.length
      ? entrees.map(([id, qte]) => `${nomDeItem(id)} ×${qte}`).join(" · ")
      : "Inventaire : vide";
  }

  return (world, _dt) => {
    void world;
    void _dt;
    const a = player.avatar;
    const key = a
      ? `${a.origineId}:${a.voieId}:${a.niveau}:${a.xp}:${a.pv}:${player.grid.x},${player.grid.z}`
      : `${player.grid.x},${player.grid.z}`;
    if (key !== last) {
      last = key;
      rafraichir();
    }
  };
}