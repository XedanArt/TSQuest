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

## P1 — Le monde vit un peu ✅ (fait)

- [x] Clic-déplacer : pathfinding A* sur la grille (`game/pathfinding.ts`), marqueur de cible
- [x] NPCs (entités statiques avec vue), détection d'adjacence (Manhattan = 1)
- [x] Dialogues simples (boîte de dialogue DOM, données en tables TS)
- [x] Sauvegarde locale (seed + position, via `localStorage`, auto à chaque case)
- [x] Blocage propre : cases hors carte ignorées, cases occupées inaccessibles (flash rouge)

## P2 — Le RPG

- [x] Classes et stats (PV, PM, PA, dégâts, résistances) — voir docs/18 + docs/19
- [x] Sorts signature (18 sorts = 6 origines × voies, données dans `game/spells.ts`) — voir docs/20 ; lançables en combat (depuis l'étape combat)
- [x] Combat tour par tour 1v1 (initiative 50/50, PA, portée Manhattan, IA gloutonne, bestiaire) — voir docs/21 ; ligne de vue, Voie et multi-combat = évolutions futures
- [x] Voie (choix au démarrage, filtre les sorts) + XP/progression/butin/inventaire minimal — voir docs/22 ; UI hors combat (sac, toasts)
- [x] Barre inférieure hors combat type Dofus/BG3 (orbe PV, 4 slots rapides, grille de sorts 3 rangées, boutons système) — voir docs/23
- [x] Système de quêtes complet : accepter → suivre → rendre au donneur → récompenses, conversation Hades-like + Journal (onglets Quêtes/Informations) — voir docs/24
- [x] Équipement v1 (8 slots, bonus sur 4 stats primaires, poids tracé sans effet, interface « sac » 🎒 2 volets + tooltips custom) — voir docs/25 ; ADR-010, ADR-011
- [x] Panneaux modaux déplaçables à la souris (grab de l'en-tête, bornage permissif, position persistée) + ouverture simultanée de plusieurs panneaux (pile de z-index, Échap ferme le devant) — voir docs/29
- [ ] Inventaire enrichi (usure, encombrement, poids actif) — la v1 minimaliste (Record<id, quantité>) est en place
- [x] Multi-maps v1 : zones (Plaine ↔ Caverne) via portails, sauvegarde `mapId`, mini map par zone — voir docs/27 ; coordonnées globales ↔ locales = évolution future
- [ ] Audio : pas, clics UI, boucle musicale par map (Howler.js ou Web Audio direct)
- [ ] 🧭 Vision notée : descente d'un donjon, salle par étage, arborescence de branches, villages/auberges — voir docs/03_systemes_jeu/30_vision_donjon.md

## P3 — Polish et contenu

- [ ] Spritesheets animées (marche, idle, attaque) et découpage de tuiles
- [ ] Effets visuels : ombres, particules, sorts élémentaires
- [ ] Chemin animé des projectiles, flottants de dégâts
- [ ] Camera qui suit le joueur avec marge (scroll de map)
- [ ] Sons d'ambiance par biome