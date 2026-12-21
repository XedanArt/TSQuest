/**
 * Couche clavier : la logique du jeu ne touche jamais directement `window`.
 *
 * Deux états sont exposés :
 * - `isDown(code)`     : touche enfoncée en ce moment (déplacement continu) ;
 * - `wasPressed(code)` : touche enfoncée *depuis la dernière frame*
 *   (déclenchements ponctuels : interagir, ouvrir un menu…), vidé à chaque
 *   frame par `endFrame()`.
 */
const down = new Set<string>();
const pressed = new Set<string>();

/** À appeler une fois au démarrage (depuis main.ts). */
export function setupKeyboard(): void {
  window.addEventListener("keydown", (e) => {
    down.add(e.code);
    if (!e.repeat) pressed.add(e.code);
  });
  window.addEventListener("keyup", (e) => {
    down.delete(e.code);
  });
  // Perte de focus : on relâche tout pour éviter les « touches fantômes ».
  window.addEventListener("blur", () => {
    down.clear();
    pressed.clear();
  });
}

/** La touche `code` est-elle actuellement enfoncée ? */
export function isDown(code: string): boolean {
  return down.has(code);
}

/** La touche `code` a-t-elle été pressée depuis la dernière frame ? */
export function wasPressed(code: string): boolean {
  return pressed.has(code);
}

/** À appeler une fois par frame, après l'exécution des systèmes. */
export function endFrame(): void {
  pressed.clear();
}