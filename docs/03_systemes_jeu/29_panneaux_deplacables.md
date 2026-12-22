# 29 — Panneaux déplaçables à la souris

> Couches concernées : interface DOM (`src/ui/draggable.ts` + CSS dans `index.html`).
> Tous les panneaux modaux (« Personnage », « Inventaire/Sac », « Journal », « Sorts », « Options », et tout panneau futur) peuvent être **déplacés à la souris en les tenant par leur en-tête**. Bornage permissif (une bande de 60 px doit rester visible) ; positions **persistées dans le localStorage**.

## Principe

Un seul module générique : `src/ui/draggable.ts`, qui exporte

```ts
rendreDeplacable(panneau: HTMLElement, cle: string, poignee?: HTMLElement): void
```

- **Poignée de drag** = l'en-tête du panneau (`.fiche-header` ou `.journal-header`), en excluant les boutons (le ✕ de fermeture reste cliquable).
- **Mécanique** : `pointerdown` sur la poignée → suivi `pointermove`/`pointerup` sur `window`. Le déplacement utilise `transform: translate(dx, dy)` (aucun toucher à `left`/`top`, donc aucun reflow et la taille du panneau ne change jamais).
- **Seuil de glisser** : 4 px. En dessous, c'est un simple clic (les onglets du Journal etc. continuent de fonctionner normalement).
- **Bornage permissif (« laxiste »)** : le panneau peut dépasser de l'écran de n'importe quel côté (ex. son coin haut-droit posé contre le bord gauche de l'écran), à condition qu'une bande d'au moins `MARGE_VISIBLE` (60 px) reste visible pour le retrouver. Le bornage est resynchronisé à chaque ouverture du panneau (utile si la fenêtre a changé de taille entre-temps).
- **Mémorisation + persistance** : une `Map` au niveau module conserve la position par clé (`"personnage"`, `"sac"`, `"journal"`, `"sorts"`, `"options"`), et chaque déplacement la persiste dans le `localStorage` (clé `tsquest:positions-panneaux`, JSON `{ cle: {x, y} }`). Les positions survivent donc aux rechargements et aux sessions suivantes. Lecture tolérante : toute donnée invalide est ignorée ; si le `localStorage` est indisponible (navigation privée…), on retombe sur la simple mémorisation de session.

## CSS associé (dans `<head>` de `index.html`)

- `.fiche-header, .journal-header` → `cursor: grab` + `user-select: none` (l'en-tête est visuellement attrapable).
- `body.panneau-en-cours-de-deplacement *` → `cursor: grabbing !important` pendant un glisser (classe ajoutée/retirée par le module).

## Ajouter la déplaçabilité à un nouveau panneau

1. Créer le panneau comme les autres (`const panel = div("…-panel")` avec un en-tête `.fiche-header` ou `.journal-header`).
2. Après `container.appendChild(panel)` appeler :

```ts
import { rendreDeplacable } from "../ui/draggable";
// …
rendreDeplacable(panel, "cle-unique-du-panneau");
```

La clé doit être **stable** (même chaîne pour le même type de panneau) et **différente** d'un type à l'autre : c'est elle qui mémorise la position entre les ouvertures.

## Ouverture simultanée de plusieurs panneaux

Les cinq panneaux peuvent rester ouverts **en même temps** (style Dofus) : le clic à l'extérieur ne ferme plus rien et le jeu reste utilisable (bottom bar, clics sur le décor) quel que soit le panneau ouvert.

Un second module générique fait la superposition : `src/ui/empilement_panneaux.ts`, qui exporte

```ts
passerAuDevant(conteneur: HTMLElement): void  // ajoute/déplace en tête de pile + réattribue les z-index
retirerDeLaPile(conteneur: HTMLElement): void // panneau fermé → retiré de la pile
estAuDevant(conteneur: HTMLElement): boolean  // le conteneur est-il le plus au premier plan ?
```

- **Z-index** : les conteneurs ont une base CSS de 12 ; le module les réattribue en 13, 14, … selon la position dans la pile (toujours sous les toasts, z-index 40).
- **Conteneurs transparents** : les conteneurs (`#journal`, `#fiche`, `#fiche-perso`, `#spellbook`, `#options`) sont en `pointer-events: none` ; seul le panneau interne (`.fiche-panel` / `.journal-panel`, `pointer-events: auto`) capte la souris.
- **Câblage par système** : chaque système appelle `passerAuDevant(container)` sur `pointerdown` dans le panneau et dans `api.open()`, `retirerDeLaPile(container)` dans `api.close()`, et ne traite Échap que si `estAuDevant(container)`.

## Invariants

- La taille des panneaux est **fixe** (châssis modal `--panneau-largeur` / `--panneau-hauteur`) : le drag ne la modifie jamais.
- Le clic à l'extérieur d'un panneau **ne ferme plus rien** : les conteneurs sont transparents et traversent le pointeur (`pointer-events: none`), si bien que le jeu et la bottom bar restent utilisables panneau ouvert (style Dofus). La superposition se gère par une pile de z-index : `src/ui/empilement_panneaux.ts` (voir ci-dessous).
- **Échap** ne ferme que le panneau le plus au premier plan de la pile ; appuyer plusieurs fois le ferme un par un (du dessus vers le bas).
- Clic gauche uniquement ; `pointercancel` gère l'interruption (alt-tab, etc.).

## Vérification

- `npm run build` (exit 0).
- Test automatisé headless (événements `PointerEvent` synthétiques) : glisser → `translate` correct ; clic simple → aucun déplacement ; glisser hors écran → position bornée à la marge de 60 px ; écriture `localStorage` vérifiée.