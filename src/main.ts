/**
 * Point d'entrée : assemble le monde et lance la boucle de jeu.
 *
 * Boucle : Vite sert les fichiers, PixiJS fournit le ticker (requestAnimationFrame) ;
 * à chaque frame on exécute les systèmes dans l'ordre, puis on vide l'état
 * « touche pressée » du clavier.
 *
 * Ordre des systèmes (chaque étape ajoute la sienne) :
 *   movement → portails → marker → render → bottom-bar → minimap → dialogue → journal → fiche → fiche-perso → spellbook → options → save
 */
import { Application, Container } from "pixi.js";
import { BG_COLOR, GRID_HEIGHT, GRID_WIDTH, WORLD_SEED } from "./game/config";
import { getOrigine, requireOrigine, trouverVoie, type OrigineId } from "./game/origines";
import { isWalkable } from "./game/map";
import { ZONES, construireMapZone, zoneInitiale, zoneParId, type ZoneCourante } from "./game/maps";
import { createNpcs, placeNpcs } from "./game/npcs";
import { createOccupancy } from "./game/occupancy";
import { mulberry32 } from "./game/rng";
import { createFoeSpawns, type FoeEntity } from "./game/enemies";
import { genererDecors, masqueDecorsBloquants } from "./game/decor";
import { ajouterDecors } from "./render/decor";
import { createQuestLog, trouverQuete } from "./game/quests";
import type { Entity } from "./game/types";
import { clearSave, loadGame, saveGame } from "./game/save";
import { computeAvatar } from "./game/stats";
import { appliquerXpEtButin } from "./game/progression";
import { getItem, nomDeItem, perdreItem, recevoirButin } from "./game/items";
import { createPlayer, createWorld, type GameWorld, type System } from "./game/world";
import { setupKeyboard, endFrame } from "./input/keyboard";
import { setupMouse } from "./input/mouse";
import { setupCombatUi, type CombatUi } from "./systems/combat_ui";
import { setupBottomBar, type SlotsRapidesApi } from "./systems/bottom_bar";
import { setupMinimap } from "./systems/minimap";
import { setupJournal } from "./systems/journal";
import { setupCharacterSheet } from "./systems/character_sheet";
import { setupSpellbook } from "./systems/spellbook";
import { setupOptions } from "./systems/options";
import { setupDialogue } from "./systems/dialogue";
import { setupFichePersonnage } from "./systems/fiche_personnage";
import { setupMarker } from "./systems/marker";
import { setupMovement } from "./systems/movement";
import { setupRender } from "./systems/render";
import { setupClickHandler } from "./systems/interaction";
import { notifier } from "./systems/toasts";
import { chooseOrigine } from "./ui/origin_chooser";
import { chooseVoie } from "./ui/voie_chooser";
import {
  buildGround,
  createNpcView,
  createPlayerView,
  createPortalView,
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

  // Multi-zones : la plaine (ZONES[0]) conserve la seed du joueur telle quelle
  // (compatibilité avec les sauvegardes existantes) ; les autres zones en
  // dérivent de façon déterministe. L'objet logique `map` reste unique : sa
  // praticabilité est échangée selon la zone courante (tous les systèmes
  // continuent de lire la même référence).
  const map = construireMapZone(seed, ZONES[0]);
  const mapCaverne = construireMapZone(seed, ZONES[1]);
  const world: GameWorld = createWorld();
  const occupancyPlaine = createOccupancy(map);
  const occupancyCaverne = createOccupancy(mapCaverne);
  const npcs = createNpcs(Math.floor(GRID_WIDTH / 2), Math.floor(GRID_HEIGHT / 2));
  placeNpcs(map, occupancyPlaine, npcs);

  const player = createPlayer();
  // Niveau de la sauvegarde (1 si absent). computeAvatar remet voieId/xp/
  // inventaire à zéro : on restaure immédiatement ces trois champs.
  player.avatar = computeAvatar(requireOrigine(origineId), save?.niveau ?? 1);
  player.avatar.voieId = voieId;
  player.avatar.xp = save?.xp ?? 0;
  player.avatar.inventaire = save?.inventaire ?? {};
  player.avatar.equipement = save?.equipement ?? {};
  world.add(player);

  // ── Slots rapides (bottom bar) : 4 emplacements configurables pour des
  // consommables. État en mémoire + cooldowns (en secondes), persistés avec
  // la sauvegarde. La bottom bar n'affiche que ce contrat (SlotsRapidesApi). ─
  const slotsRapides: (string | null)[] =
    save?.slotsRapides !== undefined ? [...save.slotsRapides] : [null, null, null, null];
  const cooldownsSlots = [0, 0, 0, 0];

  // Dotation de départ : les nouvelles parties commencent avec un inventaire
  // vide — on offre 2 potions de soin pour que les slots rapides soient
  // utilisables immédiatement. Valeurs initiales conservées si une sauvegarde
  // existe déjà (elle peut en contenir).
  if (save === null && player.avatar !== undefined) {
    player.avatar.inventaire = recevoirButin(player.avatar.inventaire, {
      potion_de_soin: 2,
    });
  }

  /** API des slots rapides, consommée par la bottom bar. */
  const slotsApi: SlotsRapidesApi = {
    getSlots: () => slotsRapides,
    getCooldown: (index: number) => cooldownsSlots[index] ?? 0,
    obtenirConsommables: () => {
      const inv = player.avatar?.inventaire ?? {};
      const liste: { id: string; nom: string; icone: string; qte: number }[] = [];
      for (const [id, qte] of Object.entries(inv)) {
        if (qte <= 0) continue;
        const def = getItem(id);
        if (def?.categorie === "consommable" && def.effet !== undefined) {
          liste.push({ id, nom: def.nom, icone: def.icone ?? "❔", qte });
        }
      }
      return liste;
    },
    utiliserSlot: (index: number) => {
      const id = slotsRapides[index];
      if (id === null || cooldownsSlots[index] > 0) return;
      const def = getItem(id);
      const a = player.avatar;
      if (def?.effet === undefined || a === undefined) return;
      const qte = a.inventaire[id] ?? 0;
      if (qte <= 0) return; // plus d'exemplaire : le slot se videra au prochain refresh
      // Effet « soin » (seul type existant pour l'instant).
      a.pv = Math.min(a.pvMax, a.pv + def.effet.valeur);
      notifier(`${def.nom} : +${def.effet.valeur} PV`);
      a.inventaire = perdreItem(a.inventaire, id, 1);
      cooldownsSlots[index] = def.effet.cooldown;
      // Épuisé : l'emplacement redevient libre.
      if ((a.inventaire[id] ?? 0) <= 0) slotsRapides[index] = null;
      persister();
    },
    attribuerSlot: (index: number, itemId: string | null) => {
      slotsRapides[index] = itemId;
      persister();
    },
  };

  /** Décrémente les cooldowns des slots rapides (1 s de jeu par seconde). */
  const systemCooldowns: System = (_w, dt) => {
    for (let i = 0; i < 4; i++) {
      if (cooldownsSlots[i] > 0) cooldownsSlots[i] = Math.max(0, cooldownsSlots[i] - dt);
    }
  };

  // ── Décor des zones : placement déterministe. Les décorations bloquantes
  // écrivent dans map.walkable (connectivité garantie par genererDecors).
  // À faire AVANT l'instantané de praticabilité ci-dessous ; les cases des PNJ
  // sont protégées via la liste `eviter`.
  const decorsPlaine = genererDecors(seed, ZONES[0], map, npcs.map((n) => ({ x: n.x, z: n.z })));
  const decorsCaverne = genererDecors(seed, ZONES[1], mapCaverne);

  // ── Multi-zones : état de zone + bascule logique ──────────────────────
  // Instantanés de praticabilité (pris APRÈS placeNpcs : les cases des PNJ
  // viennent d'être rendues praticables) et une occupation par zone (les PNJ
  // et créatures ne bloquent qu'en plaine).
  const walkableParZone = new Map<string, Uint8Array>([
    [ZONES[0].id, map.walkable.slice()],
    [ZONES[1].id, mapCaverne.walkable.slice()],
  ]);
  const etatZone: ZoneCourante = zoneInitiale();
  let occupancyCourante = occupancyPlaine;

  /** Échange praticabilité + occupation + état de zone (logique pure, sans vues). */
  function appliquerZoneLogique(id: string): void {
    const def = zoneParId(id);
    if (def === undefined) return;
    const w = walkableParZone.get(def.id);
    if (w !== undefined) map.walkable.set(w);
    occupancyCourante = def.id === ZONES[0].id ? occupancyPlaine : occupancyCaverne;
    etatZone.id = def.id;
    etatZone.portail = def.portail;
    etatZone.destination = def.destination;
    etatZone.combat = def.combat;
  }

  // La sauvegarde indique une zone autre que la plaine : bascule logique
  // AVANT la validation de position ci-dessous (elle doit tester la bonne zone).
  const zoneSauvegardee = zoneParId(save?.mapId);
  if (zoneSauvegardee !== undefined && zoneSauvegardee.id !== ZONES[0].id) {
    appliquerZoneLogique(zoneSauvegardee.id);
  }

  // Reprise de la sauvegarde : position valide (dans la carte, praticable,
  // non occupée) sinon repli sur le centre.
  if (
    save !== null &&
    save.x >= 0 &&
    save.z >= 0 &&
    save.x < GRID_WIDTH &&
    save.z < GRID_HEIGHT &&
    isWalkable(map, save.x, save.z) &&
    !occupancyCourante.isOccupied(save.x, save.z)
  ) {
    player.grid = { x: save.x, z: save.z };
  }

  // Prédicat unique « cette case est-elle libre ? » — partagé par le
  // mouvement, le clic et le pathfinding. Une seule définition de la règle.
  const isFree = (x: number, z: number): boolean =>
    x >= 0 && z >= 0 && x < map.width && z < map.height && isWalkable(map, x, z) && !occupancyCourante.isOccupied(x, z);

  // 3. Scène : un conteneur Pixi par zone (sol + portail), plus la vue du
  // joueur qui est rattachée au conteneur de la zone courante. Seule la zone
  // active est visible.
  const scene = new Container();
  scene.sortableChildren = true;
  const scenePlaine = new Container();
  scenePlaine.sortableChildren = true;
  const sceneCaverne = new Container();
  sceneCaverne.sortableChildren = true;
  scene.addChild(scenePlaine, sceneCaverne);

  const sceneParZone = new Map<string, Container>([
    [ZONES[0].id, scenePlaine],
    [ZONES[1].id, sceneCaverne],
  ]);

  // Sols statiques de chaque zone (teintes propres à chaque zone). Construits
  // une fois pour toutes : l'échange logique de praticabilité n'affecte pas
  // les graphismes déjà dessinés.
  // Le masque « occulte » empêche le rocher générique de se dessiner sous
  // une décoration bloquante (la vue de décor la recouvre).
  scenePlaine.addChild(buildGround(map, ZONES[0].couleurSolA, ZONES[0].couleurSolB, masqueDecorsBloquants(map, decorsPlaine)));
  sceneCaverne.addChild(buildGround(mapCaverne, ZONES[1].couleurSolA, ZONES[1].couleurSolB, masqueDecorsBloquants(mapCaverne, decorsCaverne)));

  // Décorations statiques (triées en profondeur comme les entités).
  ajouterDecors(scenePlaine, decorsPlaine);
  ajouterDecors(sceneCaverne, decorsCaverne);

  // Portails (« trous » de caverne) des zones qui en ont un : ellipse sombre
  // + anneau violet, même zIndex que le sol (-1), insérés après lui.
  for (const def of ZONES) {
    if (def.portail === null) continue;
    const vue = createPortalView();
    const { x, y } = gridToScreen(def.portail.x, def.portail.z);
    vue.position.set(x, y);
    vue.zIndex = -1;
    sceneParZone.get(def.id)?.addChild(vue);
  }

  // Seule la zone courante est visible.
  for (const [id, conteneur] of sceneParZone) conteneur.visible = id === etatZone.id;

  const playerView = createPlayerView();
  sceneParZone.get(etatZone.id)?.addChild(playerView);
  player.view = { object: playerView }; // pont logique → rendu

  // Les PNJ sont des entités comme une autre (grid + view) : le système de
  // rendu les place et les trie sans connaître leur nature.
  for (const npc of npcs) {
    const view = createNpcView(npc.color);
    scenePlaine.addChild(view); // les PNJ n'existent qu'en plaine
    world.add({ grid: { x: npc.x, z: npc.z }, view: { object: view } });
  }

  // Ennemis (P2) : spawns déterministes autour du centre de la CAVERNE (rng
  // seedé dédié). Les créatures n'existent que dans les zones de combat : ici
  // la caverne ; la plaine reste une zone paisible (PNJ uniquement). Même
  // convention que les PNJ : une vue tuile par créature, occupée en grille
  // tant qu'elle est vivante (occupancy.free libère la case à sa mort).
  const defCaverne = zoneParId("caverne");
  const estReserveCaverne = (x: number, z: number): boolean => {
    if (defCaverne === undefined) return false;
    const p = defCaverne.portail;
    const a = defCaverne.arrivee;
    return (p !== null && p.x === x && p.z === z) || (a.x === x && a.z === z);
  };
  // Prédicat « case libre » propre à la caverne : le closure global `isFree`
  // teste la zone courante (plaine à t=0) ; ici on teste explicitement la
  // praticabilité et l'occupation de la caverne, plus les cases réservées
  // (portail + case d'arrivée) pour ne pas bloquer la sortie ni chevaucher
  // le joueur.
  const isFreeCaverne = (x: number, z: number): boolean =>
    x >= 0 && z >= 0 && x < mapCaverne.width && z < mapCaverne.height &&
    isWalkable(mapCaverne, x, z) && !occupancyCaverne.isOccupied(x, z) &&
    !estReserveCaverne(x, z);
  const foes: FoeEntity[] = createFoeSpawns(
    mapCaverne,
    occupancyCaverne, // les créatures n'existent qu'en caverne (zone de combat)
    isFreeCaverne,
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
    sceneParZone.get("caverne")?.addChild(view); // les créatures n'existent qu'en caverne
    foe.view = { object: view }; // pont logique → rendu (même convention que les PNJ)
    const entity: Entity = { grid: foe.grid, view: { object: view }, foe: { def: foe.foe.def, pv: foe.foe.def.pvMax } };
    world.add(entity);
    foeEntities.set(foe, entity);
  }

  app.stage.addChild(scene);

  // ── Transition de zone : échange le contenu, repositionne le joueur ────
  // Logique (praticabilité/occupation/état) puis rendu (visibilité, vue du
  // joueur re-rattachée — PixiJS la détache automatiquement de son ancien
  // conteneur), puis position du joueur sur la case d'arrivée.
  const changerZone = (id: string): void => {
    const def = zoneParId(id);
    if (def === undefined || def.id === etatZone.id) return;
    appliquerZoneLogique(def.id);

    for (const [zoneId, conteneur] of sceneParZone) conteneur.visible = zoneId === def.id;
    sceneParZone.get(def.id)?.addChild(playerView);

    player.grid = { ...def.arrivee };
    player.moveTarget = undefined;
    player.moveProgress = undefined;
    player.path = undefined;

    notifier(`→ ${def.nom}`);
    persister();
  };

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
      mapId: etatZone.id,
      origine: a?.origineId,
      voie: a?.voieId ?? undefined,
      niveau: a?.niveau,
      xp: a?.xp,
      inventaire: a?.inventaire,
      equipement: a?.equipement,
      quetes: questLog.serialize(),
      slotsRapides: [...slotsRapides],
    });
  };

  // Fin de combat : victoire → l'ennemi quitte le monde et libère sa case ;
  // défaite → retour au centre (les PV ennemis sont conservés, limite v1).
  // Créature actuellement engagée dans le combat en cours (suivie pour le
  // flash de sa case lors des dégâts). Le combat se déroule désormais sur la
  // carte du monde visible : plus de scène d'arène dédiée (src/render/arena.ts
  // reste sur disque, non importé — réserve pour plus tard).
  let ennemiEngage: FoeEntity | null = null;

  const baseCombatUi = setupCombatUi({
    panel: mustPresent<HTMLElement>("combat"),
    player,
    isFree,
    // Ligne de vue tactique : les cases infranchissables de la zone courante
    // sont les obstacles (la clôture suit les changements de zone).
    estObstacle: (x: number, z: number): boolean => !isWalkable(map, x, z),
    onDamage: (cote, _degats) => {
      // Flash rouge sur la case du blessé (engagement visuel du coup porté).
      if (cote === "ennemi" && ennemiEngage !== null) {
        marker.api.flash(ennemiEngage.grid.x, ennemiEngage.grid.z);
      } else {
        marker.api.flash(player.grid.x, player.grid.z);
      }
    },
    onEnd: (result, foe) => {
      ennemiEngage = null;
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
        occupancyCourante.free(foe.grid.x, foe.grid.z);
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
        // Défaite → retour à la case d'arrivée de la zone courante (PAS le
        // centre : en caverne, le centre EST la case du portail ; le joueur
        // serait immédiatement téléporté en plaine).
        const defCourante = zoneParId(etatZone.id);
        const arrivee = defCourante?.arrivee ?? { x: Math.floor(GRID_WIDTH / 2), z: Math.floor(GRID_HEIGHT / 2) };
        player.grid = { x: arrivee.x, z: arrivee.z };
        player.moveTarget = undefined;
        player.moveProgress = undefined;
        player.path = undefined;
      }
    },
  });

  // Enveloppe du CombatUi : le spread relaie TOUTES les méthodes de
  // baseCombatUi (y compris celles utilisées par la section combat de la
  // bottom bar) ; seul `start` est redéfini pour mémoriser la créature
  // engagée (utile au flash de case lors des dégâts).
  const combatUi: CombatUi = {
    ...baseCombatUi,
    start: (foe) => {
      ennemiEngage = foe;
      baseCombatUi.start(foe);
    },
  };

  // Hook « mouvement en combat » : chaque pas consenti décompte 1 PM du
  // joueur ; hors combat, tout est autorisé. La décompte réelle vit dans
  // combat.ts ; en phase préparée le mouvement est gratuit.
  const peutFaireUnPas = (): boolean => !combatUi.isActive() || combatUi.depenserPM();

  // Journal (P2 étape 7) : panneau modal ouvert depuis le bouton 📜.
  const journal = setupJournal(mustPresent<HTMLElement>("journal"), questLog);

  // Inventaire (P2 étape 8) : modal ouvert depuis le bouton 🎒 (variable
  // historique `fiche` : panneau Sac, châssis .fiche-panel).
  const fiche = setupCharacterSheet(
    mustPresent<HTMLElement>("fiche"),
    () => player.avatar,
    persister,
  );

  // Fiche Personnage : modal ouvert depuis le bouton 🧙 (premier bouton).
  // Remplace l'ancien HUD hors combat (src/systems/hud.ts, supprimé).
  const fichePerso = setupFichePersonnage(
    mustPresent<HTMLElement>("fiche-perso"),
    () => player.avatar,
  );

  // Panneaux Sorts et Options : même châssis commun que Journal/Inventaire
  // (taille fixe quel que soit le contenu). Boutons 📖 (index 3) et ⚙️ (4).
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
    occupancy: occupancyPlaine,
    player,
    zone: etatZone,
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
    // Slots rapides et cooldowns remis à zéro (comme l'inventaire).
    for (let i = 0; i < 4; i++) {
      slotsRapides[i] = null;
      cooldownsSlots[i] = 0;
    }
    changerZone(ZONES[0].id); // retour à la plaine (no-op si on n'y est déjà)
    questLog.reinitialiser();
    player.grid = { x: Math.floor(GRID_WIDTH / 2), z: Math.floor(GRID_HEIGHT / 2) };
    player.moveTarget = undefined;
    player.moveProgress = undefined;
    player.path = undefined;
    dialogue.api.close();
    fiche.api.close();
    fichePerso.api.close();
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
      // Dotation de départ : 2 potions de soin pour les slots rapides.
      player.avatar.inventaire = recevoirButin(player.avatar.inventaire, {
        potion_de_soin: 2,
      });
      persister();
    });
  });

  // 9. Boucle de jeu : systèmes exécutés dans l'ordre.
  // Déclencheur de portail : marcher sur la case portail de la zone courante
  // téléporte vers la zone destination. Inactif pendant un combat (le
  // positionnement tactique a alors la main) ; l'arrivée n'est jamais la
  // case portail → pas de boucle.
  const systemPortails: System = () => {
    if (combatUi.isActive()) return;
    const p = etatZone.portail;
    if (p === null || etatZone.destination === null) return;
    if (player.grid.x === p.x && player.grid.z === p.z) changerZone(etatZone.destination);
  };

  setupKeyboard();
  const systems: System[] = [
    setupMovement(player, isFree, () => combatUi.isActive() && combatUi.estFinie(), peutFaireUnPas), // logique de déplacement ; en combat, chaque pas coûte 1 PM
    systemPortails,                 // déclenchement des portails entre zones
    marker.system,                  // surbrillance cible + flash rouge
    setupRender(),                  // synchronise les vues Pixi avec les données
    systemCooldowns,                // décrément des cooldowns des slots rapides
    setupBottomBar(player, mustPresent<HTMLElement>("bottom-bar"), (index) => {
      if (index === 0) fichePerso.api.toggle(); // bouton 🧙 → Personnage (lecture seule)
      if (index === 1) fiche.api.toggle(); // bouton 🎒 → Inventaire (équipement + objets)
      if (index === 2) journal.api.toggle(); // bouton 📜 → Journal
      if (index === 3) spellbook.api.toggle(); // bouton 📖 → Sorts
      if (index === 4) options.api.toggle(); // bouton ⚙️ → Options
    }, slotsApi, combatUi),
    setupMinimap(player, etatZone, map, mustPresent<HTMLElement>("bottom-bar")), // mini map (canvas 1 px/tuile, sensible aux zones)
    dialogue.system,                // clavier de dialogue (Espace/Entrée/E/Échap)
    journal.system,                 // panneau Journal (Échap ferme, re-render par signature)
    fiche.system,                   // panneau Inventaire (Échap ferme, re-render par signature)
    fichePerso.system,              // panneau Personnage (Échap ferme, lecture seule)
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