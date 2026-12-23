import * as THREE from 'three/webgpu';
import { gameBus } from '../engine/bus';
import { createInput } from '../engine/input';
import { bindInspectorToggle } from '../engine/inspectorToggle';
import { createPipeline, type Pipeline } from '../engine/look';
import { installBvh } from '../engine/physics/bvh';
import { pickTier, type Quality } from '../engine/quality';
import { createStatsOverlay } from '../engine/statsOverlay';
import type { Command } from '../sim/actions';
import { getZoneModule } from '../sim/content/registry';
import { destroySim } from '../sim/create';
import { STEP } from '../sim/sim';
import { getPrologueHudState, getSector2HudSnapshot, getSector3HudSnapshot } from '../sim/systems/flow';
import { createCameraRig } from './camera';
import { takeStartRequest } from './characterSession';
import { createCollapseController } from './collapse';
import { deployZoneById, zoneLabel } from './deployZone';
import { createRefusalNotice } from './finale/refusalNotice';
import { createFlow } from './flow';
import { applyVolumes, createAudioMix, createSoundFrame } from './game/audioMix';
import { createAutoplay } from './game/autoplay';
import { collapseSound } from './game/collapseSound';
import { createHeroPosition } from './game/heroPosition';
import { createHubAccess } from './game/hubAccess';
import { createHudFrame, interfaceDecay } from './game/hudFrame';
import { createDebugIntent } from './game/intents/debug';
import { createFlowIntents } from './game/intents/flow';
import { createSettingsIntent } from './game/intents/settings';
import { createStoryIntent } from './game/intents/story';
import { gradePreview } from './game/levelGrade';
import { createLevelViews } from './game/levelViews';
import { createLoop } from './game/loop';
import { lazyTransition } from './game/orbitalTransition';
import { ownerMusic } from './game/ownerMusic';
import { watchPage } from './game/pageEvents';
import { paintDuration } from './game/paintDecay';
import { createPlayerInput } from './game/playerInput';
import { createPresent } from './game/present';
import { createSaving } from './game/saving';
import { createScreenFeedback } from './game/screenFeedback';
import { createSimSteps } from './game/simSteps';
import { firefoxStandHint } from './game/standHint';
import { createStartState } from './game/startState';
import { createStoryFrame } from './game/storyFrame';
import { createTestHooks } from './game/testHooks';
import { createTitleView } from './game/titleView';
import type { Game, GameOptions, LiveSettings } from './game/types';
import { bindUiAudio } from './game/uiAudio';
import { createViewport } from './game/viewport';
import { createWorldTerminal } from './game/worldTerminal';
import { createZoneTension } from './game/zoneTension';
import { createHud, createHudStore } from './hud';
import { applyReducedMotionAttr, applyUiSkin } from './hud/skinRegistry';
import type { HudIntents } from './hud/state';
import { createZonePreloadOverlay } from './hud/zonePreloadOverlay';
import { createHudSync } from './hudSync';
import { createLootPresentation } from './lootPresentation';
import { createPlaceDownloads } from './placeDownloads';
import { createGroundCursor } from './view/cursor';
import { createQuarksFx } from './view/fx/quarks';
import { createTitleSculpture } from './view/titleSculpture';
import type { ViewContext } from './view/types';

export { GAME } from './game/tuning.data';
export type { Game, GameOptions, ZoneTensionTelemetry } from './game/types';

