import * as THREE from 'three/webgpu';
import { gameBus } from '../../engine/bus';
import { bindGpuMemory } from '../../engine/gpuMemory';
import { createInput } from '../../engine/input';
import { bindInspectorToggle } from '../../engine/inspectorToggle';
import { createPipeline, type Pipeline } from '../../engine/look';
import { createStatsOverlay } from '../../engine/statsOverlay';
import type { Command } from '../../sim/world/actions';
import { STEP } from '../../sim/world/sim';
import { createCameraRig } from '../camera';
import { createCollapseController } from '../collapse';
import type { HudIntents } from '../contracts/hudState';
import { destroyLocalSession, playerCommands } from '../contracts/simTransport';
import { applyReducedMotionAttr, applyUiSkin } from '../contracts/skinRegistry';
import { enterZone, zoneLabel } from '../deployZone';
import { createRefusalNotice } from '../finale';
import { createFlow } from '../flow';
import { createHud, createHudStore } from '../hud';
import { createHudSync } from '../hudSync';
import { createLootPresentation } from '../lootPresentation';
import type { ViewContext } from '../view/types';
import { arrivalWork } from './arrivalWork';
import * as audioMix from './audioMix';
import { bossEntrances } from './bossEntrance/wiring';
import { takeStartRequest } from './characterSession';
import { createHeroPosition } from './heroPosition';
import { createHudFrame, interfaceDecay } from './hudFrame';
import { idleHooks } from './idleHooks';
import { createDebugIntent } from './intents/debug';
import { createFlowIntents } from './intents/flow';
import { createSettingsIntent } from './intents/settings';
import { createStoryIntent } from './intents/story';
import { bindLazyVfxPreview as bindVfxPreview } from './lazyVfxPreview';
import { gradePreview } from './levelGrade';
import { createLevelViews } from './levelViews';
import { createLoop } from './loop';
import { lazyTransition } from './orbitalTransition';
import { watchPage } from './pageEvents';
import { applyPaintDecay } from './paintDecay';
import { createPlaceDownloads } from './placeDownloads';
import { createPlayerInput } from './playerInput';
import { createPresent } from './present';
import { reactionControls } from './reviewReactions';
import { createSaving } from './saving';
import { createScreenFeedback } from './screenFeedback';
import { createSimSteps } from './simSteps';
import { createSlowGame } from './slowGame';
import { loadStartPanels, readyFirstPlace, startQuality, startSession } from './startHelpers';
import { createStartState } from './startState';
import { createStoryFrame } from './storyFrame';
import { createTitleView } from './titleView';
import type { Game, GameOptions, LiveSettings } from './types';
import { createViewport } from './viewport';
import { createZoneTension } from './zoneTension';

