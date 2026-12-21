# 10 — Build & release

## Build de production

```bash
npm run build
```

Le script exécute `tsc --noEmit` (vérif des types) **puis** `vite build`. Résultat dans `dist/` (gitignoré). `base: "./"` dans `vite.config.ts` → le dossier `dist/` est portable : il fonctionne servi par n'importe quel serveur statique, voire ouvert depuis le disque.

## Prévisualisation du build

```bash
npm run preview   # http://localhost:4173
```

Toujours tester le **build** au moins une fois par session de dev : le dev server (HMR) tolère des choses que le build prod casse (imports de types, code mort…).

## Dépôt GitHub

- Remote : `https://github.com/XedanArt/TSQuest.git`, branche `main`.
- Convention de commits : message en français, impératif, une idée par commit ; les sessions majeures ont un changelog dans `docs/changelogs/`.
- Le dépôt a été **réinitialisé le 21.12.2026** (force push) lors du pivot Dofus-like : l'historique distant ne contient que la nouvelle ère.

## Releases (futur)

Pas de tagging pour l'instant. Quand le jeu aura un gameplay complet (P2), on taguera `v0.1.0`, `v0.2.0`… avec GitHub Releases + build statique hébergé (GitHub Pages compatible grâce à `base: "./"`).