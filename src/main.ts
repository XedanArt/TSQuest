/**
 * Point d'entrée : assemble le monde et lance la boucle de jeu.
 *
 * Boucle : Vite sert les fichiers, PixiJS fournit le ticker (requestAnimationFrame) ;
 * à chaque frame on exécute les systèmes dans l'ordre, puis on vide l'état
 * « touche pressée » du clavier.
 *
 * Ordre des systèmes (chaque étape ajoute la sienne) :
 *   movement → marker → render → hud → bottom-bar → minimap → dialogue → journal → fiche → spellbook → options → save
 */
import { Application, Container } from "pixi.js";
import { BG_COLOR, GRID_HEIGHT, GRID_WIDTH, WORLD_SEED } from "./game/config";
import { getOrigine, requireOrigine, trouverVoie, type OrigineId } from "./game/origines";
import { createTileMap, isWalkable } from "./game/map";
import { createNpcs, placeNpcs } from "./game/npcs";
import { createOccupancy } from "./game/occupancy";
import { mulberry32 } from "./game/rng";
import { createFoeSpawns, type FoeEntity } from "./game/enemies";
import { createQuestLog, trouverQuete } from "./game/quests";
import type { Entity } from "./game/types";
import { clearSave, loadGame, saveGame } from "./game/save";
import { computeAvatar } from "./game/stats";
import { appliquerXpEtButin } from "./game/progression";
import { nomDeItem } from "./game/items";
import { createPlayer, createWorld, type GameWorld, type System } from "./game/world";
import { setupKeyboard, endFrame } from "./input/keyboard";
import { setupMouse } from "./input/mouse";
import { setupCombatUi, type CombatUi } from "./systems/combat_ui";
import { setupBottomBar } from "./systems/bottom_bar";
import { setupMinimap } from "./systems/minimap";
import { setupJournal } from "./systems/journal";
import { setupCharacterSheet } from "./systems/character_sheet";
import { setupSpellbook } from "./systems/spellbook";
import { setupOptions } from "./systems/options";
import { setupDialogue } from "./systems/dialogue";
import { setupHud } from "./systems/hud";
import { setupMarker } from "./systems/marker";
import { setupMovement } from "./systems/movement";
import { setupRender } from "./systems/render";
import { setupClickHandler } from "./systems/interaction";
import { notifier } from "./systems/toasts";
import { createArena } from "./render/arena";
import { chooseOrigine } from "./ui/origin_chooser";
import { chooseVoie } from "./ui/voie_chooser";
import {
  buildGround,
  createNpcView,
  createPlayerView,
  gridToScreen,
  screenToGrid,
} from "./render/iso";

function mustPresent<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Élément #${id} introuvable dans index.html`);
  return el as T;
}

