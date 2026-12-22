import * as THREE from 'three/webgpu';
import { gameBus } from '../engine/bus';
import { createInput, mergeBindings } from '../engine/input';
import { bindInspectorToggle } from '../engine/inspectorToggle';
import { createPipeline, type Pipeline } from '../engine/look';
import { installBvh } from '../engine/physics/bvh';
import { pickTier, type Quality } from '../engine/quality';
import { type Actions, type Command, noActions, type SceneId } from '../sim/actions';
import { getZoneModule } from '../sim/content/registry';
import { destroySim } from '../sim/create';
import { STEP } from '../sim/sim';
import { summarize } from '../sim/summary';
import { getPrologueHudState, getSector2HudSnapshot, getSector3HudSnapshot } from '../sim/systems/flow';
import { Enemy, Position, Run } from '../sim/traits';
import { CAMERA_NAMES, type CameraName, createCameraRig } from './camera';
import { takeStartRequest } from './characterSession';
import { createCollapseController, shouldPauseGameAudio } from './collapse';
import { deployZoneById, zoneLabel } from './deployZone';
import { createFlow } from './flow';
import { applyVolumes, createAudioMix, createSoundFrame } from './game/audioMix';
import { createAutoplay } from './game/autoplay';
import { createHeroPosition } from './game/heroPosition';
import { createHubAccess } from './game/hubAccess';
import { createHudFrame, interfaceDecay } from './game/hudFrame';
import { createDebugIntent } from './game/intents/debug';
import { createFlowIntents } from './game/intents/flow';
import { createSettingsIntent } from './game/intents/settings';
import { createStoryIntent } from './game/intents/story';
import { createLevelViews } from './game/levelViews';
import { createPlayerInput } from './game/playerInput';
import { createPresent } from './game/present';
import { createSaving } from './game/saving';
import { createScreenFeedback } from './game/screenFeedback';
import { createSimSteps } from './game/simSteps';
import { createStartState } from './game/startState';
import { createStoryFrame } from './game/storyFrame';
import { createTitleView } from './game/titleView';
import { GAME } from './game/tuning.data';
import type { Game, GameOptions, LiveSettings } from './game/types';
import { createViewport } from './game/viewport';
import { createWorldTerminal } from './game/worldTerminal';
import { createZoneTension } from './game/zoneTension';
import { type Probe, stats } from './hooks';
import { createHud, createHudStore } from './hud';
import { createOrbitalTransitionOverlay } from './hud/orbitalTransitionOverlay';
import { applyReducedMotionAttr, applyUiSkin } from './hud/skinRegistry';
import type { HudIntents } from './hud/state';
import { createStatsOverlay } from './hud/statsOverlay';
import { createZonePreloadOverlay } from './hud/zonePreloadOverlay';
import { createHudSync } from './hudSync';
import { createPlaceDownloads } from './placeDownloads';
import { placeLabel } from './placeLabel';
import { saveOnLeave } from './storage/leaveSave';
import { createGroundCursor } from './view/cursor';
import { createQuarksFx } from './view/fx/quarks';
import { createTitleSculpture } from './view/titleSculpture';
import type { ViewContext } from './view/types';

export { GAME } from './game/tuning.data';
export type { Game, GameOptions, ZoneTensionTelemetry } from './game/types';

