# 15 — Déterminisme & sauvegarde

## Le déterminisme, dès maintenant

Tout ce qui est aléatoire passe par `mulberry32` seedé (`src/game/rng.ts`) ; `Math.random()` est banni de la logique de jeu.

Propriété acquise : **même seed ⇒ même carte ⇒ même partie** (tant que les systèmes restent déterministes — ce qui est le cas tant que tout dépend de `dt` borné et de l'input, jamais du temps réel absolu).

## Ce que la sauvegarde stocke

Grâce au déterminisme, une sauvegarde minimaliste suffit :

```ts
// localStorage, une clé par slot (tsquest:save:v1)
{ seed: number, x: number, z: number,
  origine?: string, voie?: string, niveau?: number, xp?: number,
  inventaire?: Record<string, number>,
  quetes?: Record<string, { etat: string; progression: number }> }
```

Tous les champs de progression sont **optionnels** et validés au chargement (`save.ts`) : une sauvegarde d'une étape antérieure reste valide — le jeu redemande le choix d'Origine/Voie le cas échéant. Les quêtes (docs/24) sont restaurées de façon défensive : toute entrée invalide est ignorée.

La carte n'a pas besoin d'être sérialisée : elle se régénère à l'identique depuis le seed. Les futurs états de jeu (quêtes, inventaire) seront ajoutés à cette structure.

## Règles à respecter pour rester déterministe

1. Jamais `Math.random()` ni `Date.now()` dans un système — utiliser le RNG seedé ou `dt` cumulé.
2. Ordre d'itération stable : miniplex préserve l'ordre d'insertion ; ne pas trier aléatoirement.
3. Toute nouvelle entité procédurale doit recevoir son seed depuis `config.ts`/`rng.ts`, jamais depuis l'extérieur.

## Multi (hors scope actuel, mais architecturalement prêt)

Le modèle "seed + état minimal" est exactement ce qu'utilisent les jeux tour par tour pour l'authorité serveur : le serveur régénère la même carte, rejoue les mêmes inputs. Si un jour TSQuest veut du multijoueur, cette doc sera le point de départ (nouvelle ADR).