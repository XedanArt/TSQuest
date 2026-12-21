/**
 * Choix de Voie (P2 étape 5) : même pattern que origin_chooser.ts — superposition
 * DOM one-shot, promise résolue au clic, aucune logique de jeu ici.
 *
 * Le joueur choisit UNE Voie pour sa partie : elle filtre son sort signature
 * (voir `sortsDeJoueur` dans src/game/spells.ts). Le catalogue des Voies vient
 * de src/game/origines.ts (données pures).
 */
import type { OrigineId } from "../game/origines";
import { getOrigine } from "../game/origines";
import { sortsDeVoie } from "../game/spells";

/** Élément superposition, créé une seule fois (singleton paresseux). */
let overlay: HTMLDivElement | null = null;

function ensureOverlay(): HTMLDivElement {
  if (overlay !== null) return overlay;
  const el = document.createElement("div");
  el.id = "creation";
  el.className = "hidden";
  document.body.appendChild(el);
  overlay = el;
  return el;
}

/**
 * Affiche le choix de Voie pour une origine donnée et se résout avec l'id
 * de la Voie choisie. Si l'origine est inconnue (ne devrait pas arriver :
 * main.ts valide toujours avant), retourne `null`.
 */
export function chooseVoie(origineId: OrigineId): Promise<string | null> {
  const origine = getOrigine(origineId);
  if (origine === undefined) return Promise.resolve<string | null>(null);

  const el = ensureOverlay();
  el.textContent = "";

  const panel = document.createElement("div");
  panel.className = "creation-panel";

  const title = document.createElement("div");
  title.className = "creation-title";
  title.textContent = `Choisis ta Voie — ${origine.nom}`;
  panel.appendChild(title);

  const subtitle = document.createElement("div");
  subtitle.className = "creation-subtitle";
  subtitle.textContent =
    "Ta Voie définit ta spécialisation : elle détermine ton sort signature et ton rôle en combat.";
  panel.appendChild(subtitle);

  const grid = document.createElement("div");
  grid.className = "origin-grid";
  panel.appendChild(grid);

  el.appendChild(panel);
  return new Promise<string>((resolve) => {
    for (const voie of origine.voies) {
      const sort = sortsDeVoie(origine.id, voie.id)[0];

      const card = document.createElement("button");
      card.type = "button";
      card.className = "origin-card";

      const name = document.createElement("div");
      name.className = "origin-name";
      name.textContent = voie.nom;
      card.appendChild(name);

      const role = document.createElement("div");
      role.className = "origin-role";
      role.textContent = voie.role;
      card.appendChild(role);

      if (sort !== undefined) {
        const spell = document.createElement("div");
        spell.className = "origin-talent";
        spell.textContent = `Sort signature : ${sort.nom} (${sort.coutPA} PA)`;
        card.appendChild(spell);
      }

      const desc = document.createElement("div");
      desc.className = "origin-desc";
      desc.textContent =
        sort !== undefined ? sort.effet : "Spécialisation documentée, jouable bientôt.";
      card.appendChild(desc);

      card.addEventListener("click", () => {
        el.classList.add("hidden");
        resolve(voie.id);
      });
      grid.appendChild(card);
    }

    el.classList.remove("hidden");
  });
}