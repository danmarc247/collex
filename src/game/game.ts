import * as THREE from 'three/webgpu';
import type { AudioMix, ListenerState } from '../engine/audio/api';
import { idleCollapse } from '../engine/fx/collapse';
import { createInput } from '../engine/input';
import { createPipeline, type Pipeline } from '../engine/look';
import { pickTier, QUALITY, type Quality, type TierName } from '../engine/quality';
import type { Backend } from '../engine/renderer';
import { type Actions, type Command, noActions, type SceneId } from '../sim/actions';
import { createSim, destroySim } from '../sim/create';
import type { SimEvent } from '../sim/events';
import type { Zone } from '../sim/level/schema';
import { parseSave, toSave } from '../sim/save';
import { type Sim, STEP } from '../sim/sim';
import { step } from '../sim/step';
import { summarize } from '../sim/summary';
import { Enemy, Player, Position, PrevPosition, Run } from '../sim/traits';
import { CAMERA_NAMES, type CameraName, createCameraRig } from './camera';
import { type CollapseFrame, createCollapse } from './collapse';
import { createFlow } from './flow';
import { type BenchResult, type GameSnapshot, type Probe, stats } from './hooks';
import { createHud, createHudStore } from './hud';
import type { HudIntents, Settings } from './hud/state';
import { createHudSync } from './hudSync';
import type { GameModules, NarratorLine } from './modules';
import { clearProgress, storeSave, storeSettings, storeStory } from './storage';
import { echoBeat } from './story/table';
import { setPaintLift } from './view/level/paint/lift';
import type { FrameInfo, View, ViewContext } from './view/types';

/** Tuning of the loop and of screen feedback. Simulation rules live in src/sim. */
export const GAME = {
  /** Most simulation steps run in one rendered frame; more than this and time is dropped. */
  maxStepsPerFrame: 5,
  /** Seconds the simulation freezes on a heavy hit (off with reduced motion). */
  hitStop: { kill: 0.045, crit: 0.06, hurt: 0.05 },
  shake: { hit: 0.12, crit: 0.25, hurt: 0.4, explosion: 0.6, death: 0.18 },
  /** Seconds of fade when a level is swapped. */
  fade: 0.35,
  /** Seconds between automatic saves. */
  autosave: 12,
  /** Enemies awake within this many metres count toward the combat mix. */
  combatRange: 14,
  /** Share of interface decay that Friction alone can reach. */
  frictionDecay: 0.6,
} as const;

export interface GameOptions {
  canvas: HTMLCanvasElement;
  hudRoot: HTMLElement;
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  testMode: boolean;
  seed: number;
  scene: SceneId | null;
  settings: Settings;
  rawSave: unknown;
  modules: GameModules;
  showFps: boolean;
  /** Forces a quality tier (URL ?quality=), also in test mode. Used for gallery captures. */
  quality: TierName | null;
}

export interface Game {
  snapshot(): GameSnapshot;
  step(n: number): void;
  frame(): Promise<void>;
  setActions(a: Partial<Actions>): void;
  setCamera(name: string): Promise<void>;
  bench(frames: number): Promise<BenchResult>;
  probe(): Probe;
  dispose(): void;
}

const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

