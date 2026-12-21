/**
 * Choix d'origine (P2) : superposition DOM affichée au démarrage ou sur
 * « Nouvelle partie ». Le catalogue vient de src/game/origines.ts (données
 * pures) ; ce module ne fait que le présenter et résoudre une promesse au clic.
 *
 * Pas de système par frame ici : c'est un écran modal one-shot, piloté
 * par main.ts via `await chooseOrigine()`.
 */
import { ORIGINES, type OrigineId } from "../game/origines";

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
 * Affiche le choix d'origine et se résout avec l'id cliqué.
 * L'appelant attend simplement la promesse : le reste du jeu
 * (boucle, rendu) démarre après.
 */
export function chooseOrigine(): Promise<OrigineId> {
  const el = ensureOverlay();
  el.textContent = "";

  const panel = document.createElement("div");
  panel.className = "creation-panel";

  const title = document.createElement("div");
  title.className = "creation-title";
  title.textContent = "Choisis ton Origine";
  panel.appendChild(title);

  const subtitle = document.createElement("div");
  subtitle.className = "creation-subtitle";
  subtitle.textContent = "Ton talent signature définit ton rôle en combat (P2).";
  panel.appendChild(subtitle);

  const grid = document.createElement("div");
  grid.className = "origin-grid";
  panel.appendChild(grid);

  el.appendChild(panel);
  return new Promise<OrigineId>((resolve) => {
    for (const origine of ORIGINES) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "origin-card";

      const name = document.createElement("div");
      name.className = "origin-name";
      name.textContent = origine.nom;
      card.appendChild(name);

      const role = document.createElement("div");
      role.className = "origin-role";
      role.textContent = origine.role;
      card.appendChild(role);

      const talent = document.createElement("div");
      talent.className = "origin-talent";
      talent.textContent = `Talent : ${origine.talent}`;
      card.appendChild(talent);

      const desc = document.createElement("div");
      desc.className = "origin-desc";
      desc.textContent = origine.description;
      card.appendChild(desc);

      const voies = document.createElement("div");
      voies.className = "origin-voies";
      voies.textContent = origine.voies.map((v) => v.nom).join(" · ");
      card.appendChild(voies);

      card.addEventListener("click", () => {
        el.classList.add("hidden");
        resolve(origine.id);
      });
      grid.appendChild(card);
    }

    el.classList.remove("hidden");
  });
}