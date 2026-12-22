# 22 — Voies, XP, progression et butin

Cette étape clôt le triptyque « Voie → XP/butin → UI hors combat » de la roadmap P2.
Elle répond à une question récurrente du lore Vesper : *« quand le choix de Voie
arrivera, un joueur ne connaîtra qu'un seul sort signature »*.

## 1. La Voie

### Modèle de données (`src/game/origines.ts`)

```ts
interface Voie { id: string; nom: string; role: string; }
```

- Chaque Origine possède **3 Voies** (2 pour Nyranéide), repris depuis le vault
  Obsidian Vesper. Les ids sont en `snake_case` (ids de sauvegarde stables).
- Helpers :
  - `voiesDeOrigine(origineId)` — liste des voies d'une origine ;
  - `trouverVoie(origineId, voieId?)` — voie jouable ou `undefined` ;
  - `nomDeVoie(origineId, voieId | null)` — `"—"` si aucune voie, id brut si inconnu
    (jamais de crash, même avec une sauvegardeobsolète).

### Où la Voie est-elle stockée ?

- **`AvatarState.voieId: string | null`** (état en mémoire, une seule source de vérité).
- **Sauvegarde** : champ optionnel `voie?` → rétro-compatible (les sauvegardes
  P2 initiales, sans voie, chargent avec `voieId: null`).
- **Jamais dupliqué** dans la sauvegarde comme liste de sorts : les sorts restent
  **dérivés** de (origine, voie) via `sortsDeJoueur()` — cf. docs/20.

### Choix de la voie

- `src/ui/voie_chooser.ts` : `chooseVoie(origineId): Promise<string | null>` —
  même pattern que l'origin_chooser (overlay DOM créé dynamiquement, résout au clic).
  L'origine inconnue résout `null` sans planter (défensif).
- `main.ts` : au boot, voie de la sauvegarde si valide, sinon choix ; « Nouvelle
  partie » enchaîne **chooseOrigine → chooseVoie**.
- UI combat (`combat_ui.ts`) : les boutons de sorts viennent de
  `sortsDeJoueur(origineId, voieId)` — `null` ⇒ sorts de l'origine entière
  (rétro-compat). Le tooltip affiche désormais `nomDeVoie()` au lieu de l'id brut.

### Règle de design (à valider par l'auteur)

> **Une seule Voie par partie**, choisie au démarrage, qui filtre les sorts.
> Le changement de voie en cours de jeu (quêtes, réentraînement) est une
> évolution future — le modèle de données le permet déjà (`voieId` est juste
> un champ d'avatar).

## 2. XP et montée de niveau

### Formule (`src/game/progression.ts`)

```
xpNeededForLevel(n) = 50 + (n − 1) × 30
```

Cumul pour passer de 1 à n+1 : `xpTotalPourNiveau(n)`. **Premier jet** — à
équilibrer une fois la boucle de grind réellement jouée.

### Application

- `appliquerXp(avatar, origine, xpGagne): GainXp` — **mutation en place** de
  l'avatar (cohérent avec le moteur de combat : l'entité reste la source de
  vérité). Boucle `while` : plusieurs niveaux d'un coup si l'XP le permet.
  Préserve `voieId`.
- `appliquerXpEtButin(...)` — variante utilisée par `main.ts` : XP **et**
  inventaire en un appel.
- **Montée de niveau** : l'avatar est recalculé via `computeAvatar(origine, niveau)`
  → **PV/PM/PA restaurés au maximum**. Récompense assumée du premier jet ; une
  alternative « PV += différence » est possible plus tard.
- ⚠️ `computeAvatar` remet `voieId: null`, `xp: 0`, `inventaire: {}` à chaque
  appel : après un recalcul de level-up, `appliquerXpEtButin` restaure déjà la
  voie ; dans `main.ts`, les champs de sauvegarde sont ré-affectés explicitement
  après le premier `computeAvatar` du boot.

## 3. Butin et inventaire