const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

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
  const { sim, session, save, seed, useSaves } = createStartState(opts);
  /* ---------- rendering ---------- */
  installBvh();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090c);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const viewport = createViewport({ canvas, renderer, rig, quality, testMode });
  const onVfxPreview = (ev: Event) => {
    const detail = (ev as CustomEvent<{ id?: string; category?: string }>).detail;
    if (detail?.category === 'orbital_glitch' && detail.id) {
      orbitalTransition?.play({ variantId: detail.id, label: `VFX // ${detail.id.toUpperCase()}` });
    } else if (detail?.id === 'zone_tension_climax') {
      tension.triggerClimax(focus.x, focus.z);
    }
  };
  window.addEventListener('collex:vfx-preview', onVfxPreview);
  renderer.info.autoReset = false;

  const ctx: ViewContext = {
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
  const flow = createFlow(testMode);
  const store = createHudStore();
  const saving = createSaving({
    sim,
    session,
    flow,
    modules,
    useSaves,
    testMode,
    seenBeatIds: () => hubAccess.seenBeatIds,
  });
  const { persist } = saving;
  const queue: Command[] = [];
  const command = (cmd: Command): void => void queue.push(cmd);
  const audio = modules.audio;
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
    command,
    ...createFlowIntents({
      sim,
      seed,
      testMode,
      flow,
      session,
      saving,
      audio,
      command,
      levels: () => levels,
      overlay: () => orbitalTransition,
      disposed: () => disposed,
    }),
    openStation: (station) => hubAccess.setPanel(station),
    toggleInventory: (open) => hud.toggleInventory(open),
    settings: createSettingsIntent({
      settings,
      testMode,
      ctx,
      store,
      input: () => input,
      overlay: () => orbitalTransition,
      setVolumes: () => setVolumes(),
    }),
    uiSound: (name) => audio?.ui(name),
    chooseStory: createStoryIntent({ modules, command }),
    activateSkill: (slot) => {
      if (flow.state === 'playing' && !levels.rebuilding && !isUiCaptured()) playerInput.castSlot(slot);
    },
    pickupDrop: (dropEntityId, worldX, worldZ) => playerInput.pickUp(dropEntityId, worldX, worldZ),
    debugAction: debug.act,
  };
  store.setState({ settings: settings.current, flow: flow.state });
  const hud = createHud(opts.hudRoot, store, intents);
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
  const input = createInput(canvas, mergeBindings(settings.current.keybinds), {
    capture: () => terminal.captured,
  });
  const sync = createHudSync(new THREE.Vector3(), {
    getEnemyNameplatesEnabled: () => settings.current.enemyNameplates !== false,
  });
  const cursor = createGroundCursor(scene);
  const titleSculpture = createTitleSculpture(scene);
  const statsOverlay = createStatsOverlay(renderer, !testMode);
  const orbitalTransition = testMode ? null : createOrbitalTransitionOverlay();
  orbitalTransition?.setEnabled(!settings.current.reduceFlashing);
  const zonePreload = createZonePreloadOverlay(!testMode);
  const quarksFx = createQuarksFx(scene);
  const offBurst = gameBus.on('combat:burst', (b) => quarksFx.burst(b.x, b.y, b.z, b.color, b.count));
  const offStats = gameBus.on('stats:toggle', () => statsOverlay.toggle());
  const offInspector = bindInspectorToggle(renderer, !testMode);
  const collapse = createCollapseController({
    onEnter: () => {
      audio?.setPaused(true);
    },
  });
  if (opts.collapsePreview) {
    flow.send({ type: 'START' });
    collapse.start();
  }

  /* ---------- per-frame state ---------- */
  const testActions: Partial<Actions> = {};
  const hero = createHeroPosition(sim);
  const { focus } = hero;
  const playerInput = createPlayerInput({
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
  let accumulator = 0;
  const feedback = createScreenFeedback({ rig, reducedMotion: () => settings.current.reducedMotion });
  const screenFlash = feedback.flash;
  let fps = 0;
  let disposed = false;
  const autoplay = createAutoplay({
    sim,
    flow,
    releaseControls: playerInput.release,
  });
  let lastTime = performance.now();
  const tension = createZoneTension({
    sim,
    scene,
    controls: pipeline.controls,
    rig,
    screenFlash,
    particles: quarksFx,
    musicDriver: opts.musicDriver ?? null,
    reducedMotion: () => settings.current.reducedMotion,
    collapsing: () => collapse.phase !== 'idle',
  });
  const setVolumes = () => applyVolumes(audio, tension.musicDriver, settings.current);
  setVolumes();
  const mixFor = createAudioMix({
    sim,
    rumble: () => tension.state.audioHints.subBassRumble,
    inMenu: () => hud.capturesInput() || flow.state !== 'playing',
  });
  rig.snap(focus.x, focus.z);

  const run = () => sim.world.get(Run);
  const tick = () => summarize(sim).tick;
  const transitionLabel = (scene: SceneId, depth = 0): string => placeLabel(scene, depth, sim.level.zoneId);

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
    testMode,
    command,
    bark: (speaker, line) => sync.bark(speaker, line),
    inputCaptured: () => isUiCaptured() || flow.state !== 'playing',
    persist,
  });

  const steps = createSimSteps({ sim, queue, terminal, hubAccess, levels, persist });

  const present = createPresent({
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
    }),
    story: createStoryFrame({ sim, modules, collapse, rig, pipeline, hudSync: sync, persist }),
    showHud: createHudFrame({
      sim,
      canvas,
      store,
      hudSync: sync,
      rig,
      flow,
      hubAccess,
      modules,
      collapse,
      fps: () => (opts.showFps ? fps : 0),
    }),
    showTitle: createTitleView({
      scene,
      camera: rig.camera,
      sculpture: titleSculpture,
      levels,
      input,
    }),
  });

  /* ---------- real-time loop ---------- */
  function guardedLoop(now: number): void {
    try {
      loop(now);
    } catch (reason) {
      opts.onFatal(reason);
    }
  }

  function loop(now: number): void {
    if (disposed) return;
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(0.1, elapsed);
    if (!levels.built && !levels.rebuilding && flow.state !== 'title') {
      void levels.travel(transitionLabel(sim.level.theme, sim.level.depth));
    }
    if (document.visibilityState === 'visible' && !levels.rebuilding) {
      if (viewport.adapt(now - lastTime)) {
        statsOverlay.setNote(`res ${Math.round(viewport.scale * 100)}%`);
      }
    } else viewport.pause();
    lastTime = now;
    fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
    if (input.gesture && audio && !audio.unlocked && flow.state !== 'title') void audio.unlock();

    const playing = flow.state === 'playing' && !levels.rebuilding;
    if (playing) {
      if (autoplay.enabled) {
        if (input.pressed('inventory')) hud.toggleInventory();
      } else if (terminal.captured) {
        playerInput.halt();
        if (input.pointer.inside) {
          terminal.hover(input.pointer.x, input.pointer.y);
        }
        if (input.leftPressed) {
          terminal.click(input.pointer.x, input.pointer.y);
        }
      } else if (!hud.capturesInput()) {
        playerInput.read(dt);
        if (input.pressed('inventory')) hud.toggleInventory();
      } else {
        playerInput.pause();
        if (input.pressed('inventory')) hud.toggleInventory();
      }
      if (!feedback.holds(dt)) accumulator += dt;
      let n = 0;
      while (accumulator >= STEP && n < GAME.maxStepsPerFrame) {
        if (autoplay.enabled) {
          const botActions = autoplay.nextActions();
          playerInput.aim.x = botActions.aimX;
          playerInput.aim.z = botActions.aimZ;
          steps.run(botActions);
          autoplay.report();
        } else {
          playerInput.takeLatched();
          steps.run(playerInput.actions);
        }
        accumulator -= STEP;
        n++;
      }
      if (accumulator > STEP * GAME.maxStepsPerFrame) accumulator = 0;
      // Real time, not the capped step: a slow machine saves as often as a fast one.
      saving.played(elapsed);
    } else if (flow.state === 'dead' && queue.length > 0) {
      steps.run(noActions());
    }
    input.endFrame();
    present(playing ? accumulator / STEP : 1, dt);
    requestAnimationFrame(guardedLoop);
  }

  const onHide = () => {
    if (document.visibilityState === 'hidden') {
      persist();
      if (flow.state === 'playing' && !testMode) flow.send({ type: 'PAUSE' });
    }
    // The context sleeps while the tab is hidden or during the Act IV collapse sequence.
    if (collapse.phase === 'idle') {
      audio?.setPaused(shouldPauseGameAudio(document.visibilityState, collapse.phase));
    }
  };
  document.addEventListener('visibilitychange', onHide);
  const offLeave = saveOnLeave(persist);

  /* ---------- start ---------- */
  const request = testMode ? null : takeStartRequest();
  // The title screen needs no level; one is built when the player leaves the title, or right below.
  if (testMode || flow.state !== 'title') await levels.build();
  else if (!request) placeDownloads?.shown(sim, { onTitle: true, hasProgress: session.hasProgress() });
  present(1, STEP);
  if (!testMode) {
    requestAnimationFrame(guardedLoop);
    if (request === 'prologue') intents.startPrologue?.();
    else if (request) intents.flow(request);
  }

  /* ---------- test hooks ---------- */
  const heldActions = (): Actions => {
    if (autoplay.enabled) {
      const botActions = autoplay.nextActions();
      if (testActions.commands?.length) {
        botActions.commands.push(...testActions.commands);
        testActions.commands = [];
      }
      autoplay.report();
      return botActions;
    }
    const a = noActions();
    Object.assign(a, testActions, { commands: [...(testActions.commands ?? [])] });
    playerInput.takeSkills(a);
    if (a.interact && hubAccess.openNearStation()) a.interact = false;
    testActions.commands = [];
    testActions.dodge = false;
    testActions.interact = false;
    return a;
  };
  /** Test mode has no wall clock: a presented frame covers the steps run since the last one. */
  let presentedTick = 0;
  const steppedSeconds = () => {
    const t = tick();
    const dt = Math.max(1, t - presentedTick) * STEP;
    presentedTick = t;
    return dt;
  };
  const settle = async () => {
    while (levels.rebuilding) await raf();
  };

  return {
    snapshot() {
      const s = summarize(sim);
      return {
        ...s,
        flow: flow.state,
        backend: opts.backend,
        drawCalls: renderer.info.render.drawCalls,
        triangles: renderer.info.render.triangles,
      };
    },
    step(n) {
      for (let i = 0; i < n; i++) steps.run(heldActions());
    },
    async frame() {
      steps.run(heldActions());
      await settle();
      await raf();
      present(1, steppedSeconds());
    },
    setActions(a) {
      Object.assign(testActions, a);
    },
    async setCamera(name) {
      if (!(CAMERA_NAMES as readonly string[]).includes(name)) throw new Error(`unknown camera: ${name}`);
      await settle();
      rig.setNamed(name as CameraName, hero.at(1));
      await raf();
      present(1, steppedSeconds());
    },
    async bench(frames) {
      const cpu: number[] = [];
      const frame: number[] = [];
      let last = performance.now();
      for (let i = 0; i < frames; i++) {
        await raf();
        const t0 = performance.now();
        steps.run(heldActions());
        present(1, STEP);
        const t1 = performance.now();
        cpu.push(t1 - t0);
        frame.push(t1 - last);
        last = t1;
      }
      let objects = 0;
      let skinned = 0;
      scene.traverse((o) => {
        objects++;
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned++;
      });
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      return {
        cpuMs: stats(cpu),
        frameMs: stats(frame),
        drawCalls: renderer.info.render.drawCalls,
        triangles: renderer.info.render.triangles,
        counts: {
          objects,
          skinned,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          width: size.x,
          height: size.y,
          pixelRatio: renderer.getPixelRatio(),
          samples: pipeline.samples,
        },
      };
    },
    probe() {
      const p = hero.at(1);
      let enemy: Probe['enemy'] = null;
      sim.world.query(Enemy, Position).forEach((e) => {
        const E = e.get(Enemy);
        const q = e.get(Position);
        if (!E || !q) return;
        const dist = Math.hypot(q.x - p.x, q.z - p.z);
        if (!enemy || dist < enemy.dist) enemy = { x: q.x, z: q.z, dist, awake: E.awake };
      });
      return {
        enemy,
        stations: sim.level.stations.map((s) => ({
          kind: s.kind,
          x: s.x,
          z: s.z,
          dist: Math.hypot(s.x - p.x, s.z - p.z),
        })),
        exitOpen: run()?.exitOpen ?? false,
        openStation: store.getState().openStation,
        worldTerminal: terminal.probe(p),
      };
    },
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
      document.removeEventListener('visibilitychange', onHide);
      offLeave();
      terminal.dispose();
      levels.dispose();
      input.dispose();
      hud.dispose();
      cursor.dispose();
      collapse.dispose();
      audio?.dispose();
      destroySim(sim);
    },
  };
}