export async function createGame(opts: GameOptions): Promise<Game> {
  const { canvas, renderer, testMode, modules } = opts;
  let settings = opts.settings;
  const quality: Quality = opts.quality
    ? QUALITY[opts.quality]
    : pickTier(testMode, settings.quality, opts.backend === 'webgpu');

  /* ---------- simulation ---------- */
  const save = testMode ? null : parseSave(opts.rawSave);
  const sim: Sim = createSim({
    seed: save?.seed ?? opts.seed,
    scene: opts.scene ?? 'hub',
    ...(save ? { save } : {}),
  });

  /* ---------- rendering ---------- */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090c);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * quality.resolutionScale);
    renderer.setSize(w, h, false);
    rig.resize(w / Math.max(1, h));
  };
  resize();
  window.addEventListener('resize', resize);
  renderer.info.autoReset = false;

  const ctx: ViewContext = {
    renderer,
    scene,
    camera: rig.camera,
    quality,
    testMode,
    reducedMotion: settings.reducedMotion,
  };
  let views: View[] = [];
  let rebuilding = false;
  let fadeGoal = 0;

  /* ---------- flow, HUD, input ---------- */
  const flow = createFlow(testMode);
  const store = createHudStore();
  const pending: Command[] = [];
  const audio = modules.audio;
  const applyVolumes = () =>
    audio?.setVolumes({ master: settings.master, effects: settings.effects, ambience: settings.ambience });
  applyVolumes();

  const intents: HudIntents = {
    command: (cmd) => pending.push(cmd),
    flow(action) {
      if (action === 'start') {
        flow.send({ type: 'START' });
        void audio?.unlock();
      } else if (action === 'newTake') newTake();
      else if (action === 'pause') flow.send({ type: 'PAUSE' });
      else if (action === 'resume') flow.send({ type: 'RESUME' });
      else if (action === 'respawn') {
        pending.push({ type: 'respawn' });
        flow.send({ type: 'RESPAWN' });
      } else flow.send({ type: 'TITLE' });
    },
    openStation: (station) => store.setState({ openStation: station }),
    // STORY CONVERSATION: the panel's choice goes to the narrator; the next frame syncs the result.
    chooseStory: (index) => modules.narrator?.choose(index),
    toggleInventory: (open) => hud.toggleInventory(open),
    settings(patch) {
      settings = { ...settings, ...patch };
      ctx.reducedMotion = settings.reducedMotion;
      store.setState({ settings });
      applyVolumes();
      if (!testMode) void storeSettings(settings);
    },
    uiSound: (name) => audio?.ui(name),
  };
  store.setState({ settings, flow: flow.state });
  const hud = createHud(opts.hudRoot, store, intents);
  const input = createInput(canvas);
  const sync = createHudSync(new THREE.Vector3());

  /* ---------- per-frame state ---------- */
  const actions: Actions = noActions();
  const testActions: Partial<Actions> = {};
  const frameEvents: SimEvent[] = [];
  const focus = { x: sim.level.start.x, z: sim.level.start.z };
  const aim = { x: focus.x, z: focus.z };
  const latch = { dodge: false, interact: false };
  let accumulator = 0;
  let hitStop = 0;
  let pulse = 0;
  let flash = 0;
  let sinceSave = 0;
  let fps = 0;
  let disposed = false;
  let lastTime = performance.now();
  /** The Collapse (Act IV finale) and the tick it began on (test mode runs it on stepped time). */
  const collapse = createCollapse();
  let collapseTick = 0;
  /** STORY ECHO: the last echo beat of the Collapse that was spoken. */
  let lastEchoBeat = -1;
  /** STORY CARDS: a card line becomes a chapter title card, anything else a bark. */
  const say = (l: NarratorLine) =>
    l.card !== undefined ? sync.card(l.card, l.line) : sync.bark(l.speaker, l.line);
  /** Set while a new take wipes the save: nothing may write it back before the reload. */
  let wiping = false;
  rig.snap(focus.x, focus.z);

  const run = () => sim.world.get(Run);
  const tick = () => summarize(sim).tick;

  async function buildViews(): Promise<void> {
    rebuilding = true;
    for (const v of views) v.dispose();
    views = [];
    sync.reset();
    views = await Promise.all(modules.views.map((make) => make(ctx, sim)));
    audio?.setScene(sim.level.theme, sim.level.depth, sim.level.lights);
    const p = playerPosition(1);
    rig.snap(p.x, p.z);
    rebuilding = false;
    fadeGoal = 0;
  }

  function playerPosition(alpha: number): { x: number; z: number } {
    const e = sim.world.queryFirst(Player, Position);
    const p = e?.get(Position);
    if (!e || !p) return focus;
    const q = e.get(PrevPosition) ?? p;
    focus.x = q.x + (p.x - q.x) * alpha;
    focus.z = q.z + (p.z - q.z) * alpha;
    return focus;
  }

  /** Runs one simulation step and keeps its events for the next rendered frame. */
  function simStep(a: Actions): void {
    a.commands.push(...pending.splice(0));
    step(sim, a);
    for (const e of sim.events) {
      frameEvents.push(e);
      if (e.type === 'level') {
        fadeGoal = 1;
        pipeline.controls.fade = 1;
        void buildViews();
      } else if (e.type === 'collapse') startCollapse();
    }
    a.dodge = false;
    a.interact = false;
  }

  /** The `collapse` event: the sequence starts from wherever the camera is now. */
  function startCollapse(): void {
    if (collapse.active) return;
    const cam = rig.camera;
    collapseTick = tick();
    collapse.start(
      {
        from: { x: cam.position.x, y: cam.position.y, z: cam.position.z },
        target: rig.target(),
        fov: cam.fov,
        far: cam.far,
      },
      settings.reducedMotion,
    );
    store.setState({ openStation: null });
    hud.toggleInventory(false);
  }

  /** Seconds the Collapse moves on this frame: stepped time in test mode, the frame time otherwise. */
  function collapseFrame(dt: number): CollapseFrame | null {
    if (!collapse.active) return null;
    if (flow.state !== 'playing') return collapse.frame;
    return testMode ? collapse.seek((tick() - collapseTick) * STEP) : collapse.advance(dt);
  }

  /** [START NEW TAKE]: the run and the story start over. In test mode the page stays. */
  function newTake(): void {
    if (!testMode) {
      wiping = true;
      void clearProgress().then(() => location.reload());
      return;
    }
    collapse.reset();
    sync.reset();
    rig.setOverride(null);
    pipeline.controls.collapse = idleCollapse();
    pipeline.controls.fade = 0;
    audio?.collapse?.(null);
    pending.push({ type: 'travel', to: 'hub' });
    flow.send({ type: 'START' });
  }

  /** Interact next to a vendor opens its panel; anything else is left to the simulation. */
  function openNearStation(): boolean {
    const near = run()?.nearStation ?? '';
    if (near === '' || near === 'exit') return false;
    store.setState({ openStation: near });
    audio?.ui('open');
    for (const l of modules.narrator?.greet(sim, near) ?? []) say(l); // STORY CARDS
    return true;
  }

  function readInput(dt: number): void {
    const b = rig.basis();
    const fwd = (input.held('up') ? 1 : 0) - (input.held('down') ? 1 : 0);
    const side = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    actions.moveX = b.fx * fwd + b.rx * side;
    actions.moveZ = b.fz * fwd + b.rz * side;
    if (input.pointer.inside) rig.groundPoint(input.pointer.x, input.pointer.y, aim);
    actions.aimX = aim.x;
    actions.aimZ = aim.z;
    actions.attack = input.held('attack');
    if (input.pressed('dodge')) latch.dodge = true;
    if (input.moveClick) actions.moveTo = { x: aim.x, z: aim.z };
    if (fwd !== 0 || side !== 0) actions.moveTo = null;
    if (input.pressed('stim')) pending.push({ type: 'useStim' });
    if (input.pressed('interact') && !openNearStation()) latch.interact = true;
    const turn = (input.held('camRight') ? 1 : 0) - (input.held('camLeft') ? 1 : 0);
    if (turn !== 0) rig.rotate(turn * 1.9 * dt);
    if (input.orbitDrag !== 0) rig.rotate(-input.orbitDrag * 0.006);
    if (input.wheel !== 0) rig.zoom(input.wheel);
  }

  function feedback(events: readonly SimEvent[]): void {
    const calm = settings.reducedMotion;
    for (const e of events) {
      if (e.type === 'hit') {
        if (e.player) {
          if (!calm) rig.addShake(GAME.shake.hurt);
          flash = Math.max(flash, 0.22);
          pipeline.controls.flashColor.setHex(0xd1123f);
          pulse = Math.max(pulse, 0.6);
          if (!calm) hitStop = Math.max(hitStop, GAME.hitStop.hurt);
        } else {
          if (!calm) rig.addShake(e.crit ? GAME.shake.crit : GAME.shake.hit);
          if (e.crit) pulse = Math.max(pulse, 0.35);
          if (!calm && (e.killed || e.crit)) {
            hitStop = Math.max(hitStop, e.crit ? GAME.hitStop.crit : GAME.hitStop.kill);
          }
        }
      } else if (e.type === 'explosion') {
        if (!calm) rig.addShake(GAME.shake.explosion);
        flash = Math.max(flash, 0.18);
        pipeline.controls.flashColor.setHex(0xffb347);
      } else if (e.type === 'death' && !calm) rig.addShake(GAME.shake.death);
    }
  }

  function mixFor(p: { x: number; z: number }): AudioMix {
    const r = run();
    const zones: Partial<Record<Zone, number>> = {};
    const cx = Math.floor(p.x);
    const cz = Math.floor(p.z);
    const room = sim.level.rooms.find((m) => cx >= m.x && cx < m.x + m.w && cz >= m.y && cz < m.y + m.h);
    if (room) zones[room.zone] = 1;
    let awake = 0;
    const range2 = GAME.combatRange ** 2;
    sim.world.query(Enemy, Position).forEach((e) => {
      const E = e.get(Enemy);
      const q = e.get(Position);
      if (E?.awake && q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < range2) awake++;
    });
    return {
      zones,
      combat: Math.min(1, awake / 8),
      compliance: (r?.compliance ?? 0) / 100,
      friction: (r?.friction ?? 0) / 100,
      menu: hud.capturesInput() || flow.state !== 'playing',
    };
  }

  /** Render sync, HUD copy and one draw. `dt` is seconds since the last rendered frame. */
  function present(alpha: number, dt: number): void {
    const t = tick();
    const p = playerPosition(alpha);
    const time = Math.max(0, (t - 1 + alpha) / 60);
    const events = frameEvents.splice(0);
    feedback(events);
    const cf = collapseFrame(dt);

    const playing = flow.state === 'playing';
    if (cf) rig.setOverride(cf.camera ?? null);
    rig.update(p, playing && !hud.capturesInput() ? aim : null, dt, time);
    const frame: FrameInfo = { tick: t, alpha, time, dt, focus: p, azimuth: rig.azimuth };
    if (!rebuilding) for (const v of views) v.update(sim, events, frame);

    const r = run();
    const friction = (r?.friction ?? 0) / 100;
    const decay = Math.min(1, friction * GAME.frictionDecay + (modules.narrator?.decay() ?? 0));
    pulse = Math.max(0, pulse - dt * 2.5);
    flash = Math.max(0, flash - dt * 1.8);
    const c = pipeline.controls;
    c.shift = Math.min(1, pulse + friction * 0.25);
    c.flash = flash;
    c.fade += (fadeGoal - c.fade) * Math.min(1, dt / GAME.fade);
    c.focus = rig.camera.position.distanceTo(new THREE.Vector3(p.x, 0.9, p.z));
    if (cf) {
      // The Collapse owns the lens: no hit feedback, its own split, fade and blackout.
      c.shift = 0;
      c.flash = 0;
      c.fade = cf.fade;
      c.collapse = cf.post;
    }
    setPaintLift(cf ? cf.post.lift : 0); // story-four-acts 6.8: the paint lifts off the floor

    const listener: ListenerState = { x: p.x, z: p.z, azimuth: rig.azimuth, tick: t };
    if (audio) {
      audio.handle(events, listener);
      audio.update(listener, mixFor(p), dt);
      audio.collapse?.(cf ? cf.audio : null);
    }
    const lines = modules.narrator?.update(sim, events) ?? [];
    for (const l of lines) say(l); // STORY CARDS
    // STORY ECHO: one line of the Collapse chorus per beat (the audio layer reads the same beats).
    if (cf) {
      const beat = echoBeat(cf.t);
      if (beat > lastEchoBeat) {
        lastEchoBeat = beat;
        for (const l of modules.narrator?.echo?.() ?? []) sync.echo(l.speaker, l.line);
      }
    } else lastEchoBeat = -1;
    sync.setConversation(modules.narrator?.conversation() ?? null); // STORY CONVERSATION

    const patch = sync.build(
      sim,
      events,
      rig,
      p,
      { w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight },
      dt,
    );
    if (r?.flow === 'dead' && flow.state !== 'dead' && !cf) flow.send({ type: 'DIED' });
    // After the black hold: straight to the empty title.
    if (cf?.phase === 'done' && flow.state !== 'title') flow.send({ type: 'TITLE' });
    if (r && r.scene !== 'hub' && store.getState().openStation) patch.openStation = null;
    store.setState({
      ...patch,
      flow: flow.state,
      decay,
      fps: opts.showFps ? fps : 0,
      collapse: cf?.hud ?? 'none',
      finaleOpen: modules.narrator?.finaleOpen?.() ?? false,
    });

    // One frame is several passes (shadows, scene, post); count them all.
    renderer.info.reset();
    pipeline.render();
  }

  /* ---------- real-time loop ---------- */
  function loop(now: number): void {
    if (disposed) return;
    const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
    if (input.gesture && audio && !audio.unlocked && flow.state !== 'title') void audio.unlock();

    const playing = flow.state === 'playing' && !rebuilding;
    if (playing) {
      if (collapse.active) {
        // The Collapse takes the controls away: K-04 stands still in the water.
        actions.moveX = actions.moveZ = 0;
        actions.attack = false;
        actions.moveTo = null;
      } else if (!hud.capturesInput()) {
        readInput(dt);
        if (input.pressed('inventory')) hud.toggleInventory();
      } else {
        actions.moveX = actions.moveZ = 0;
        actions.attack = false;
        if (input.pressed('inventory')) hud.toggleInventory();
      }
      if (hitStop > 0) hitStop -= dt;
      else accumulator += dt;
      let n = 0;
      while (accumulator >= STEP && n < GAME.maxStepsPerFrame) {
        actions.dodge = latch.dodge;
        actions.interact = latch.interact;
        latch.dodge = latch.interact = false;
        simStep(actions);
        accumulator -= STEP;
        n++;
      }
      if (accumulator > STEP * GAME.maxStepsPerFrame) accumulator = 0;
      sinceSave += dt;
      if (sinceSave > GAME.autosave) persist();
    } else if (flow.state === 'dead' && pending.length > 0) {
      simStep(noActions());
    }
    input.endFrame();
    present(playing ? accumulator / STEP : 1, dt);
    requestAnimationFrame(loop);
  }

  function persist(): void {
    sinceSave = 0;
    if (testMode || wiping) return;
    void storeSave(toSave(sim));
    const story = modules.narrator?.save();
    if (story) void storeStory(story);
  }
  const onHide = () => {
    if (document.visibilityState === 'hidden') {
      persist();
      if (flow.state === 'playing' && !testMode) flow.send({ type: 'PAUSE' });
    }
    // The context sleeps only while the tab is hidden, so menus keep their sounds.
    audio?.setPaused(document.visibilityState === 'hidden');
  };
  document.addEventListener('visibilitychange', onHide);

  /* ---------- start ---------- */
  await buildViews();
  present(1, STEP);
  if (!testMode) requestAnimationFrame(loop);

  /* ---------- test hooks ---------- */
  const heldActions = (): Actions => {
    const a = noActions();
    Object.assign(a, testActions, { commands: [...(testActions.commands ?? [])] });
    if (a.interact && openNearStation()) a.interact = false;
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
    while (rebuilding) await raf();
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
      for (let i = 0; i < n; i++) simStep(heldActions());
    },
    async frame() {
      simStep(heldActions());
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
      rig.setNamed(name as CameraName, playerPosition(1));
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
        simStep(heldActions());
        present(1, STEP);
        const t1 = performance.now();
        cpu.push(t1 - t0);
        frame.push(t1 - last);
        last = t1;
      }
      return {
        cpuMs: stats(cpu),
        frameMs: stats(frame),
        drawCalls: renderer.info.render.drawCalls,
        triangles: renderer.info.render.triangles,
      };
    },
    probe() {
      const p = playerPosition(1);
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
        collapse: collapse.frame ? { phase: collapse.frame.phase, t: collapse.frame.t } : null,
      };
    },
    dispose() {
      disposed = true;
      persist();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onHide);
      for (const v of views) v.dispose();
      input.dispose();
      hud.dispose();
      audio?.dispose();
      destroySim(sim);
    },
  };
}
