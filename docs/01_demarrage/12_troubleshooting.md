# 12 — Troubleshooting

## « Cannot find module … » / erreurs de types après un pull

```bash
rm -rf node_modules package-lock.json   # (ou sur PowerShell : Remove-Item -Recurse -Force node_modules)
npm install
npm run typecheck
```

## Le dossier projet impossible à supprimer / verrouillé (EBUSY)

Sur Windows, VS Code (ou un terminal ouvert dedans) garde un handle sur le dossier. Fermer VS Code et les terminaux liés, ou simply vider le contenu en gardant le dossier racine (c'est ce qui a été fait le 21.12.2026).

## Le joueur « continue de marcher » après un alt-tab

Norme impossible : `keyboard.ts` gère déjà le `blur`. Si le symptôme réapparaît, vérifier que `endFrame()` est bien appelé à chaque frame dans `main.ts` et qu'aucun `addEventListener("keydown")` n'a été ajouté ailleurs sans passe-par-blur.

## Écran noir au lancement

Ouvrir la console développeur (F12). Causes typiques :

- `app.init()` non awaité → Pixi 8 exige l'attente de l'init avant tout `addChild` ;
- élément DOM absent (`#app`, `#fiche-perso`, …) → `mustPresent` lève une erreur explicite ;
- WebGL désactivé dans le navigateur ;
- **élément DOM construit en JS mais jamais rattaché au document** → voir l'étude de cas ci-dessous.

### Étude de cas : modal d'origine invisible (21.12.2026)

**Symptômes** : page quasi noire (fond `#creation` à 92 % d'opacité couvrant tout), HUD/hint estompés derrière, rien cliquable, aucune erreur JS, aucune bannière rouge.

**Cause racine** : `src/ui/origin_chooser.ts` construisait le panneau + les 6 cartes en mémoire (`document.createElement`) mais **oubliait `el.appendChild(panel)`**. Le contenu était orphelin du DOM : invisible et non cliquable, sans aucune erreur (le JS s'exécutait « correctement »).

**Diagnostic** (sans console développeur, dans l'aperçu intégré Bionic) : marqueurs provisoires sur `document.title` à chaque étape de `main()` (« boot » → « init OK » → « modal affichée » → …). Le titre figé à une étape précisait exactement où le code attendait un événement (ici, le clic sur une carte jamais visible).

**Leçons à retenir** :

1. Tout élément créé via `createElement` doit être **rattaché au document** (`appendChild`) pour exister à l'écran — un oubli ne lève aucune erreur.
2. En l'absence de console, le **titre d'onglet est un canal de diagnostic fiable** : tracer son évolution permet de localiser un blocage.
3. Un `await` sur une promesse résolue par un événement utilisateur (clic) gèle la suite du boot : si un écran modal n'apparaît pas, tout le reste du jeu reste en attente sans erreur.

## Le build passe en dev mais casse en prod

Toujours tester `npm run build` + `npm run preview`. Les pièges classiques : import de valeur au lieu de `import type` (verrouillé par `verbatimModuleSyntax`), variable utilisée seulement en dev.

## La carte ne change pas en changeant le seed

Vérifier que le seed est bien passé à `createTileMap` (et non capturé avant), et que le HMR n'a pas gardé un module en cache — un refresh complet (Ctrl+Maj+R) règle 90 % des cas.

## Crash en fin de combat : « Cannot read properties of null (reading 'set') »

**Symptôme** : `Uncaught TypeError: Cannot read properties of null (reading 'set')` à la fin d'un combat (victoire).

**Cause** (corrigé le 21.12.2026, commit P2) : quand une créature mourait, on détruisait sa vue Pixi mais son **entité ECS restait dans le monde**. Le système de rendu continuait chaque frame à appeler `view.position.set(...)` sur une vue détruite (`position` passe à `null` dans Pixi 8).

**Leçon générale** : toute entité retirée du jeu doit être retirée des **deux** mondes qui la porte — le tableau de données (`foes`) **et** le monde ECS (`world.remove`). En ECS, une entité orpheline avec une vue détruite est un bug à latent.

## Push refusé (non-fast-forward)

Le dépôt distant a été réinitialisé le 21.12.2026. Si un push est refusé après un reset local, c'est qu'un historique divergent traîne : `git fetch origin` puis, **si on assume l'écrasement**, `git push --force origin main`.