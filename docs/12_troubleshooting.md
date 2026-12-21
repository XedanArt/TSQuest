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
- élément DOM absent (`#app`, `#hud`) → `mustPresent` lève une erreur explicite ;
- WebGL désactivé dans le navigateur.

## Le build passe en dev mais casse en prod

Toujours tester `npm run build` + `npm run preview`. Les pièges classiques : import de valeur au lieu de `import type` (verrouillé par `verbatimModuleSyntax`), variable utilisée seulement en dev.

## La carte ne change pas en changeant le seed

Vérifier que le seed est bien passé à `createTileMap` (et non capturé avant), et que le HMR n'a pas gardé un module en cache — un refresh complet (Ctrl+Maj+R) règle 90 % des cas.

## Push refusé (non-fast-forward)

Le dépôt distant a été réinitialisé le 21.12.2026. Si un push est refusé après un reset local, c'est qu'un historique divergent traîne : `git fetch origin` puis, **si on assume l'écrasement**, `git push --force origin main`.