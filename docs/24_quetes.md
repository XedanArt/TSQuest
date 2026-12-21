# 24 — Système de quêtes, dialogue Hades-like & Journal

## Ce que c'est

Le cycle complet « PARLER À UN PNJ → ACCEPTER UNE QUÊTE → COMPLÉTER L'OBJECTIF → RENDRE LA QUÊTE → RÉCOMPENSE », avec :

- une **vue de dialogue plein écran type Hades** (joueur au premier plan en bas, interlocuteur en face en haut, boîte de texte au centre) ;
- des **boutons d'action** (Accepter / Refuser / Remettre) sous la boîte de texte quand une quête est en jeu ;
- un **Journal** (bouton 📜 de la barre inférieure) avec deux onglets : **Quêtes** et **Informations** (placeholder).

## Architecture : trois couches, même discipline que le combat (ADR-008)

| Couche | Fichier | Rôle |
|---|---|---|
| Données pures | `src/game/quests.ts` | Types + table `QUESTS` + `createQuestLog()` (logique pure, zéro DOM) |
| Modèle de vue | `src/game/conversations.ts` | `construireConversation()` : construit CE QUE la vue affiche (données pures) |
| Rendu DOM | `src/systems/dialogue.ts` + `src/systems/journal.ts` | Overlay dialogue plein écran + panneau Journal (ADR-005) |
| Câblage | `src/main.ts` | Branchement : progression, récompenses, sauvegarde, « Nouvelle partie » |

Le QuestLog est une **fabrique close** (même pattern que `combat.ts`) : l'état vit dans la fermeture, les mutations passent par des méthodes explicites (`accepter`, `progresTuer`, `progresParler`, `valider`). Les systèmes de jeu (combat, interaction) déclenchent la progression ; le Journal et le dialogue ne font que **lire**.

## Cycle de vie d'une quête

```
proposée par un PNJ → acceptée (« active ») → objectif atteint (« a_rendre ») → rendue au donneur (« terminee », récompenses versées)
```

### Types

```ts
type QuestObjectif =
  | { type: "tuer"; nombre: number; cible?: string }  // `cible` = id de créature visée (absent : n'importe laquelle)
  | { type: "parler"; npcId: string };               // parler à un PNJ précis

interface QuestRecompense { xp: number; butin?: Record<string, number>; }

interface QuestDef {
  id: string;              // clé de sauvegarde
  donneur: string;         // id du PNJ donneur (game/npcs.ts)
  titre: string;
  description: string;     // affichée dans la vue de dialogue
  objectifTexte: string;   // résumé lisible (Journal, toasts)
  objectif: QuestObjectif;
  recompense: QuestRecompense;
}

type QuestEtat = "active" | "a_rendre" | "terminee";
interface QuestEntry { etat: QuestEtat; progression: number; }
```

### API du QuestLog (`createQuestLog()`)

| Méthode | Rôle |
|---|---|
| `proposition(npcId)` | Quête proposée par ce PNJ et non acceptée (null sinon) |
| `aRendrePour(npcId)` | Quête « a_rendre » en attente de remise à ce PNJ (null sinon) |
| `accepter(questId)` | No-op si déjà acceptée/inconnue ; retourne si changement |
| `valider(questId)` | Valide une quête « a_rendre » ; retourne la `QuestDef` pour les récompenses (null sinon) |
| `progresTuer(foeDefId)` | Progresse les quêtes « tuer » ; retourne celles **devenues** « a_rendre » |
| `progresParler(npcId)` | Progresse les quêtes « parler à ce PNJ » ; idem |
| `entrees()` | Toutes les entrées (déf + état), triées a_rendre > active > terminee |
| `aAlerte()` | Au moins une quête « a_rendre » ? |
| `serialize()` / `hydrater(data)` | Sauvegarde (validation défensive : données invalides ignorées) |
| `reinitialiser()` | Remet à zéro (« Nouvelle partie ») |

## Quêtes du jeu (table `QUESTS`)

| id | Donneur | Objectif | Récompense |
|---|---|---|---|
| `mot_pour_le_garde` | Aline 🌿 | Parler à Bruno le garde | 25 XP |
| `securite_de_la_clariviere` | Bruno 🛡️ | Batre 2 créatures | 50 XP + `croc_de_rongeur` ×1 |