async function main(): Promise<void> {
  // 1. Application PixiJS (rendu).
  const app = new Application();
  await app.init({
    background: BG_COLOR,
    resizeTo: window,
    antialias: true,
  });
  mustPresent<HTMLDivElement>("app").appendChild(app.canvas);

  // 2. Monde logique (ECS) : carte, occupation, PNJ, joueur.
  // La seed vient de la sauvegarde si elle existe : la carte régénérée est
  // alors STRICTEMENT identique à celle de la partie sauvegardée.
  const save = loadGame();
  let seed = save?.seed ?? WORLD_SEED;

  // Livre de quêtes (P2 étape 7) : restauré depuis la sauvegarde si présent.
  const questLog = createQuestLog();
  questLog.hydrater(save?.quetes);

  // Origine du joueur (P2) : celle de la sauvegarde si valide, sinon on
  // affiche le choix d'origine (modal DOM) et on attend la décision.
  // Une sauvegarde P1 (sans champ origine) déclanche aussi le choix.
  const savedOrigine = getOrigine(save?.origine);
  let origineId: OrigineId;
  let voieId: string | null = null;
  if (savedOrigine !== undefined) {
    origineId = savedOrigine.id;
    // Voie de la sauvegarde si elle reste valide, sinon on la redemande.
    voieId = trouverVoie(origineId, save?.voie)?.id ?? null;
    if (voieId === null) voieId = await chooseVoie(origineId);
  } else {
    origineId = await chooseOrigine();
    voieId = await chooseVoie(origineId);
  }

  const map = createTileMap(seed);
  const world: GameWorld = createWorld();
  const occupancy = createOccupancy(map);
  const npcs = createNpcs(Math.floor(GRID_WIDTH / 2), Math.floor(GRID_HEIGHT / 2));
  placeNpcs(map, occupancy, npcs);

  const player = createPlayer();
  // Niveau de la sauvegarde (1 si absent). computeAvatar remet voieId/xp/
  // inventaire à zéro : on restaure immédiatement ces trois champs.
  player.avatar = computeAvatar(requireOrigine(origineId), save?.niveau ?? 1);
  player.avatar.voieId = voieId;
  player.avatar.xp = save?.xp ?? 0;
  player.avatar.inventaire = save?.inventaire ?? {};
  player.avatar.equipement = save?.equipement ?? {};
  world.add(player);

  // Reprise de la sauvegarde : position valide (dans la carte, praticable,
  // non occupée) sinon repli sur le centre.
  if (
    save !== null &&
    save.x >= 0 &&
    save.z >= 0 &&
    save.x < GRID_WIDTH &&
    save.z < GRID_HEIGHT &&
    isWalkable(map, save.x, save.z) &&
    !occupancy.isOccupied(save.x, save.z)
  ) {
    player.grid = { x: save.x, z: save.z };
  }

  // Prédicat unique « cette case est-elle libre ? » — partagé par le
  // mouvement, le clic et le pathfinding. Une seule définition de la règle.
  const isFree = (x: number, z: number): boolean =>
    x >= 0 && z >= 0 && x < map.width && z < map.height && isWalkable(map, x, z) && !occupancy.isOccupied(x, z);

  // 3. Scène : sol statique + vues (joueur, PNJ), triées en profondeur.
  const scene = new Container();
  scene.sortableChildren = true;
  scene.addChild(buildGround(map));

  const playerView = createPlayerView();
  scene.addChild(playerView);
  player.view = { object: playerView }; // pont logique → rendu

  // Les PNJ sont des entités comme une autre (grid + view) : le système de
  // rendu les place et les trie sans connaître leur nature.
  for (const npc of npcs) {
    const view = createNpcView(npc.color);
    scene.addChild(view);
    world.add({ grid: { x: npc.x, z: npc.z }, view: { object: view } });
  }

  // Ennemis (P2) : spawns déterministes autour du centre (rng seedé dédié).
  // Même convention que les PNJ : une vue tuile par créature, occupée en
  // grille tant qu'elle est vivante (occupancy.free libère la case à sa mort).
  const foes: FoeEntity[] = createFoeSpawns(
    map,
    occupancy,
    isFree,
    Math.floor(GRID_WIDTH / 2),
    Math.floor(GRID_HEIGHT / 2),
    mulberry32((seed ^ 0x51ed) >>> 0),
  );
  // Pont FoeEntity (données) → entité ECS : nécessaire pour retirer l'entité
  // du monde quand la créature meurt (sinon le système de rendu continuerait
  // à positionner une vue Pixi détruite → crash).
  const foeEntities = new Map<FoeEntity, Entity>();
  for (const foe of foes) {
    const view = createNpcView(foe.foe.def.couleur);
    scene.addChild(view);
    foe.view = { object: view }; // pont logique → rendu (même convention que les PNJ)
    const entity: Entity = { grid: foe.grid, view: { object: view }, foe: { def: foe.foe.def, pv: foe.foe.def.pvMax } };
    world.add(entity);
    foeEntities.set(foe, entity);
  }

  app.stage.addChild(scene);

  // Arène de combat (P2) : scène Pixi parallèle à la scène monde. Pendant un
  // combat, la scène monde est masquée et l'arène prend le relais.
  const arena = createArena(app);

  // 4. Centrage de la carte : le centre de la grille est au centre de l'écran.
  const centerScene = (): void => {
    const c = gridToScreen((GRID_WIDTH - 1) / 2, (GRID_HEIGHT - 1) / 2);
    scene.position.set(app.renderer.width / 2 - c.x, app.renderer.height / 2 - c.y);
  };
  centerScene();
  window.addEventListener("resize", centerScene);

  // 5. Clic → case de grille (conversion écran → grille, via la caméra).
  const toGrid = (clientX: number, clientY: number): { x: number; z: number } => {
    const rect = app.canvas.getBoundingClientRect();
    return screenToGrid(clientX - rect.left - scene.position.x, clientY - rect.top - scene.position.y);
  };

  // 6. Systèmes d'interface : dialogue (DOM), marqueurs (Pixi), combat (DOM).
  const dialogue = setupDialogue(mustPresent<HTMLElement>("dialogue"));
  const marker = setupMarker(player);

  // Persistance complète (position + personnage). Appelé par le système de
  // sauvegarde ET explicitement après une victoire : la position ne change
  // pas, mais l'XP et l'inventaire oui.
  const persister = (): void => {
    const a = player.avatar;
    saveGame({
      seed,
      x: player.grid.x,
      z: player.grid.z,
      origine: a?.origineId,
      voie: a?.voieId ?? undefined,
      niveau: a?.niveau,
      xp: a?.xp,
      inventaire: a?.inventaire,
      equipement: a?.equipement,
      quetes: questLog.serialize(),
    });
  };

  // Fin de combat : victoire → l'ennemi quitte le monde et libère sa case ;
  // défaite → retour au centre (les PV ennemis sont conservés, limite v1).
  const baseCombatUi = setupCombatUi({
    panel: mustPresent<HTMLElement>("combat"),
    player,
    isFree,
    onDamage: (cote, degats) => arena.frappe(cote, degats),
    onEnd: (result, foe) => {
      arena.leave();      // détruit le contenu de l'arène et la masque
      scene.visible = true; // restaure la scène monde
      if (result === "victoire") {
        const idx = foes.indexOf(foe);
        if (idx !== -1) foes.splice(idx, 1);
        const entity = foeEntities.get(foe);
        if (entity !== undefined) {
          world.remove(entity); // retire l'entité ECS AVANT de détruire sa vue
          foeEntities.delete(foe);
        }
        const view = foe.view?.object as { destroy(): void } | undefined;
        view?.destroy();
        foe.view = undefined;
        occupancy.free(foe.grid.x, foe.grid.z);
        // Récompenses : XP + butin (mutation en place de l'avatar),
        // notifications éphémères puis sauvegarde explicite.
        const a = player.avatar;
        if (a !== undefined) {
          const gain = appliquerXpEtButin(
            a,
            requireOrigine(a.origineId),
            foe.foe.def.xp,
            foe.foe.def.butin,
          );
          notifier(`+${foe.foe.def.xp} XP`);
          for (const [id, qte] of Object.entries(foe.foe.def.butin)) {
            notifier(`Butin : ${nomDeItem(id)} ×${qte}`);
          }
          if (gain.niveauxGagnes > 0) notifier(`Niveau ${gain.nouveauNiveau} atteint !`);
        }
        // Objectifs « tuer X créatures » des quêtes actives (P2 étape 7).
        for (const q of questLog.progresTuer(foe.foe.def.id)) {
          notifier(`Objectif atteint : ${q.titre}`);
        }
        persister();
      } else {
        player.grid = { x: Math.floor(GRID_WIDTH / 2), z: Math.floor(GRID_HEIGHT / 2) };
        player.moveTarget = undefined;
        player.moveProgress = undefined;
        player.path = undefined;
      }
    },
  });

  // Enveloppe du CombatUi : au début d'un combat, bascule vers l'arène.
  const combatUi: CombatUi = {
    isActive: () => baseCombatUi.isActive(),
    start: (foe) => {
      arena.enter({ nom: foe.foe.def.nom, couleur: foe.foe.def.couleur });
      scene.visible = false;
      baseCombatUi.start(foe);
    },
  };

  // Journal (P2 étape 7) : panneau modal ouvert depuis le bouton 📜.
  const journal = setupJournal(mustPresent<HTMLElement>("journal"), questLog);

  // Fiche personnage (P2 étape 8) : modal ouvert depuis le bouton 🎒.
  const fiche = setupCharacterSheet(
    mustPresent<HTMLElement>("fiche"),
    () => player.avatar,
    persister,
  );

  // Panneaux Sorts et Options : même châssis commun que Journal/Fiche
  // (taille fixe quel que soit le contenu). Boutons 📖 (index 2) et ⚙️ (3).
  const spellbook = setupSpellbook(player, mustPresent<HTMLElement>("spellbook"));
  const options = setupOptions(mustPresent<HTMLElement>("options"));

  // Handler des boutons de conversation (vue Hades-like) : les ids sont
  // structurés « action:questId » (accepter / refuser / valider).
  const onConversationAction = (actionId: string): void => {
    const sep = actionId.indexOf(":");
    if (sep === -1) return;
    const action = actionId.slice(0, sep);
    const questId = actionId.slice(sep + 1);

    if (action === "accepter") {
      if (questLog.accepter(questId)) {
        notifier(`Quête acceptée : ${trouverQuete(questId)?.titre ?? questId}`);
        persister();
      }
      return;
    }

    if (action === "valider") {
      const def = questLog.valider(questId);
      if (def === null) return;
      const a = player.avatar;
      if (a !== undefined) {
        const gain = appliquerXpEtButin(
          a,
          requireOrigine(a.origineId),
          def.recompense.xp,
          def.recompense.butin ?? {},
        );
        notifier(`Quête terminée : ${def.titre}`);
        notifier(`+${def.recompense.xp} XP`);
        for (const [id, qte] of Object.entries(def.recompense.butin ?? {})) {
          notifier(`Récompense : ${nomDeItem(id)} ×${qte}`);
        }
        if (gain.niveauxGagnes > 0) notifier(`Niveau ${gain.nouveauNiveau} atteint !`);
      }
      persister();
      return;
    }

    // "refuser" : rien à faire, la conversation est déjà fermée.
  };

  const onGridClick = setupClickHandler({
    map,
    occupancy,
    player,
    npcs,
    foes,
    isFree,
    dialogue: dialogue.api,
    marker: marker.api,
    combat: combatUi,
    questLog,
    onConversationAction,
  });
  setupMouse(app.canvas, toGrid, onGridClick);

  // 7. Sauvegarde automatique : à chaque changement de case logique.
  let lastSavedKey = "";
  const saveSystem: System = () => {
    const key = `${player.grid.x},${player.grid.z}`;
    if (key !== lastSavedKey) {
      lastSavedKey = key;
      persister();
    }
  };

  // 8. Bouton « Nouvelle partie » : efface la sauvegarde et remet le joueur
  //    au centre. La seed de départ redevient celle par défaut.
  mustPresent<HTMLButtonElement>("new-game").addEventListener("click", () => {
    clearSave();
    seed = WORLD_SEED;
    questLog.reinitialiser();
    player.grid = { x: Math.floor(GRID_WIDTH / 2), z: Math.floor(GRID_HEIGHT / 2) };
    player.moveTarget = undefined;
    player.moveProgress = undefined;
    player.path = undefined;
    dialogue.api.close();
    fiche.api.close();
    journal.api.close();
    spellbook.api.close();
    options.api.close();
    lastSavedKey = "";
    // Nouveau choix d'Origine PUIS de Voie : l'avatar est recalculé
    // (niveau 1, XP et inventaire remis à zéro) puis sauvegardé.
    void chooseOrigine().then(async (id) => {
      const nouvelleVoie = await chooseVoie(id);
      player.avatar = computeAvatar(requireOrigine(id), 1);
      player.avatar.voieId = nouvelleVoie;
      persister();
    });
  });

  // 9. Boucle de jeu : systèmes exécutés dans l'ordre.
  setupKeyboard();
  const systems: System[] = [
    setupMovement(player, isFree, () => combatUi.isActive()), // logique de déplacement (données pures)
    marker.system,                  // surbrillance cible + flash rouge
    setupRender(),                  // synchronise les vues Pixi avec les données
    setupHud(player, mustPresent<HTMLElement>("hud")),
    setupBottomBar(player, mustPresent<HTMLElement>("bottom-bar"), (index) => {
      if (index === 0) fiche.api.toggle(); // bouton 🎒 → Inventaire (équipement + objets)
      if (index === 1) journal.api.toggle(); // bouton 📜 → Journal
      if (index === 2) spellbook.api.toggle(); // bouton 📖 → Sorts
      if (index === 3) options.api.toggle(); // bouton ⚙️ → Options
    }),
    setupMinimap(player, map, mustPresent<HTMLElement>("bottom-bar")), // mini map (canvas 1 px/tuile)
    dialogue.system,                // clavier de dialogue (Espace/Entrée/E/Échap)
    journal.system,                 // panneau Journal (Échap ferme, re-render par signature)
    fiche.system,                   // panneau Inventaire (Échap ferme, re-render par signature)
    spellbook.system,               // panneau Sorts (Échap ferme, re-render par signature)
    options.system,                 // panneau Options (Échap ferme)
    saveSystem,                    // persistance localStorage
  ];

  app.ticker.add((ticker) => {
    const dt = Math.min(ticker.deltaMS / 1000, 0.1); // dt borné (onglet inactif, etc.)
    for (const system of systems) system(world, dt);
    endFrame();
  });
  document.title = "TSQuest — jeu lancé";
}

void main();