export { hasStartRequest, reloadAndStart } from './characterSession';
export type { GameModules, Narrator, ViewFactory } from './modules';
export { bindPreloadRenderer } from './placeDownloads';
export { GAME } from './tuning.data';
export type { Game, GameOptions, ZoneTensionTelemetry } from './types';
export async function createGame(opts: GameOptions): Promise<Game> {
  const [panels, terminalMod, hubMod, preloadMod, cursorMod, sculptureMod, musicMod, autoplayMod, envMod] =
    await Promise.all([
      loadStartPanels(opts),
      import('./worldTerminal'),
      import('./hubAccess'),
      import('../overlays/zonePreloadOverlay'),
      import('../view/cursor'),
      import('../view/titleSculpture'),
      import('./ownerMusic'),
      import('./autoplay'),
      import('../view/level/atmosphere/environment'),
    ]);
  opts.fatalSignal?.throwIfAborted();
  const { canvas, renderer, testMode, modules, fatalSignal, backend } = opts;
  const settings: LiveSettings = { current: opts.settings };
  const quality = startQuality(opts);
  const prepare = opts.review ? (await import('./reviewStart')).prepareReview : undefined;
  const { sim, session, save, useSaves } = createStartState(opts, prepare);
  const loot = createLootPresentation(sim, () => settings.current.lootFilter.rules);
  const scene = new THREE.Scene();
  scene.name = 'world';
  scene.background = new THREE.Color(0x07090c);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, {
    ...quality,
    grade: gradePreview(testMode, globalThis.location?.search ?? '', opts.review),
  });
  const viewport = createViewport({ canvas, renderer, rig, quality, testMode });
  renderer.info.autoReset = false;
  const ctx: ViewContext = {
    loot,
    renderer,
    scene,
    camera: rig.camera,
    quality,
    testMode,
    reducedMotion: settings.current.reducedMotion,
    reduceFlashing: settings.current.reduceFlashing,
    combatText: settings.current.combatText,
  };
  const downloads = testMode
    ? null
    : createPlaceDownloads(modules.placeFiles, quality.tier, { base: import.meta.env.BASE_URL });
  /* ---------- flow, HUD, input ---------- */
  const flow = createFlow(!!opts.review || (testMode && !opts.testTitle));
  const store = createHudStore();
  const notice = panels.notice();
  const saveMode = { testMode, useSaves };
  const saving = createSaving({
    canBegin: notice?.canBegin,
    sim,
    session,
    flow,
    modules,
    ...saveMode,
    saveWarning: (saveWarning) => store.setState({ saveWarning }),
    seenBeatIds: () => hubAccess.seenBeatIds,
  });
  const { persist } = saving;
  const queue: Command[] = [];
  const command = (cmd: Command): void => void queue.push(cmd);
  const audio = modules.audio;
  const storyMood = audioMix.createStoryMood();
  const playStorySfx = (name: string) => audio?.storySfx?.(name);
  const score = opts.musicDriver ? undefined : musicMod.ownerMusic(audio, sim, opts.hudRoot);
  const offUiAudio = audioMix.bindUiAudio(audio, testMode);
  applyUiSkin(settings.current.uiSkin);
  applyReducedMotionAttr(settings.current.reducedMotion);
  audioMix.applyVolumes(audio, () => undefined, settings.current);
  const controls = { sim, flow, command };
  const debug = createDebugIntent({
    ...controls,
    rig,
    collapse: () => collapse,
    statsOverlay: () => statsOverlay,
    hero: () => hero,
  });
  const room =
    opts.review?.id === 'dialogue-room' ? await (await import('./dialogueRoom')).dialogueRoom(ctx) : null;
  const reactions = await reactionControls(opts.review, { sim, command });
  const intents: HudIntents = {
    stopWaypointTravel: () => void (playerInput.actions.waypointTravel && playerInput.pause()),
    travelToWaypoint: (point) => playerInput.travel(point),
    command: playerCommands(command, (cmd) => steps.purchase(cmd)),
    ...createFlowIntents({
      openDebug: () => hud.openDebug(),
      ...controls,
      testMode,
      session,
      saving,
      audio,
      levels: () => levels,
    }),
    openHubService: (service) => hubAccess.openService(service),
    openStation: (station) => hubAccess.setPanel(station),
    toggleInventory: (open) => hud.toggleInventory(open),
    captureBinding: (pad, done) => input.capture(pad, done),
    settings: createSettingsIntent({
      onPaintDecay: (mode) => applyPaintDecay(sim, mode),
      settings,
      testMode,
      ctx,
      store,
      input: () => input,
      overlay: () => orbitalTransition,
      setVolumes: () => setVolumes(),
    }),
    musicStatus: () => score?.status() ?? 'silent',
    dialogueVoice: (name, glyph) => audio?.dialogueVoice?.(name, glyph),
    storySfx: playStorySfx,
    storyMood: storyMood.setConversation,
    uiSound: (name) => audio?.ui(name),
    postponeStory: room?.close ?? (() => hubAccess.talkPostponed()),
    chooseStory: room?.choose ?? createStoryIntent({ modules, command }),
    storyVisits: () => {
      const current = modules.narrator;
      return current?.visitCount ? { visitCount: current.visitCount.bind(current) } : null;
    },
    runStorySample: async (json) => (await import('../story/index')).runStorySample(json),
    activateSkill: (slot) =>
      void (flow.state === 'playing' && !levels.rebuilding && !isUiCaptured() && playerInput.castSlot(slot)),
    pickupDrop: (dropEntityId, worldX, worldZ) => playerInput.pickUp(dropEntityId, worldX, worldZ),
    debugAction: debug.act,
  };
  store.setState({ settings: settings.current, flow: flow.state });
  const hud = createHud(opts.hudRoot, store, intents);
  hud.registerWidget(createRefusalNotice());
  const terminal = terminalMod.createWorldTerminal({
    sim,
    scene,
    rig,
    audio,
    mirrorHost: opts.hudRoot,
    narrativeExperiment: opts.worldUiNarrative ?? false,
    reducedMotion: () => settings.current.reducedMotion,
    overlayOpen: () => hud.capturesInput(),
    bindings: () => settings.current.bindings,
  });
  const isUiCaptured = () => hud.capturesInput() || terminal.captured;
  const playing = () => flow.state === 'playing' && !isUiCaptured();
  const input = createInput(canvas, settings.current.bindings, {
    padBindings: settings.current.padBindings,
    capture: isUiCaptured,
    playing,
  });
  const standHint = panels.standHint(input, playing);
  const sync = createHudSync(new THREE.Vector3(), {
    loot,
    getHubCrew: () => ctx.hubCrew,
    getHubOperators: () => ctx.hubOperators,
    pointer: input.pointer,
    alwaysShowHubNames: () => settings.current.hubNameplates !== 'contextual',
    getEnemyNameplatesEnabled: () => settings.current.enemyNameplates !== false,
  });
  const cursor = cursorMod.createGroundCursor(scene);
  const titleSculpture = sculptureMod.createTitleSculpture(scene);
  const statsOverlay = createStatsOverlay(renderer, !testMode);
  const orbitalTransition = testMode ? null : lazyTransition();
  orbitalTransition?.setEnabled(!settings.current.reduceFlashing);
  const zonePreload = preloadMod.createZonePreloadOverlay(!testMode, () => audio?.ui('word'));
  const quarksFx = modules.createParticles?.(scene) ?? null;
  const offBurst = gameBus.on('combat:burst', (b) => quarksFx?.burst(b.x, b.y, b.z, b.color, b.count));
  const offStats = gameBus.on('stats:toggle', () => statsOverlay.toggle());
  const offInspector = bindInspectorToggle(renderer, !testMode);
  const offMemory = bindGpuMemory(renderer);
  const collapse = createCollapseController(audioMix.collapseSound(audio, () => settings.current));
  const collapsing = () => collapse.phase !== 'idle' || collapse.refusalStep !== undefined;
  if (opts.collapsePreview) {
    flow.send({ type: 'START' });
    collapse.start();
  }
  const hero = createHeroPosition(sim);
  const playerInput = createPlayerInput({
    reviewWalk: opts.review?.id === 'walk',
    aids: () => settings.current,
    ctx,
    ...controls,
    input,
    rig,
    hero,
    hud,
    terminal,
    openNearStation: () => room?.interact() ?? hubAccess.openNearStation(),
  });
  const feedback = createScreenFeedback({
    sim,
    rig,
    testMode,
    scales: () => settings.current,
    reducedMotion: () => settings.current.reducedMotion,
  });
  let disposed = false;
  const autoplay = autoplayMod.createAutoplay({
    sim,
    flow,
    releaseControls: playerInput.release,
    campaign: {
      intents,
      story: () => modules.narrator,
      interact: () => hubAccess.openNearStation(),
      panel: () => Boolean(store.getState().openStation),
    },
  });
  const tension = createZoneTension({
    audio,
    sim,
    scene,
    controls: pipeline.controls,
    rig,
    screenFlash: feedback.flash,
    particles: quarksFx,
    musicDriver: opts.musicDriver ?? null,
    settings: () => settings.current,
    collapsing,
  });
  const offPreview = bindVfxPreview(ctx, orbitalTransition, tension, hero.focus, feedback, quarksFx);
  const setVolumes = () => audioMix.applyVolumes(audio, tension.musicDriver, settings.current);
  setVolumes();
  audio?.setTier?.(quality.tier);
  const mixFor = audioMix.createAudioMix({
    sim,
    rumble: () => tension.state.audioHints.subBassRumble,
    inMenu: () => audioMix.menuOpen(hud.capturesInput(), flow.state),
    storyMood: storyMood.current,
    entrance: () => entrance.running,
  });
  await (await import('./openView')).openView(rig, hero.focus, opts.review);
  const arrival = arrivalWork({ audio, figure: hud.prepareFigure });
  if (!testMode) modules.views = [...modules.views, arrival];
  const levels = createLevelViews({
    sim,
    scene,
    rig,
    pipeline,
    ctx,
    modules,
    flow,
    hero,
    tension,
    terminal,
    hudSync: sync,
    loadingScreen: zonePreload,
    overlay: orbitalTransition,
    previousOpening: opts.review?.id === 'arrival-before',
    downloads,
    persist,
    onFatal: (reason) => opts.onFatal(reason),
  });
  const hubAccess = hubMod.createHubAccess({
    sim,
    hud,
    store,
    modules,
    known: { seenBeatIds: save?.seenBeatIds ?? [], clearedZones: save?.sectorProgress?.clearedZones ?? [] },
    command,
    bark: (speaker, line) => sync.bark(speaker, line),
    onBarkMood: storyMood.setBark,
    testMode,
    inputCaptured: () =>
      isUiCaptured() || flow.state !== 'playing' || levels.rebuilding || rig.arrivalProgress < 1,
    persist,
  });
  const steps = createSimSteps({
    sim,
    openStation: () => store.getState().openStation,
    queue,
    terminal,
    hubAccess,
    levels,
    modules,
    persist,
    autoPickupScrip: () => settings.current.autoPickupScrip,
  });
  const entrance = bossEntrances(opts, {
    ...{ sim, rig, input, audio },
    settings: () => settings.current,
    playing: () => playing() && levels.built && !levels.rebuilding && !autoplay.enabled && !collapsing(),
    releaseControls: playerInput.release,
  });
  const core = { sim, flow, terminal, entrance, playerInput, levels, steps, review: opts.review?.id };
  const present = createPresent({
    ...core,
    steps: reactions?.wrap(steps) ?? steps,
    loot,
    hudRoot: opts.hudRoot,
    renderer,
    pipeline,
    rig,
    settings,
    testMode,
    hero,
    feedback,
    hud,
    tension,
    cursor,
    particles: quarksFx,
    statsOverlay,
    decay: (friction) => interfaceDecay(friction, modules.narrator?.decay() ?? 0, debug.decay),
    sound: audioMix.createSoundFrame({
      audio,
      rig,
      settings: () => settings.current,
      ...{ sim, view: ctx },
      mixFor,
      musicOnly: () => flow.state === 'title' || collapse.phase === 'prompt',
      score: (mix) =>
        score?.update(
          mix,
          settings.current,
          flow.state === 'title',
          Boolean(store.getState().conversation) || entrance.running,
          collapse.refusalStep === undefined ? collapse.phase : 'running',
        ),
    }),
    story: room
      ? (_, at) => room.update(at, flow.state === 'playing' && !hud.capturesInput())
      : createStoryFrame({
          sim,
          ...saveMode,
          modules,
          collapse,
          rig,
          pipeline,
          hudSync: sync,
          onStorySfx: playStorySfx,
          onBarkMood: storyMood.setBark,
          persist,
        }),
    showHud: createHudFrame({
      rehearsal: room?.conversation,
      sim,
      viewport: viewport.cssSize,
      store,
      hudSync: sync,
      rig,
      flow,
      hubAccess,
      modules,
      collapse,
      fps: () => (opts.showFps ? loop.fps : 0),
    }),
    showTitle: createTitleView({ scene, camera: rig.camera, sculpture: titleSculpture, levels, input }),
  });
  const shared = { ...core, autoplay, present };
  const loop = createLoop({
    ...shared,
    pace: () => settings.current,
    menuInput(now) {
      const action = input.pollMenu(now);
      if (action) hud.menuAction(action);
    },
    collapsing,
    halted: entrance.hold,
    input,
    hud,
    audio,
    queue,
    viewport,
    slowGame: createSlowGame({ store, tier: quality.tier, review: opts.review?.id }),
    statsOverlay,
    feedback,
    saving,
    disposed: () => disposed,
    fatalSignal,
    onFatal: (reason) => opts.onFatal(reason),
  });
  const unwatchPage = watchPage({ flow, audio, collapse, testMode, persist });
  let started = false;
  const hooks =
    testMode || import.meta.env.DEV
      ? (await import('./testHooks')).createTestHooks({
          ...shared,
          prepareFigure: hud.prepareFigure,
          fatalSignal,
          viewport,
          scene,
          renderer,
          backend,
          pipeline,
          rig,
          store,
          hero,
          hubAccess,
        })
      : idleHooks(flow);
  const game: Game = {
    ...hooks,
    save: persist,
    zoneTension: tension.telemetry,
    deployZone(zoneId) {
      void levels.travel(zoneLabel(zoneId), () => enterZone(sim, zoneId));
      return true;
    },
    setMusicDriver: tension.setMusicDriver,
    hotSwapViews: (next) => levels.build(next),
    dispose() {
      if (disposed) return;
      disposed = true;
      loop.stop();
      room?.dispose();
      offUiAudio();
      tension.dispose();
      for (const off of [offBurst, offStats, offInspector, offMemory, reactions?.dispose]) off?.();
      hubAccess.dispose();
      statsOverlay.dispose();
      orbitalTransition?.dispose();
      zonePreload.dispose();
      for (const d of [downloads, quarksFx]) d?.dispose();
      if (started) persist();
      saving.dispose();
      viewport.dispose();
      offPreview();
      autoplay.dispose();
      unwatchPage();
      for (const d of [entrance, terminal, levels, titleSculpture, rig, standHint, input, notice, hud])
        d?.dispose();
      canvas.classList.remove('talk-cursor');
      cursor.dispose();
      pipeline.dispose();
      envMod.disposeNeonEnvironment(renderer);
      for (const d of [collapse, score, audio]) d?.dispose();
      destroyLocalSession(sim);
    },
  };
  return startSession(game, opts.fatalSignal, async () => {
    const request = !opts.review && !testMode && takeStartRequest() && !notice;
    if (opts.review && 'zone' in opts.review) await levels.travel('ZONE 0');
    else if (testMode || flow.state !== 'title') await levels.build();
    else if (!request) await readyFirstPlace(opts, { sim, session, levels, downloads, arrival });
    opts.fatalSignal?.throwIfAborted();
    present(1, STEP);
    if (!testMode) {
      loop.start();
      notice?.show();
      if (request) intents.flow('start');
    }
    started = true;
  });
}