## Détection des objectifs

- **Objectif « parler »** : `interaction.ts` appelle `questLog.progresParler(npc.id)` dès qu'un PNJ adjacent est contacté (avant d'ouvrir le dialogue) → toasts « Objectif atteint : … ».
- **Objectif « tuer »** : le hook victoire de `main.ts` appelle `questLog.progresTuer(foe.foe.def.id)` après XP/butin.
- Les deux retournent les quêtes **devenues** « a_rendre » → toast + sauvegarde immédiate.

## Conversations (`src/game/conversations.ts`)

`construireConversation(npc, questLog, joueur)` est une **fonction pure** qui compose le modèle de vue selon l'état du journal, dans cet ordre de priorité :

1. PNJ a une quête « a_rendre » pour le joueur → lignes de remise + bouton `valider:<questId>` (« Remettre « Titre » »).
2. PNJ propose une quête non encore acceptée → ligne de proposition + boutons `accepter:` / `refuser:`.
3. Sinon → simples lignes de dialogue, aucune action.

Les identifiants d'action sont structurés (`accepter:<questId>`, `refuser:<id>`, `valider:<id>`) : `main.ts` a un **handler unique** qui analyse le trait de séparation `:`.

## Vue de dialogue Hades-like (`src/systems/dialogue.ts`)

Overlay **plein écran** (`#dialogue`, `inset: 0`) :

```
┌──────────────────────────────┐
│        .dl-cote-npc          │  portrait emoji + nom (bordure colorée)
│                             │
│   .dl-boîte (texte centré)   │  texte + footer
│      .dl-actions             │  boutons (visible sur la dernière ligne)
│        .dl-cote-joueur       │  portrait joueur
└──────────────────────────────┘
```

- **Avancement** : clic n'importe où sur le canvas (le conteneur est `pointer-events: none`, seul le canvas reçoit le clic via `interaction.ts`), Espace, Entrée ou E. Échap ferme.
- Les boutons `.dl-action` sont en `pointer-events: auto` : un clic dessus ferme la vue et déclenche `onAction(id)` (le handler de `main.ts`).
- API : `DialogueApi { isOpen(), start(conv, onAction?), advance(), close() }`.

## Journal (`src/systems/journal.ts`)

- Bouton **📜** de la barre inférieure (index 1 de `BOUTONS_SYSTEME`) → `journal.api.toggle()`.
- Panneau modal avec deux **onglets** : **Quêtes** (cartes avec titre, badge d'état coloré, donneur, objectif, progression `x/n` pour les quêtes « tuer ») et **Informations** (placeholder, traitée plus tard).
- Fermeture : Échap, clic sur le voile, bouton ✕. Re-render par signature quand ouvert ; empty state : « Aucune quête acceptée pour le moment… ».

## Récompenses & sauvegarde

- À la validation (`valider:`), `main.ts` applique via `appliquerXpEtButin(avatar, origine, def.recompense.xp, def.recompense.butin ?? {})` puis toasts (XP, butin, montée de niveau éventuelle) + persistance.
- `SaveData.quetes?: Record<string, { etat, progression }>` : champ **optionnel** validé au chargement → rétro-compatible avec les sauvegardes précédentes.
- « Nouvelle partie » : `questLog.reinitialiser()`.

## Ajout d'une nouvelle quête — procédure

1. Ajouter l'entrée dans la table `QUESTS` de `src/game/quests.ts` (id stable, donneur existant dans `npcs.ts`).
2. Si l'objectif est « tuer une créature précise » : vérifier que l'id de la créature existe dans `src/game/enemies.ts`.
3. C'est tout : la proposition, l'acceptation, le suivi et la remise se propagent automatiquement (conversations → dialogue → journal → sauvegarde).
4. Pour un nouvel objectif (type « récolte », « aller à »…) : étendre le type `QuestObjectif` + ajouter la détection dans le système concerné (pattern `progresTuer`/`progresParler`).

## Limites assumées (v1)

- Une quête par PNJ donneur à la fois (pas de chaînes de quêtes, pas de prérequis).
- Pas de « refuser définitivement » : refuser une proposition la remet simplement en proposition.
- L'onglet « Informations » du Journal est un placeholder.
- Les quêtes multi-étapes et les quêtes de groupe arrivent avec le multi-maps (roadmap P2).