- `src/game/items.ts` : `ItemDef { id, nom, description }`, table `ITEMS`
  (3 trophées signature : `croc_de_rongeur`, `braise_eternelle`,
  `essence_d_ombre`), `getItem`, `nomDeItem`, `recevoirButin(inventaire, butin)`
  (copie **immuable** de l'inventaire).
- **Inventaire = `Record<string, number>`** (id → quantité) : plat,
  sérialisable, directement stocké dans `AvatarState.inventaire` et la sauvegarde.
- Butin par ennemi (table `ENEMIES`, champ `butin`) : 1 trophée signature.
- **Pas d'équipement, pas de poids, pas de pile maximale** en v1 — choix assumé
  pour rester dans une tranche verticale jouable.

### Ce que fait la victoire (`main.ts`, onEnd)

1. L'ennemi quitte le monde (`world.remove` **avant** `view.destroy()` — cf.
   docs/12, bug du sprite détruit), sa case est libérée ;
2. `appliquerXpEtButin(...)` mute l'avatar en place ;
3. toasts « +N XP », « Butin : … », « Niveau X atteint ! » ;
4. `persister()` — sauvegarde explicite (la position ne change pas après un
   combat, donc le saveSystem déclenché « au changement de case » ne suffit pas).

## 4. Notifications éphémères (toasts)

- `src/systems/toasts.ts` : `notifier(message, dureeMs = 3200)`.
- Conteneur `#toasts` créé paresseusement (top-centre, `pointer-events: none`,
  z-index 20) ; animation d'entrée CSS, fondu de sortie avant retrait du DOM.
- Usage actuel : récompenses de combat. Futurs usages : quête terminée, objet
  légendaire, passage de zone…

## 5. Fiche personnage — panneau « 🧙 Personnage » (22.12.2026)

Le HUD hors combat (`src/systems/hud.ts`, `#hud`) a été **supprimé** : ses
informations vivent désormais dans un panneau modal au dimensionnement fixe,
ouvert par le premier bouton système de la bottom bar — voir
[28_fiche_personnage.md](28_fiche_personnage.md).

- Volet gauche : équipement en **lecture seule** (8 emplacements) + stats ;
- Volet droit : Origine, Voie, Niveau, barre XP, PV, PA·PM, sorts connus
  (`sortsDeJoueur` : origine **et** voie) + sections réservées.
- Le rafraîchissement reste gated par une signature (pas de re-render inutile).
- CSS : classes génériques `.fiche-*` dans `<head>` de `index.html`
  (convention : tout le CSS vit dans `index.html`).

## 6. Sauvegarde (format v1, inchangé)

Clé `tsquest:save:v1`, champs **optionnels** ajoutés par cette étape :
`voie?`, `niveau?`, `xp?`, `inventaire?` → les sauvegardes des étapes
précédentes continuent de charger (voies : redemandées au boot ; niveau/XP/
inventaire : initialisés à leurs valeurs par défaut). Validation au chargement
(`loadGame` + `inventaireValide()`).

## 7. Fichiers concernés

| Fichier | Rôle |
|---|---|
| `src/game/origines.ts` | `Voie`, `trouverVoie`, `nomDeVoie`, `voiesDeOrigine` |
| `src/game/spells.ts` | champ `voie`, `sortsDeJoueur` (null ⇒ sorts d'origine) |
| `src/game/stats.ts` | `AvatarState` += voieId, xp, inventaire |
| `src/game/save.ts` | champs optionnels + validation rétro-compatible |
| `src/game/items.ts` | trophées, `recevoirButin` (immuable) |
| `src/game/progression.ts` | `xpNeededForLevel`, `appliquerXpEtButin` |
| `src/game/enemies.ts` | champs `xp`, `butin` du bestiaire |
| `src/ui/voie_chooser.ts` | modal de choix de voie |
| `src/systems/toasts.ts` | `notifier()` |
| `src/systems/hud.ts` | panneau fiche personnage |
| `src/systems/combat_ui.ts` | sorts filtrés par voie, tooltip avec nom de voie |
| `src/main.ts` | câblage boot / victoire / nouvelle partie, `persister()` |

## 8. À valider par l'auteur (premier jet)

- [ ] Formule XP `50 + (n−1)×30` (courbe trop plate ? trop raide ?) ;
- [ ] Montée de niveau = restauration totale PV/PM/PA (vs += différentiel) ;
- [ ] Butin : 1 trophée par ennemi, pas de taux de chute aléatoire ;
- [ ] Une seule voie par partie, figée au démarrage (vs réentraînement en jeu) ;
- [ ] Barre XP bleue / PV verte dans la Fiche Personnage : palette à confirmer.