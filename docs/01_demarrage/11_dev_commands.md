# 11 — Commandes de développement

| Commande | Effet |
|---|---|
| `npm install` | Installe les dépendances (à faire après un clone) |
| `npm run dev` | Serveur de dev Vite avec HMR (http://localhost:5173) |
| `npm run typecheck` | `tsc --noEmit` — vérifie les types sans émettre |
| `npm run build` | Typecheck + build de production dans `dist/` |
| `npm run preview` | Sert le build de production (http://localhost:4173) |

## Reflexe avant commit

1. `npm run typecheck` vert
2. `npm run dev` → tester le changement en jeu
3. `npm run build` vert au moins une fois par session
4. Mettre à jour la doc touchée + entre dans `docs/changelogs/`

## VS Code

Recommandé : extension **TypeScript** intégrée (rien à installer). Le `tsconfig.json` strict fait office de linter ; les erreurs apparaissent en temps réel dans l'éditeur.