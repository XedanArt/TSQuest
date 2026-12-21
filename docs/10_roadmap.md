# Roadmap

## P0 — Socle jouable ✅ (fait)

- [x] Scaffold Vite + TypeScript strict
- [x] Grille de tuiles 18×18 avec génération déterministe (seed)
- [x] Déplacement case par case type Dofus (pas fluide mais logique discret)
- [x] Mapping clavier ZQSD / WASD / flèches → 4 axes isométriques
- [x] Rendu isométrique 2:1 (damier d'herbe, rochers bloquants)
- [x] Interpolation visuelle du mouvement (smoothstep)
- [x] Tri en profondeur (zIndex) pour que les sprites se masquent correctement
- [x] HUD DOM (position du joueur)
- [x] Build de production vérifié

## P1 — Le monde vit un peu

- [ ] Clic-déplacer : pathfinding A* sur la grille, chemin affiché
- [ ] NPCs (entités statiques avec vue), détection d'adjacence
- [ ] Dialogues simples (boîte de dialogue DOM, données en tables TS)
- [ ] Sauvegarde locale (position + état, via `localStorage`)
- [ ] Blocage propre : but de case, collision avec NPCs

## P2 — Le RPG

- [ ] Combat tour par tour type Dofus (initiateur, PM/PA, portsée, ligne de vue)
- [ ] Classes et stats (PV, PM, PA, dégâts, résistances)
- [ ] Inventaire et objets (données ECS + UI DOM)
- [ ] Multi-maps : transitions, coordonnées globales ↔ locales
- [ ] Audio : pas, clics UI, boucle musicale par map (Howler.js ou Web Audio direct)

## P3 — Polish et contenu

- [ ] Spritesheets animées (marche, idle, attaque) et découpage de tuiles
- [ ] Effets visuels : ombres, particules, sortelement
- [ ] Chemin animé des projectiles, flottants de dégâts
- [ ] Camera qui suit le joueur avec marge (scroll de map)
- [ ] Sons d'ambiance par biome