export async function createGame(opts: GameOptions): Promise<Game> {
  const { canvas, renderer, testMode, modules } = opts;
  const settings: LiveSettings = { current: opts.settings };
  const nav = navigator as Navigator & { deviceMemory?: number };
  const quality: Quality = pickTier(
    testMode,
    settings.current.quality,
    { backend: opts.backend, memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency },
    opts.quality,
  );

  /* ---------- simulation ---------- */
  const { sim, session, save, useSaves } = createStartState(opts);
  /* ---------- rendering ---------- */
  const loot = createLootPresentation(sim, () => settings.current.lootFilter.rules);
  installBvh();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090c);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, {
    ...quality,
    grade: gradePreview(testMode, globalThis.location?.search ?? ''),
  });
  const viewport = createViewport({ canvas, renderer, rig, quality, testMode });
  const onVfxPreview = (ev: Event) => {
    const detail = (ev as CustomEvent<{ id?: string; category?: string }>).detail;
    if (detail?.category === 'orbital_glitch' && detail.id) {
      orbitalTransition?.play({ variantId: detail.id, label: `VFX // ${detail.id.toUpperCase()}` });
    } else if (detail?.id === 'zone_tension_climax') {
      tension.triggerClimax(focus.x, focus.z);
    }
  };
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
  const placeDownloads = testMode
    ? null
    : createPlaceDownloads(modules.placeFiles, quality.tier, { base: import.meta.env.BASE_URL });
  /* ---------- flow, HUD, input ---------- */
  const flow = createFlow(testMode && !opts.testTitle);
  const store = createHudStore();
  const notice = opts.recovery ? (await import('./hud/saveNotice')).createSaveNotice(opts.recovery) : null;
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
  const score = opts.musicDriver ? undefined : ownerMusic(audio, sim, opts.hudRoot);
  const offUiAudio = bindUiAudio(audio, testMode);
  applyUiSkin(settings.current.uiSkin);
  applyReducedMotionAttr(settings.current.reducedMotion);
  applyVolumes(audio, () => undefined, settings.current);

  const debug = createDebugIntent({
    sim,
    flow,
    rig,
    command,
    collapse: () => collapse,
    statsOverlay: () => statsOverlay,
    hero: () => hero,
  });
  const intents: HudIntents = {
    stopWaypointTravel: () => {
      if (playerInput.actions.waypointTravel) playerInput.pause();
    },
    travelToWaypoint: (point) => playerInput.travel(point),
    command,
    ...createFlowIntents({
      sim,
      testMode,
      flow,
      session,
      saving,
      audio,
      command,
      levels: () => levels,
    }),
    openStation: (station) => hubAccess.setPanel(station),
    toggleInventory: (open) => hud.toggleInventory(open),
    captureBinding: (pad, done) => input.capture(pad, done),
    settings: createSettingsIntent({
      onPaintDecay(mode) {
        sim.nextPaintDecaySteps = paintDuration(mode);
      },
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
    uiSound: (name) => audio?.ui(name),
    postponeStory: () => hubAccess.talkPostponed(),
    chooseStory: createStoryIntent({ modules, command }),
    activateSkill: (slot) => {
      if (flow.state === 'playing' && !levels.rebuilding && !isUiCaptured()) playerInput.castSlot(slot);
    },
    pickupDrop: (dropEntityId, worldX, worldZ) => playerInput.pickUp(dropEntityId, worldX, worldZ),
    debugAction: debug.act,
  };
  store.setState({ settings: settings.current, flow: flow.state });
  const hud = createHud(opts.hudRoot, store, intents);
  hud.registerWidget(createRefusalNotice());
  const terminal = createWorldTerminal({
    sim,
    scene,
    rig,
    audio,
    mirrorHost: opts.hudRoot,
    narrativeExperiment: opts.worldUiNarrative ?? false,
    reducedMotion: () => settings.current.reducedMotion,
    overlayOpen: () => hud.capturesInput(),
  });
  const isUiCaptured = () => hud.capturesInput() || terminal.captured;
  const playing = () => flow.state === 'playing' && !isUiCaptured();
  const input = createInput(canvas, settings.current.bindings, {
    padBindings: settings.current.padBindings,
    capture: isUiCaptured,
    playing,
  });
  const standHint = await firefoxStandHint(testMode, opts.hudRoot, input, playing);
  const sync = createHudSync(new THREE.Vector3(), {
    loot,
    getHubCrew: () => ctx.hubCrew,
    pointer: input.pointer,
    alwaysShowHubNames: () => settings.current.hubNameplates !== 'contextual',
    getEnemyNameplatesEnabled: () => settings.current.enemyNameplates !== false,
  });
  const cursor = createGroundCursor(scene);
  const titleSculpture = createTitleSculpture(scene);
  const statsOverlay = createStatsOverlay(renderer, !testMode);
  const orbitalTransition = testMode ? null : lazyTransition();
  orbitalTransition?.setEnabled(!settings.current.reduceFlashing);
  const zonePreload = createZonePreloadOverlay(!testMode);
  const quarksFx = createQuarksFx(scene);
  const offBurst = gameBus.on('combat:burst', (b) => quarksFx.burst(b.x, b.y, b.z, b.color, b.count));
  const offStats = gameBus.on('stats:toggle', () => statsOverlay.toggle());
  const offInspector = bindInspectorToggle(renderer, !testMode);
  const collapse = createCollapseController(collapseSound(audio, () => settings.current));
  if (opts.collapsePreview) {
    flow.send({ type: 'START' });
    collapse.start();
  }

  /* ---------- per-frame state ---------- */
  const hero = createHeroPosition(sim);
  const { focus } = hero;
  const playerInput = createPlayerInput({
    ctx,
    sim,
    input,
    rig,
    hero,
    flow,
    hud,
    terminal,
    command,
    openNearStation: () => hubAccess.openNearStation(),
  });
  const feedback = createScreenFeedback({
    world: sim.world,
    rig,
    testMode,
    scales: () => settings.current,
    reducedMotion: () => settings.current.reducedMotion,
  });
  const screenFlash = feedback.flash;
  let disposed = false;
  const autoplay = createAutoplay({
    sim,
    flow,
    releaseControls: playerInput.release,
  });
  const tension = createZoneTension({
    audio,
    sim,
    scene,
    controls: pipeline.controls,
    rig,
    screenFlash,
    particles: quarksFx,
    musicDriver: opts.musicDriver ?? null,
    reducedMotion: () => settings.current.reducedMotion,
    collapsing: () => collapse.phase !== 'idle' || collapse.refusalStep !== undefined,
  });
  window.addEventListener('collex:vfx-preview', onVfxPreview);
  const setVolumes = () => applyVolumes(audio, tension.musicDriver, settings.current);
  setVolumes();
  const mixFor = createAudioMix({
    sim,
    rumble: () => tension.state.audioHints.subBassRumble,
    inMenu: () => hud.capturesInput() || flow.state !== 'playing',
  });
  rig.snap(focus.x, focus.z);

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
    downloads: placeDownloads,
    persist,
    onFatal: (reason) => opts.onFatal(reason),
  });

  const hubAccess = createHubAccess({
    sim,
    hud,
    store,
    modules,
    known: { seenBeatIds: save?.seenBeatIds ?? [], clearedZones: save?.sectorProgress?.clearedZones ?? [] },
    command,
    bark: (speaker, line) => sync.bark(speaker, line),
    inputCaptured: () => isUiCaptured() || flow.state !== 'playing',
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

  const present = createPresent({
    loot,
    hudRoot: opts.hudRoot,
    sim,
    renderer,
    pipeline,
    rig,
    flow,
    settings,
    testMode,
    steps,
    hero,
    feedback,
    hud,
    terminal,
    playerInput,
    levels,
    tension,
    cursor,
    particles: quarksFx,
    statsOverlay,
    decay: (friction) => debug.decay ?? interfaceDecay(friction, modules.narrator?.decay() ?? 0),
    sound: createSoundFrame({
      audio,
      rig,
      reduceFlashing: () => settings.current.reduceFlashing,
      mixFor,
      musicOnly: () => flow.state === 'title' || collapse.phase === 'prompt',
      score: (mix) => {
        score?.update(
          mix,
          settings.current,
          flow.state === 'title',
          Boolean(store.getState().conversation),
          collapse.refusalStep === undefined ? collapse.phase : 'running',
        );
      },
    }),
    story: createStoryFrame({ sim, ...saveMode, modules, collapse, rig, pipeline, hudSync: sync, persist }),
    showHud: createHudFrame({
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
    showTitle: createTitleView({
      scene,
      camera: rig.camera,
      sculpture: titleSculpture,
      levels,
      input,
    }),
  });

  const loop = createLoop({
    menuInput(now) {
      const action = input.pollMenu(now);
      if (action) hud.menuAction(action);
    },
    collapsing: () => collapse.phase !== 'idle' || collapse.refusalStep !== undefined,
    sim,
    flow,
    input,
    hud,
    audio,
    queue,
    viewport,
    statsOverlay,
    autoplay,
    terminal,
    playerInput,
    feedback,
    levels,
    steps,
    saving,
    present,
    disposed: () => disposed,
    onFatal: (reason) => opts.onFatal(reason),
  });
  const unwatchPage = watchPage({ flow, audio, collapse, testMode, persist });

  /* ---------- start ---------- */
  const request = !testMode && takeStartRequest() && !notice;
  // The title screen needs no level; one is built when the player leaves the title, or right below.
  if (testMode || flow.state !== 'title') await levels.build();
  else if (!request) placeDownloads?.shown(sim, { onTitle: true, hasProgress: session.hasProgress() });
  present(1, STEP);
  if (!testMode) {
    loop.start();
    notice?.show();
    if (request) intents.flow('start');
  }

  return {
    ...createTestHooks({
      sim,
      scene,
      renderer,
      backend: opts.backend,
      pipeline,
      rig,
      store,
      flow,
      hero,
      autoplay,
      playerInput,
      hubAccess,
      terminal,
      levels,
      steps,
      present,
    }),
    save: persist,
    zoneTension: tension.telemetry,
    deployZone(zoneId) {
      void levels.travel(zoneLabel(zoneId), () => {
        const zone = getZoneModule(zoneId);
        if (zone?.onEnter) zone.onEnter(sim);
        else deployZoneById(sim, zoneId);
      });
      return true;
    },
    prologueState() {
      return getPrologueHudState(sim);
    },
    sector2State() {
      return getSector2HudSnapshot(sim);
    },
    sector3State() {
      return getSector3HudSnapshot(sim);
    },
    setMusicDriver: tension.setMusicDriver,
    async hotSwapViews(next) {
      modules.views = next;
      await levels.build();
    },
    dispose() {
      disposed = true;
      offUiAudio();
      tension.dispose();
      offBurst();
      offStats();
      offInspector();
      hubAccess.dispose();
      statsOverlay.dispose();
      orbitalTransition?.dispose();
      zonePreload.dispose();
      placeDownloads?.dispose();
      quarksFx.dispose();
      persist();
      viewport.dispose();
      window.removeEventListener('collex:vfx-preview', onVfxPreview);
      autoplay.dispose();
      unwatchPage();
      terminal.dispose();
      levels.dispose();
      standHint?.dispose();
      input.dispose();
      notice?.dispose();
      hud.dispose();
      canvas.classList.remove('talk-cursor');
      cursor.dispose();
      collapse.dispose();
      score?.dispose();
      audio?.dispose();
      destroySim(sim);
    },
  };
}
