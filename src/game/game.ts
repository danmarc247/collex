import * as THREE from 'three/webgpu';
import { createAdaptiveResolution } from '../engine/adaptiveResolution';
import type { AudioMix, ListenerState } from '../engine/audio/api';
import {
  createMusicHookController,
  type MusicHookController,
  type MusicLoopDriver,
  type MusicState,
  type MusicStateTransition,
  resolveMusicState,
} from '../engine/audio/musicHook';
import { gameBus } from '../engine/bus';
import { createInput, mergeBindings } from '../engine/input';
import { bindInspectorToggle } from '../engine/inspectorToggle';
import { createPipeline, type Pipeline } from '../engine/look';
import { installBvh } from '../engine/physics/bvh';
import { basePixelRatio, pickTier, type Quality, type TierName } from '../engine/quality';
import type { Backend } from '../engine/renderer';
import { revealForWarmup } from '../engine/warmup';
import { type Actions, type Command, noActions, type SceneId } from '../sim/actions';
import { type AutoplayBotState, createAutoplayBotState, stepAutoplayBot } from '../sim/ai/autoplayBot';
import type { Sector2ZoneIdContract, Sector3ZoneIdContract } from '../sim/content/contracts';
import { getSectorModule, getZoneModule, listSectorModules } from '../sim/content/registry';
import { createSim, destroySim } from '../sim/create';
import { describeDebugCommand } from '../sim/debugSandbox';
import type { SimEvent } from '../sim/events';
import { worldToHex } from '../sim/hex';
import type { StationKind, Zone } from '../sim/level';
import { parseSave, toSave } from '../sim/save';
import { type Sim, STEP } from '../sim/sim';
import { deployToSector, step } from '../sim/step';
import { summarize } from '../sim/summary';
import { setActiveChassisProfile } from '../sim/systems/chassisProfiles';
import {
  authorizeSector3Outpost3,
  completePrologueHubBriefing,
  deployPrologueZone0,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  getPrologueHudState,
  getSector2HudSnapshot,
  getSector3HudSnapshot,
  type PrologueHudState,
  type Sector2HudSnapshot,
  type Sector3HudSnapshot,
  travelToSectorHub,
} from '../sim/systems/flow';
import { MANUAL_GEAR_PICKUP_RADIUS } from '../sim/systems/loot';
import { createPrologueState } from '../sim/systems/prologueOnboarding';
import { PROVING_MODES, type ProvingMode } from '../sim/systems/provingBay';
import type { Sector1ZoneId } from '../sim/systems/sectorProgress';
import {
  type BossPhase,
  createZoneTensionInput,
  createZoneTensionState,
  type MutableZoneTensionInput,
  type MutableZoneTensionState,
  sampleLiveZoneTension,
  type TensionBand,
  type ZoneBossState,
  type ZoneTensionAudioHints,
  type ZoneTensionVisualHints,
} from '../sim/systems/zoneTension';
import { Drop, Enemy, Facing, Player, Position, PrevPosition, Run } from '../sim/traits';
import { WEAPONS } from '../sim/tuning';
import { isGalleryZoneId } from '../sim/zones/galleryArena';
import { CAMERA_NAMES, type CameraName, createCameraRig } from './camera';
import {
  createCharacterSession,
  persistCharacter,
  reloadAndStart,
  type StartRequest,
  takeStartRequest,
} from './characterSession';
import { createCollapseController, shouldPauseGameAudio } from './collapse';
import { buildSector1GateState } from './contracts/sector1Gate';
import { deployPastPrologue } from './deployPastPrologue';
import { createCollapseTrigger } from './endingWatch';
import { createFlashLimiter } from './flashLimiter';
import { createFlow } from './flow';
import { type BenchResult, type GameSnapshot, type Probe, stats } from './hooks';
import { createHud, createHudStore } from './hud';
import {
  AUTOPLAY_QUERY_EVENT,
  AUTOPLAY_TOGGLE_EVENT,
  type AutoplayTelemetrySnapshot,
  dispatchAutoplayState,
} from './hud/debug/autoplayBridge';
import { createHubInteractionRouter } from './hud/hubInteractionRouter';
import { createHubShortcutRegistry, type HubShortcutTarget } from './hud/hubShortcuts';
import { createOrbitalTransitionOverlay } from './hud/orbitalTransitionOverlay';
import { applyReducedMotionAttr, applyUiSkin } from './hud/skinRegistry';
import type { HudIntents, Settings } from './hud/state';
import { createStatsOverlay } from './hud/statsOverlay';
import { createZonePreloadOverlay } from './hud/zonePreloadOverlay';
import { createHudSync } from './hudSync';
import type { GameModules, ViewFactory } from './modules';
import { createPlaceDownloads } from './placeDownloads';
import { getActiveSlot, loadRoster } from './rosterStorage';
import { createSkillLatch } from './skillLatch';
import { storeSettings } from './storage';
import { type CursorMode, createGroundCursor } from './view/cursor';
import { createQuarksFx } from './view/fx/quarks';
import { createTitleSculpture } from './view/titleSculpture';
import type { FrameInfo, View, ViewContext } from './view/types';
import { TerminalInteractionController } from './worldUi';

/** Tuning of the loop and of screen feedback. Simulation rules live in src/sim. */
export const GAME = {
  /** Most simulation steps run in one rendered frame; more than this and time is dropped. */
  maxStepsPerFrame: 3,
  /** Seconds the simulation freezes on a heavy hit (off with reduced motion). */
  hitStop: { kill: 0, crit: 0.02, hurt: 0.025 },
  shake: { hit: 0.08, crit: 0.18, hurt: 0.28, explosion: 0.45, death: 0.14 },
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
  /** Loads and stores the character. Off in test mode unless ?save=1. Default: the opposite of testMode. */
  useSaves?: boolean;
  seed: number;
  scene: SceneId | null;
  /** Start depth from the URL (?depth=): stacks floor or hub sector. Null: stacks floor 1, hub by progress. */
  depth?: number | null;
  /** Optional zone or tileset override from URL (?zone= or ?tileset=). */
  zone?: string | null;
  settings: Settings;
  rawSave: unknown;
  modules: GameModules;
  showFps: boolean;
  /** Forces a quality tier (URL ?quality=), also in test mode. Used for gallery captures. */
  quality: TierName | null;
  /** Starts the Act IV Collapse Sequence immediately (URL ?collapse=1). */
  collapsePreview?: boolean;
  /** Feature flag enabling experimental Entropy narrative interference on world-space terminals (?worldUiNarrative=1). */
  worldUiNarrative?: boolean;
  /** Optional pluggable adaptive music loop driver (defaults to silent no-op). */
  musicDriver?: MusicLoopDriver | null;
  /** The frame loop or a level change failed and the game cannot go on. */
  onFatal(reason: unknown): void;
}

export interface ZoneTensionTelemetry {
  readonly tension: number;
  readonly band: TensionBand;
  readonly musicState: MusicState;
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly clearanceRatio: number;
  readonly remainingHostiles: number;
  readonly awakeEnemies: number;
  readonly bossState: ZoneBossState;
  readonly bossPhase: BossPhase;
  readonly climaxVfxActive: boolean;
  readonly climaxVfxTriggerCount: number;
  readonly visualHints: ZoneTensionVisualHints;
  readonly audioHints: ZoneTensionAudioHints;
  readonly musicTransitions: readonly MusicStateTransition[];
}

export interface Game {
  snapshot(): GameSnapshot;
  step(n: number): void;
  frame(): Promise<void>;
  setActions(a: Partial<Actions>): void;
  setCamera(name: string): Promise<void>;
  bench(frames: number): Promise<BenchResult>;
  probe(): Probe;
  /** Stores the character now, like an autosave. */
  save(): Promise<void>;
  /** Read-only debug/telemetry snapshot of live Zone Tension, Boss Climax VFX, and music state. */
  zoneTension(): ZoneTensionTelemetry;
  /** Deploys into a Sector 1, Sector 2, or Sector 3 zone (routing Sector II/III tilesets through `deploySector2Zone` / `deploySector3Zone`). */
  deployZone(zoneId: Sector1ZoneId | Sector2ZoneIdContract | Sector3ZoneIdContract): boolean;
  /** Read-only live Prologue onboarding state and HUD prompt. */
  prologueState(): PrologueHudState;
  /** Read-only live Sector 2 zone progression and floor descent snapshot. */
  sector2State(): Sector2HudSnapshot;
  /** Read-only live Sector 3 zone progression and floor descent snapshot. */
  sector3State(): Sector3HudSnapshot;
  /** Attaches or swaps an owner-supplied adaptive music loop driver without touching sim state. */
  setMusicDriver(driver?: MusicLoopDriver | null): void;
  /** Hot-swaps view modules in-place without restarting the simulation (Vite HMR). */
  hotSwapViews(next: ViewFactory[]): Promise<void>;
  dispose(): void;
}

const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

export async function createGame(opts: GameOptions): Promise<Game> {
  const { canvas, renderer, testMode, modules } = opts;
  let settings = opts.settings;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const quality: Quality = pickTier(
    testMode,
    settings.quality,
    { backend: opts.backend, memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency },
    opts.quality,
  );

  /* ---------- simulation ---------- */
  const useSaves = opts.useSaves ?? !testMode;
  const save = useSaves ? parseSave(opts.rawSave) : null;
  const transitionSeed = save?.seed ?? opts.seed;
  const sim: Sim = createSim({
    seed: transitionSeed,
    scene: opts.scene ?? 'hub',
    skipPrologue: testMode || Boolean(save),
    ...(opts.depth != null ? { depth: opts.depth } : {}),
    ...(save ? { save } : {}),
  });
  const session = createCharacterSession({ hasSave: save !== null });
  if (testMode && useSaves) session.begin();
  if (!testMode) {
    const slot = getActiveSlot(loadRoster());
    if (slot && !save) setActiveChassisProfile(sim, slot.chassisProfile);
    if (slot && save) {
      const { level, sectorsCleared } = save.run;
      session.recordProgress({ unitLevel: level, sectorClearedCount: sectorsCleared });
    }
  }
  /** False when the page reloads instead, because the title screen's character is not the loaded one. */
  const beginSession = (request: StartRequest): boolean => {
    if (testMode) return true;
    if (flow.state === 'title' && session.plan() === 'reload') {
      persist();
      reloadAndStart(request);
      return false;
    }
    session.begin();
    return true;
  };
  if (
    sim.level.theme === 'foundry' &&
    (opts.zone === 'sodium_lightbox' || opts.zone === 'ferrofluid_forge' || opts.zone === 'amber_dew')
  ) {
    sim.level.zoneId = opts.zone;
    sim.level.tilesetId = opts.zone;
    if (sim.act2Hazards) {
      sim.act2Hazards.zoneId = opts.zone;
    }
  }

  // Dev and test builds can jump straight into a gallery zone, through the normal deployment.
  if ((testMode || import.meta.env.DEV) && isGalleryZoneId(opts.zone)) {
    // A player this far in is past the tutorial, so a fresh save must not start it here.
    sim.prologue = createPrologueState({ skipPrologue: true });
    authorizeSector3Outpost3(sim);
    deploySector3Zone(sim, opts.zone, { ignoreZoneLocks: true });
  }

  /* ---------- rendering ---------- */
  installBvh();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090c);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, quality);
  // The one place that sets the pixel ratio: the tier's capped base times the adaptive scale.
  // The adaptive scale runs in the real-time loop only; test mode stays at 1.
  const adaptive = createAdaptiveResolution({
    budgetMs: quality.frameBudgetMs,
    overFactor: 1.1,
    overSeconds: 0.65,
    down: 0.85,
  });
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const base = basePixelRatio(quality, window.devicePixelRatio, w, h);
    renderer.setPixelRatio(base * (testMode ? 1 : adaptive.scale));
    renderer.setSize(w, h, false);
    rig.resize(w / Math.max(1, h));
  };
  resize();
  window.addEventListener('resize', resize);
  const onVfxPreview = (ev: Event) => {
    const detail = (ev as CustomEvent<{ id?: string; category?: string }>).detail;
    if (detail?.category === 'orbital_glitch' && detail.id) {
      orbitalTransition?.play({ variantId: detail.id, label: `VFX // ${detail.id.toUpperCase()}` });
    } else if (detail?.id === 'zone_tension_climax') {
      triggerZoneTensionClimaxVfx(focus.x, focus.z);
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
    reducedMotion: settings.reducedMotion,
    reduceFlashing: settings.reduceFlashing,
    combatText: settings.combatText,
  };
  let views: View[] = [];
  const placeDownloads = testMode
    ? null
    : createPlaceDownloads(modules.placeFiles, quality.tier, { base: import.meta.env.BASE_URL });
  let rebuilding = false;
  let levelBuilt = false;
  /** The scene is being compiled with everything revealed: draw nothing. */
  let warming = false;
  let inManagedTransition = false;
  let fadeGoal = 0;

  /* ---------- flow, HUD, input ---------- */
  const flow = createFlow(testMode);
  const store = createHudStore();
  const pending: Command[] = [];
  const audio = modules.audio;
  let musicHookRef: MusicHookController | null = null;
  const applyVolumes = () => {
    const gainScale = settings.muted ? 0 : 1;
    audio?.setVolumes({
      master: settings.master * gainScale,
      effects: settings.effects,
      ambience: settings.ambience,
    });
    const musicDriver = musicHookRef?.getDriver() as { setVolume?: (v: number) => void } | undefined;
    musicDriver?.setVolume?.(settings.muted ? 0 : settings.master * settings.music);
  };
  applyUiSkin(settings.uiSkin);
  applyReducedMotionAttr(settings.reducedMotion);
  applyVolumes();

  const intents: HudIntents = {
    command: (cmd) => pending.push(cmd),
    flow(action) {
      if (action === 'start' || action === 'deploy') {
        const wasTitle = flow.state === 'title';
        if (!beginSession(action)) return;
        if (action === 'deploy' && wasTitle && sim.prologue && !sim.prologue.prologueCompleted) {
          void transitionWithPreload('SECTOR I // CORRODED NOIR', () => deployPastPrologue(sim));
        } else if (action === 'deploy' && run()?.scene === 'hub') {
          if (run()?.depth === 2) {
            void transitionWithPreload('SECTOR III // BLOOM GALLERY', () => {
              const deployedS3 = deploySector3Zone(sim, 'bloom_gallery');
              if (!deployedS3.ok) {
                deployToSector(sim, 'foundry');
              }
            });
          } else if (run()?.depth === 1) {
            void transitionWithPreload('SECTOR II // SODIUM LIGHTBOX', () => {
              const deployedS2 = deploySector2Zone(sim, 'sodium_lightbox');
              if (!deployedS2.ok) {
                deployToSector(sim, 'foundry');
              }
            });
          } else {
            const { zones, suggestedZoneId } = buildSector1GateState(sim);
            const label = zones.find((z) => z.id === suggestedZoneId)?.label ?? 'TENEMENT';
            void transitionWithPreload(`SECTOR I // ${label}`, () => {
              if (!deploySector1Zone(sim, suggestedZoneId).ok) deployToSector(sim, 'tenement');
            });
          }
        } else if (wasTitle && levelBuilt && run()?.scene === 'hub') {
          orbitalTransition?.play({ seed: transitionSeed, label: transitionLabel('hub', run()?.depth ?? 0) });
        }
        flow.send({ type: 'START' });
        void audio?.unlock();
      } else if (action === 'pause') flow.send({ type: 'PAUSE' });
      else if (action === 'resume') flow.send({ type: 'RESUME' });
      else if (action === 'respawn') {
        pending.push({ type: 'respawn' });
        flow.send({ type: 'RESPAWN' });
      } else {
        persist();
        flow.send({ type: 'TITLE' });
      }
    },
    openStation: (station) => {
      if (station === null) shortcutOpenedStation = null;
      store.setState({ openStation: station });
    },
    toggleInventory: (open) => hud.toggleInventory(open),
    settings(patch) {
      const normalizedPatch = { ...patch };
      if (normalizedPatch.hudScale !== undefined && normalizedPatch.textScale === undefined) {
        normalizedPatch.textScale = normalizedPatch.hudScale;
      } else if (normalizedPatch.textScale !== undefined && normalizedPatch.hudScale === undefined) {
        normalizedPatch.hudScale = Math.max(0.85, Math.min(1.25, normalizedPatch.textScale));
      }
      settings = { ...settings, ...normalizedPatch };
      ctx.reducedMotion = settings.reducedMotion;
      ctx.reduceFlashing = settings.reduceFlashing;
      ctx.combatText = settings.combatText;
      applyUiSkin(settings.uiSkin);
      applyReducedMotionAttr(settings.reducedMotion);
      if ('keybinds' in normalizedPatch) {
        input.setBindings(mergeBindings(settings.keybinds));
      }
      store.setState({ settings });
      orbitalTransition?.setEnabled(!settings.reduceFlashing);
      if (settings.reducedMotion) orbitalTransition?.stop();
      applyVolumes();
      if (!testMode) void storeSettings(settings);
    },
    uiSound: (name) => audio?.ui(name),
    chooseStory: (index) => {
      modules.narrator?.choose?.(index);
      const deltas = (
        modules.narrator as {
          consumeFactionDeltas?: () => { complianceDelta: number; frictionDelta: number };
        } | null
      )?.consumeFactionDeltas?.();
      if (deltas && (deltas.complianceDelta !== 0 || deltas.frictionDelta !== 0)) {
        pending.push({
          type: 'meters',
          complianceDelta: deltas.complianceDelta,
          frictionDelta: deltas.frictionDelta,
        });
      }
    },
    newTake: () => {
      if (!testMode) location.reload();
    },
    activateSkill: (slot) => {
      if (flow.state === 'playing' && !rebuilding && !isUiCaptured()) skills.click(slot);
    },
    pickupDrop: (dropEntityId, worldX, worldZ) => {
      let tx = worldX;
      let tz = worldZ;
      if (tx === undefined || tz === undefined) {
        sim.world.query(Drop, Position).forEach((e) => {
          if ((e as number) === dropEntityId) {
            const p = e.get(Position);
            if (p) {
              tx = p.x;
              tz = p.z;
            }
          }
        });
      }
      if (tx !== undefined && tz !== undefined) {
        const dist = Math.hypot(tx - focus.x, tz - focus.z);
        if (dist <= MANUAL_GEAR_PICKUP_RADIUS) {
          pendingDropClick = null;
          pending.push({ type: 'pickup_item', dropEntityId });
        } else {
          pendingDropClick = { entityId: dropEntityId, x: tx, z: tz };
          pendingStationClick = null;
          actions.moveTo = { x: tx, z: tz };
        }
      } else {
        pending.push({ type: 'pickup_item', dropEntityId });
      }
    },
    startPrologue: () => {
      const hadProgress = session.hasProgress();
      if (!beginSession('prologue')) return;
      // Only a character without any progress gets the tutorial; everyone else continues.
      if (hadProgress && !testMode) {
        intents.flow('start');
        return;
      }
      orbitalTransition?.stop();
      flow.send({ type: 'START' });
      void audio?.unlock();
      void transitionWithPreload('SECTOR I // ZONE 0 PROLOGUE', () => {
        deployPrologueZone0(sim);
      });
    },
    skipPrologue: () => {
      sim.prologue = createPrologueState({ skipPrologue: true });
      if (run()?.scene !== 'hub') {
        void transitionWithPreload('OUTPOST-04 // HUB', () => {
          travelToSectorHub(sim, 'projection_sanctuary');
        });
      } else persist();
    },
    debugAction: (action) => {
      if (action.type === 'toggle_god') {
        godMode = !godMode;
        pending.push({ type: 'god_mode', on: godMode });
        return `God Mode ${godMode ? 'ENABLED' : 'DISABLED'}`;
      }
      if (action.type === 'toggle_stats') {
        const on = statsOverlay.toggle();
        return `Stats-GL Overlay ${on ? 'SHOWN' : 'HIDDEN'}`;
      }
      if (action.type === 'trigger_collapse') {
        if (flow.state === 'title') flow.send({ type: 'START' });
        collapse.start();
        return 'Triggered Collapse Sequence';
      }
      if (action.type === 'trigger_flyby') {
        const p = playerPosition(1);
        rig.startFlyby(p.x, p.z);
        return 'Triggered Zone Entry Architectural Fly-By';
      }
      if (action.type === 'set_decay') {
        decayOverride = action.value;
        return action.value === null
          ? 'UI Decay restored to automatic'
          : `UI Decay forced to ${Math.round(action.value * 100)}%`;
      }
      // Sandbox actions are sim commands: queued here, applied inside the next step().
      const msg = describeDebugCommand(sim, action);
      pending.push(action);
      // The level event of that step fades and rebuilds the views (see simStep).
      if (action.type === 'deploy_scene' && flow.state === 'title') flow.send({ type: 'START' });
      return msg;
    },
  };
  store.setState({ settings, flow: flow.state });
  const hud = createHud(opts.hudRoot, store, intents);
  let worldTerminal: TerminalInteractionController | null = null;
  const isUiCaptured = () => hud.capturesInput() || (worldTerminal?.isCaptured() ?? false);
  const onWorldTerminalKeyDown = (ev: KeyboardEvent): void => {
    if (!worldTerminal?.isCaptured()) return;
    if (worldTerminal.handleKeyDown(ev.code)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };
  window.addEventListener('keydown', onWorldTerminalKeyDown, true);
  const input = createInput(canvas, mergeBindings(settings.keybinds), {
    capture: () => worldTerminal?.isCaptured() ?? false,
  });
  const sync = createHudSync(new THREE.Vector3(), {
    getEnemyNameplatesEnabled: () => settings.enemyNameplates !== false,
  });
  const cursor = createGroundCursor(scene);
  const titleSculpture = createTitleSculpture(scene);
  const statsOverlay = createStatsOverlay(renderer, !testMode);
  const orbitalTransition = testMode ? null : createOrbitalTransitionOverlay();
  orbitalTransition?.setEnabled(!settings.reduceFlashing);
  const zonePreload = createZonePreloadOverlay(!testMode);
  const quarksFx = createQuarksFx(scene);
  const offBurst = gameBus.on('combat:burst', (b) => quarksFx.burst(b.x, b.y, b.z, b.color, b.count));
  const offStats = gameBus.on('stats:toggle', () => statsOverlay.toggle());
  const offInspector = bindInspectorToggle(renderer, !testMode);
  const focusVec = new THREE.Vector3();
  const collapse = createCollapseController({
    onEnter: () => {
      audio?.setPaused(true);
    },
  });
  const collapseTrigger = createCollapseTrigger();
  if (opts.collapsePreview) {
    flow.send({ type: 'START' });
    collapse.start();
  }

  /* ---------- per-frame state ---------- */
  const actions: Actions = noActions();
  const testActions: Partial<Actions> = {};
  let frameEvents: SimEvent[] = [];
  let eventsBuf: SimEvent[] = [];
  const focus = { x: sim.level.start.x, z: sim.level.start.z };
  const aim = { x: focus.x, z: focus.z };
  const latch = { dodge: false, interact: false };
  const skills = createSkillLatch();
  const heroPose = () => {
    const e = sim.world.queryFirst(Player, Position, Facing);
    const p = e?.get(Position);
    const f = e?.get(Facing);
    return p && f ? { x: p.x, z: p.z, angle: f.angle } : null;
  };
  let cursorMode: CursorMode = 'hidden';
  const cursorPos = { x: focus.x, z: focus.z };
  let pendingStationClick: { x: number; z: number } | null = null;
  let pendingDropClick: { entityId: number; x: number; z: number } | null = null;
  const frameInfo: FrameInfo = { tick: 0, alpha: 1, time: 0, dt: STEP, focus, azimuth: 0 };
  const listenerState: ListenerState = { x: 0, z: 0, azimuth: 0, tick: 0, reduceFlashing: false };
  const viewportSize = { w: 0, h: 0 };
  const titleBg = new THREE.Color(0x000000);
  const mixZones: Partial<Record<Zone, number>> = {};
  const mixResult: AudioMix = { zones: mixZones, combat: 0, compliance: 0, friction: 0, menu: false };
  let cachedLevelGroup: THREE.Object3D | null = null;
  let accumulator = 0;
  let hitStop = 0;
  const screenFlash = createFlashLimiter();
  let sinceSave = 0;
  let fps = 0;
  let disposed = false;
  /** Mirror of the sim's god mode for the console toggle; the sim applies it in step(). */
  let godMode = false;
  let autoplayEnabled = false;
  let autoplayBot: AutoplayBotState = createAutoplayBotState();
  let lastAutoplaySig = '';

  const emitAutoplayState = (force = false): void => {
    const detail: AutoplayTelemetrySnapshot = {
      enabled: autoplayEnabled,
      mode: autoplayBot.mode,
      targetLabel: autoplayBot.target?.label ?? 'NONE',
      targetX: autoplayBot.target?.x ?? null,
      targetZ: autoplayBot.target?.z ?? null,
      kills: autoplayBot.kills,
      pickups: autoplayBot.pickups,
      stallTicks: autoplayBot.stallTicks,
    };
    const sig = `${detail.enabled}|${detail.mode}|${detail.targetLabel}|${detail.kills}|${detail.pickups}|${Math.floor(detail.stallTicks / 10)}`;
    if (!force && sig === lastAutoplaySig) return;
    lastAutoplaySig = sig;
    dispatchAutoplayState(detail);
  };

  const setAutoplayEnabled = (next: boolean): void => {
    if (autoplayEnabled === next) {
      emitAutoplayState(true);
      return;
    }
    autoplayEnabled = next;
    if (autoplayEnabled) {
      autoplayBot = createAutoplayBotState();
      if (flow.state === 'title') flow.send({ type: 'START' });
    } else {
      // Immediately clear bot-driven actions so manual control resumes cleanly.
      actions.moveX = 0;
      actions.moveZ = 0;
      actions.attack = false;
      actions.dodge = false;
      actions.interact = false;
      actions.skill1 = false;
      actions.skill2 = false;
      actions.skill3 = false;
      actions.skill4 = false;
      actions.moveTo = null;
      latch.dodge = false;
      latch.interact = false;
      skills.clear();
    }
    emitAutoplayState(true);
  };

  const onAutoplayToggle = (ev: Event): void => {
    const detail = (ev as CustomEvent<{ enabled?: boolean } | undefined>).detail;
    const next = typeof detail?.enabled === 'boolean' ? detail.enabled : !autoplayEnabled;
    setAutoplayEnabled(next);
  };
  const onAutoplayQuery = (): void => {
    emitAutoplayState(true);
  };
  window.addEventListener(AUTOPLAY_TOGGLE_EVENT, onAutoplayToggle);
  window.addEventListener(AUTOPLAY_QUERY_EVENT, onAutoplayQuery);
  let decayOverride: number | null = null;
  let lastTime = performance.now();
  let shortcutOpenedStation: StationKind | null = null;
  let activeProvingMode: ProvingMode = sim.provingBay?.mode ?? 'single_standin';
  const seenBeatIds = new Set<string>(save?.seenBeatIds ?? []);
  const clearedZones = new Set<string>(save?.sectorProgress?.clearedZones ?? []);
  for (const mod of listSectorModules()) {
    for (const zId of mod.getHudSummary(sim).clearedZones) {
      clearedZones.add(zId);
    }
  }
  const tensionInput: MutableZoneTensionInput = createZoneTensionInput();
  const tensionState: MutableZoneTensionState = createZoneTensionState();
  const musicHook: MusicHookController = createMusicHookController(opts.musicDriver ?? null);
  musicHookRef = musicHook;
  applyVolumes();
  const musicIntensityBuf: {
    band: TensionBand;
    tension: number;
    floorIndex: number;
    totalFloors: number;
    bossActive: boolean;
    bossPhase: BossPhase;
    musicState: MusicState;
  } = {
    band: 'recon',
    tension: 0,
    floorIndex: 1,
    totalFloors: 1,
    bossActive: false,
    bossPhase: 1,
    musicState: 'ambient',
  };
  let lastMusicBand: TensionBand | null = null;
  let lastMusicTension = -1;
  let lastMusicFloor = -1;
  let lastMusicTotalFloors = -1;
  let lastMusicBossActive = false;
  let lastMusicBossPhase: BossPhase = 1;
  let lastMusicState: MusicState | null = null;
  const CLIMAX_VFX_DURATION = 1.35;
  let climaxVfxTimer = 0;
  let climaxVfxTriggerCount = 0;
  let prevTensionBand: TensionBand = 'recon';
  let prevTensionBossPhase: BossPhase = 1;
  let lastFogRef: THREE.FogExp2 | null = null;
  let baseFogDensity = 0;
  const bossBurstPos = { x: focus.x, z: focus.z };
  rig.snap(focus.x, focus.z);

  const run = () => sim.world.get(Run);
  const tick = () => summarize(sim).tick;
  const transitionLabel = (sceneId: SceneId, depth = 0): string => {
    if (sceneId === 'hub') {
      if (depth === 1) return 'OUTPOST II // SODIUM SANCTUARY';
      if (depth === 2) return 'OUTPOST III // GALLERY';
      if (depth === 3) return 'OUTPOST IV // ENGINE';
      if (depth === 4) return 'OUTPOST V // ARCHIVE';
      return 'OUTPOST-04 // HUB';
    }
    if (sceneId === 'foundry') {
      const z = sim.level.zoneId ?? '';
      if (z === 'sodium_lightbox') return 'SECTOR II // SODIUM LIGHTBOX';
      if (z === 'ferrofluid_forge') return 'SECTOR II // FERROFLUID FORGE';
      if (z === 'amber_dew') return 'SECTOR II // AMBER DEW';
      return 'SECTOR II // FOUNDRY';
    }
    if (sceneId === 'stacks') return `SECTOR // STACKS F${String(Math.max(1, depth)).padStart(2, '0')}`;
    return `SECTOR // ${sceneId.toUpperCase()}`;
  };

  async function buildViews(): Promise<void> {
    rebuilding = true;
    levelBuilt = true;
    placeDownloads?.pause();
    cachedLevelGroup = null;
    lastFogRef = null;
    climaxVfxTimer = 0;
    for (const v of views) v.dispose();
    views = [];
    if (worldTerminal) {
      worldTerminal.dispose();
      worldTerminal = null;
      rig.setFocusOverride(null);
    }
    sync.reset();
    views = await Promise.all(modules.views.map((make) => make(ctx, sim)));
    cachedLevelGroup = scene.getObjectByName('level') ?? null;
    if (
      sim.level.theme === 'hub' &&
      (sim.level.tilesetId === 'projection_sanctuary' || sim.level.depth === 0)
    ) {
      worldTerminal = new TerminalInteractionController(sim, {
        viewOptions: {
          placement: {
            x: sim.level.start.x + 4.8,
            z: sim.level.start.z - 2.6,
            rotationY: -Math.PI * 0.25,
          },
        },
        narrativeExperimentEnabled: opts.worldUiNarrative ?? false,
        reducedMotion: settings.reducedMotion,
        mirrorHost: opts.hudRoot,
        onUiSound: (cue) => {
          if (cue === 'open') audio?.ui('open');
          else if (cue === 'close') audio?.ui('close');
          else if (cue === 'hover') audio?.ui('tab');
          else audio?.ui('click');
        },
      });
      scene.add(worldTerminal.view.group);
      worldTerminal.update(sim, {
        timeSec: 0,
        reducedMotion: settings.reducedMotion,
        overlayOpen: hud.capturesInput(),
      });
    }
    audio?.setScene(sim.level.theme, sim.level.depth, sim.level.lights);
    const p = playerPosition(1);
    const isPrologueCorridor = Boolean(sim.prologue && !sim.prologue.prologueCompleted);
    if (!testMode && flow.state === 'playing' && sim.level.theme !== 'hub' && !isPrologueCorridor) {
      rig.startFlyby(p.x, p.z);
    } else {
      rig.snap(p.x, p.z);
    }
    // One update builds the figures around the start, then everything the level can show compiles
    // while the screen is still covered.
    frameInfo.focus = p;
    frameInfo.dt = 0;
    for (const v of views) v.update(sim, [], frameInfo);
    warming = true;
    const restore = revealForWarmup(scene);
    try {
      await pipeline.warm();
    } finally {
      restore();
      warming = false;
    }
    rebuilding = false;
    fadeGoal = 0;
    placeDownloads?.shown(sim, { onTitle: false, hasProgress: true });
  }

  async function transitionWithPreload(label: string, work?: () => void): Promise<void> {
    if (disposed) return;
    inManagedTransition = true;
    rebuilding = true;
    fadeGoal = 1;
    pipeline.controls.fade = 1;
    try {
      await zonePreload.show(label, 'GENERATING SECTOR GEOMETRY');
      if (disposed) return;
      work?.();
      // A reload before the next autosave must not undo the travel or bring the tutorial back.
      if (work) persist();
      await zonePreload.setProgress(52, 'COMPILING MATERIALS & LIGHTING');
      if (disposed) return;
      await buildViews();
      await zonePreload.setProgress(92, 'SYNCHRONIZING ENTITIES');
      // The opaque preload overlay handles the visual fade-out; clear shader fade immediately
      // so the post-process transition warp/scan-slice stripes never bleed onto the live scene.
      fadeGoal = 0;
      pipeline.controls.fade = 0;
      zonePreload.finish();
    } catch (reason) {
      // Half a level cannot be played.
      opts.onFatal(reason);
    } finally {
      inManagedTransition = false;
      rebuilding = false;
      fadeGoal = 0;
      pipeline.controls.fade = 0;
    }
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
    if (pending.length > 0) {
      for (const cmd of pending) a.commands.push(cmd);
      pending.length = 0;
    }
    if (a.interact && !openNearStation() && worldTerminal?.tryActivate()) {
      a.interact = false;
    }
    step(sim, a);
    for (const e of sim.events) {
      frameEvents.push(e);
      if (e.type === 'level') {
        shortcutOpenedStation = null;
        hubRouter.clearPendingFallback();
        store.setState({ openStation: null });
        hud.toggleCalibrationBench(false);
        hud.toggleStash(false);
        hud.toggleBounties(false);
        hud.toggleTelemetryWall(false);
        if (e.scene === 'hub') {
          activeProvingMode = sim.provingBay?.mode ?? 'single_standin';
        }
        if (!inManagedTransition) {
          void transitionWithPreload(transitionLabel(e.scene, e.depth));
        }
      }
    }
    a.dodge = false;
    a.interact = false;
  }

  function openStationPanel(station: StationKind, openedByShortcut: boolean): void {
    shortcutOpenedStation = openedByShortcut ? station : null;
    store.setState({ openStation: station });
    audio?.ui('open');
  }

  const hubRouter = createHubInteractionRouter({
    sim,
    hud,
    openStationPanel,
    isHubActive: () => sim.level.theme === 'hub',
    seenBeatIds,
    clearedZones,
    greetOperator: (station, inkKnot) => {
      if (!testMode && sim.prologue?.prologueCompleted && !sim.prologue.firstHubBriefingComplete) {
        completePrologueHubBriefing(sim);
      }
      const greetFn = modules.narrator?.greet as
        | ((s: Sim, st: StationKind, knot?: string) => readonly { speaker: string; line: string }[])
        | undefined;
      const lines = inkKnot !== undefined ? greetFn?.(sim, station, inkKnot) : greetFn?.(sim, station);
      for (const l of lines ?? []) sync.bark(l.speaker, l.line);
    },
    hasActiveConversation: () => Boolean(modules.narrator?.conversation?.()),
    storyEnding: () => modules.narrator?.ending?.() ?? '',
    onPlayAudio: (sound) => audio?.ui(sound),
    onCycleProvingMode: () => {
      const idx = PROVING_MODES.indexOf(activeProvingMode);
      const nextMode: ProvingMode = PROVING_MODES[(idx + 1) % PROVING_MODES.length] ?? 'single_standin';
      activeProvingMode = nextMode;
      pending.push({ type: 'proving_mode', mode: nextMode });
      audio?.ui('tab');
    },
    onScripChanged: (currencies) => {
      store.setState({ currencies });
    },
    onPersist: () => {
      persist();
    },
  });

  const hubShortcutAc = new AbortController();
  const hubShortcuts = createHubShortcutRegistry({
    isHubActive: () => sim.level.theme === 'hub',
    isInputCaptured: () => isUiCaptured() || flow.state !== 'playing',
    onTrigger: (target: HubShortcutTarget) => {
      hubRouter.handleShortcutTarget(target);
    },
  });
  hubShortcuts.register({
    id: 'hub-merchant',
    label: 'Pell Hargreave / Vendor',
    code: 'KeyV',
    target: 'merchant',
  });
  hubShortcuts.register({
    id: 'hub-gaffer',
    label: 'Dr. Maren Solis / Calibration',
    code: 'KeyC',
    target: 'gaffer',
  });
  hubShortcuts.register({
    id: 'hub-supervisor',
    label: 'Vesper Kroll / Bounties',
    code: 'KeyB',
    target: 'supervisor',
  });
  hubShortcuts.register({
    id: 'hub-stash',
    label: 'Stash Locker',
    code: 'KeyT',
    target: 'stash',
  });
  hubShortcuts.register({
    id: 'hub-proving-bay',
    label: 'Proving Bay Mode Cycle',
    code: 'KeyP',
    target: 'proving_bay',
  });
  const onHubShortcutKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.repeat) return;
    hubShortcuts.handleKeyDown(e);
  };
  window.addEventListener('keydown', onHubShortcutKey, { signal: hubShortcutAc.signal });

  /** Interact next to a vendor opens its panel; anything else is left to the simulation. */
  function openNearStation(): boolean {
    const near = run()?.nearStation ?? '';
    if (near === '' || near === 'exit') return false;
    hubRouter.openHubStation(near, false);
    return true;
  }

  /** Finds the nearest alive enemy within `radius` metres of (x, z). */
  function enemyNear(x: number, z: number, radius: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD2 = radius * radius;
    sim.world.query(Enemy, Position).forEach((e) => {
      const q = e.get(Position);
      if (!q) return;
      const d2 = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { x: q.x, z: q.z };
      }
    });
    return best;
  }

  /** Finds a station/vendor/exit within `radius` metres of (x, z). */
  function stationNear(x: number, z: number, radius: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestD2 = radius * radius;
    for (const s of sim.level.stations) {
      const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { x: s.x, z: s.z };
      }
    }
    return best;
  }

  /** Effective reach of the currently equipped weapon class (metres). */
  function currentAttackRange(): number {
    const p = sim.world.queryFirst(Player)?.get(Player);
    const w = WEAPONS[p?.weaponClass ?? 'baton'];
    return w.projectile ? 11.5 : w.range[0] + 0.55;
  }

  function readInput(dt: number): void {
    input.pollGamepad();
    const pad = input.pad;
    const b = rig.basis();
    const keyFwd = (input.held('up') ? 1 : 0) - (input.held('down') ? 1 : 0);
    const keySide = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    const fwd = Math.max(-1, Math.min(1, keyFwd + pad.moveY));
    const side = Math.max(-1, Math.min(1, keySide + pad.moveX));
    actions.moveX = b.fx * fwd + b.rx * side;
    actions.moveZ = b.fz * fwd + b.rz * side;

    // Right-stick twin-stick aim overrides mouse aim when deflected; otherwise track mouse cursor.
    if (Math.hypot(pad.aimX, pad.aimY) > 0.05) {
      aim.x = focus.x + (b.fx * pad.aimY + b.rx * pad.aimX) * 6;
      aim.z = focus.z + (b.fz * pad.aimY + b.rz * pad.aimX) * 6;
    } else if (input.pointer.inside) {
      rig.groundPoint(input.pointer.x, input.pointer.y, aim);
    }
    actions.aimX = aim.x;
    actions.aimZ = aim.z;

    const hoverEnemy = input.pointer.inside ? enemyNear(aim.x, aim.z, 1.45) : null;
    const hoverStation = !hoverEnemy && input.pointer.inside ? stationNear(aim.x, aim.z, 1.7) : null;
    if (!input.pointer.inside) {
      cursorMode = 'hidden';
    } else if (hoverEnemy) {
      cursorMode = 'enemy';
      cursorPos.x = hoverEnemy.x;
      cursorPos.z = hoverEnemy.z;
    } else if (hoverStation) {
      cursorMode = 'station';
      cursorPos.x = hoverStation.x;
      cursorPos.z = hoverStation.z;
    } else {
      cursorMode = 'ground';
      cursorPos.x = aim.x;
      cursorPos.z = aim.z;
    }

    // Classic ARPG mouse + keyboard + gamepad controls:
    // - WASD / Arrows / Left Stick: immediate 360-degree camera-relative movement.
    // - LMB on open ground (click or hold): move continuously toward cursor.
    // - LMB on enemy (click or hold): walk into range and attack.
    // - LMB on station: walk up and interact/open.
    // - RMB (hold) or Shift+LMB or J or Gamepad A/RT: stand-and-attack toward cursor/right-stick.
    const keyAttack = input.held('attack') && !input.leftHeld;
    let wantAttack = input.rightHeld || keyAttack || pad.attack;

    // Check if the cursor is hovering a ground gear Drop so clicking it walks over & picks it up.
    let hoverDrop: { entityId: number; x: number; z: number } | null = null;
    let bestDropD2 = 1.6 * 1.6;
    sim.world.query(Drop, Position).forEach((e) => {
      const d = e.get(Drop);
      const p = e.get(Position);
      if (!d || !p || d.what !== 'item') return;
      const d2 = (p.x - aim.x) ** 2 + (p.z - aim.z) ** 2;
      if (d2 < bestDropD2) {
        bestDropD2 = d2;
        hoverDrop = { entityId: e as number, x: p.x, z: p.z };
      }
    });

    if (input.leftHeld) {
      if (input.shiftHeld) {
        wantAttack = true;
        actions.moveTo = null;
        pendingStationClick = null;
        pendingDropClick = null;
      } else if (hoverEnemy) {
        actions.aimX = hoverEnemy.x;
        actions.aimZ = hoverEnemy.z;
        const dist = Math.hypot(hoverEnemy.x - focus.x, hoverEnemy.z - focus.z);
        if (dist <= currentAttackRange()) {
          wantAttack = true;
          actions.moveTo = null;
        } else {
          actions.moveTo = { x: hoverEnemy.x, z: hoverEnemy.z };
        }
        pendingStationClick = null;
        pendingDropClick = null;
      } else if (hoverDrop && input.leftPressed) {
        const dropTarget = hoverDrop as { entityId: number; x: number; z: number };
        const dist = Math.hypot(dropTarget.x - focus.x, dropTarget.z - focus.z);
        if (dist <= MANUAL_GEAR_PICKUP_RADIUS) {
          pending.push({ type: 'pickup_item', dropEntityId: dropTarget.entityId });
          actions.moveTo = null;
          pendingDropClick = null;
        } else {
          actions.moveTo = { x: dropTarget.x, z: dropTarget.z };
          pendingDropClick = dropTarget;
        }
        pendingStationClick = null;
      } else if (hoverStation && input.leftPressed) {
        const dist = Math.hypot(hoverStation.x - focus.x, hoverStation.z - focus.z);
        if (dist <= 3.2) {
          if (!openNearStation()) latch.interact = true;
          actions.moveTo = null;
          pendingStationClick = null;
        } else {
          actions.moveTo = { x: hoverStation.x, z: hoverStation.z };
          pendingStationClick = { x: hoverStation.x, z: hoverStation.z };
        }
        pendingDropClick = null;
      } else if (
        worldTerminal &&
        input.leftPressed &&
        worldTerminal.handlePointerClick(input.pointer.x, input.pointer.y, rig.camera)
      ) {
        actions.moveTo = null;
        pendingStationClick = null;
        pendingDropClick = null;
      } else {
        actions.moveTo = { x: aim.x, z: aim.z };
        pendingStationClick = null;
        pendingDropClick = null;
      }
    }

    // Complete a station click once K-04 walks into range.
    if (pendingStationClick) {
      const dist = Math.hypot(pendingStationClick.x - focus.x, pendingStationClick.z - focus.z);
      if (dist <= 3.1) {
        pendingStationClick = null;
        actions.moveTo = null;
        if (!openNearStation()) latch.interact = true;
      }
    }

    // Complete a clicked gear drop pickup once K-04 walks into range.
    if (pendingDropClick) {
      const dist = Math.hypot(pendingDropClick.x - focus.x, pendingDropClick.z - focus.z);
      if (dist <= MANUAL_GEAR_PICKUP_RADIUS - 0.15) {
        pending.push({ type: 'pickup_item', dropEntityId: pendingDropClick.entityId });
        pendingDropClick = null;
        actions.moveTo = null;
      }
    }

    if (Math.abs(fwd) > 0.01 || Math.abs(side) > 0.01) {
      actions.moveTo = null;
      pendingStationClick = null;
      pendingDropClick = null;
    }
    actions.attack = wantAttack;
    if (input.pressed('dodge') || pad.dodgePressed) latch.dodge = true;
    skills.read(input);
    if (input.pressed('stim') || pad.stimPressed) pending.push({ type: 'useStim' });
    if (
      (input.pressed('interact') || pad.interactPressed) &&
      !openNearStation() &&
      !worldTerminal?.tryActivate()
    ) {
      latch.interact = true;
    }
    if (pad.inventoryPressed) hud.toggleInventory();
    if (pad.pausePressed) flow.send({ type: 'PAUSE' });
    const turn = (input.held('camRight') ? 1 : 0) - (input.held('camLeft') ? 1 : 0) + pad.camTurn;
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
          screenFlash.flash(0.22, 0xd1123f);
          screenFlash.addPulse(0.6);
          if (!calm) hitStop = Math.max(hitStop, GAME.hitStop.hurt);
        } else {
          if (!calm) rig.addShake(e.crit ? GAME.shake.crit : GAME.shake.hit);
          if (e.crit) screenFlash.addPulse(0.35);
          if (!calm && (e.killed || e.crit)) {
            hitStop = Math.max(hitStop, e.crit ? GAME.hitStop.crit : GAME.hitStop.kill);
          }
        }
      } else if (e.type === 'explosion') {
        if (!calm) rig.addShake(GAME.shake.explosion);
        screenFlash.flash(0.18, 0xffb347);
      } else if (e.type === 'stim') {
        screenFlash.flash(0.2, 0x22e89a);
        screenFlash.addPulse(0.35);
      } else if (e.type === 'death' && !calm) rig.addShake(GAME.shake.death);
    }
  }

  function mixFor(p: { x: number; z: number }): AudioMix {
    const r = run();
    for (const k in mixZones) delete mixZones[k as Zone];
    const { col: cx, row: cz } = worldToHex(p.x, p.z);
    const rooms = sim.level.rooms;
    for (let i = 0; i < rooms.length; i++) {
      const m = rooms[i];
      if (m && cx >= m.x && cx < m.x + m.w && cz >= m.y && cz < m.y + m.h) {
        mixZones[m.zone] = 1;
        break;
      }
    }
    let awake = 0;
    const range2 = GAME.combatRange ** 2;
    sim.world.query(Enemy, Position).forEach((e) => {
      const E = e.get(Enemy);
      const q = e.get(Position);
      if (E?.awake && q && (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < range2) awake++;
    });
    const baseCombat = Math.min(1, awake / 8);
    const rumbleCombat = Math.min(0.65, tensionState.audioHints.subBassRumble * 0.5);
    mixResult.combat = Math.max(baseCombat, rumbleCombat);
    mixResult.compliance = (r?.compliance ?? 0) / 100;
    mixResult.friction = (r?.friction ?? 0) / 100;
    mixResult.menu = hud.capturesInput() || flow.state !== 'playing';
    return mixResult;
  }

  function triggerZoneTensionClimaxVfx(burstX: number, burstZ: number): void {
    climaxVfxTimer = CLIMAX_VFX_DURATION;
    climaxVfxTriggerCount++;
    const calm = settings.reducedMotion;
    screenFlash.flash(calm ? 0.14 : 0.24, 0x9e112b);
    screenFlash.addPulse(calm ? 0.15 : 0.45);
    if (!calm) rig.addShake(0.16);
    quarksFx.burst(burstX, 1.25, burstZ, 0xff2442, calm ? 10 : 18);
  }

  function updateBossBurstPos(fallbackX: number, fallbackZ: number): void {
    bossBurstPos.x = fallbackX;
    bossBurstPos.z = fallbackZ;
    const enemies = sim.world.query(Enemy, Position);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e) continue;
      const E = e.get(Enemy);
      const pos = e.get(Position);
      if (!E || !pos) continue;
      if (E.kind === 'understudy' || E.pack === 9999 || (E as { boss?: boolean }).boss) {
        bossBurstPos.x = pos.x;
        bossBurstPos.z = pos.z;
        return;
      }
    }
  }

  function updateLiveZoneTension(focusX: number, focusZ: number, dt: number): void {
    const inCombatZone = sampleLiveZoneTension(sim, tensionInput, tensionState);
    const nextMusicState = resolveMusicState(tensionState.band, inCombatZone);
    const bossActive = tensionState.band === 'boss_climax';

    if (
      lastMusicBand !== tensionState.band ||
      lastMusicTension !== tensionState.tension ||
      lastMusicFloor !== tensionInput.floorIndex ||
      lastMusicTotalFloors !== tensionInput.totalFloors ||
      lastMusicBossActive !== bossActive ||
      lastMusicBossPhase !== tensionInput.bossPhase ||
      lastMusicState !== nextMusicState
    ) {
      lastMusicBand = tensionState.band;
      lastMusicTension = tensionState.tension;
      lastMusicFloor = tensionInput.floorIndex;
      lastMusicTotalFloors = tensionInput.totalFloors;
      lastMusicBossActive = bossActive;
      lastMusicBossPhase = tensionInput.bossPhase;
      lastMusicState = nextMusicState;

      musicIntensityBuf.band = tensionState.band;
      musicIntensityBuf.tension = tensionState.tension;
      musicIntensityBuf.floorIndex = tensionInput.floorIndex;
      musicIntensityBuf.totalFloors = tensionInput.totalFloors;
      musicIntensityBuf.bossActive = bossActive;
      musicIntensityBuf.bossPhase = tensionInput.bossPhase;
      musicIntensityBuf.musicState = nextMusicState;
      musicHook.update(musicIntensityBuf);
    }

    const enteredTelegraph = tensionState.band === 'boss_telegraph' && prevTensionBand !== 'boss_telegraph';
    const enteredDirectClimax =
      tensionState.band === 'boss_climax' &&
      prevTensionBand !== 'boss_climax' &&
      prevTensionBand !== 'boss_telegraph';
    const escalatedBossPhase =
      tensionState.band === 'boss_climax' &&
      prevTensionBand === 'boss_climax' &&
      tensionInput.bossPhase > prevTensionBossPhase;

    if (enteredTelegraph || enteredDirectClimax || escalatedBossPhase) {
      updateBossBurstPos(focusX, focusZ);
      triggerZoneTensionClimaxVfx(bossBurstPos.x, bossBurstPos.z);
    }
    prevTensionBand = tensionState.band;
    prevTensionBossPhase = tensionInput.bossPhase;

    climaxVfxTimer = Math.max(0, climaxVfxTimer - dt);

    if (scene.fog instanceof THREE.FogExp2) {
      if (scene.fog !== lastFogRef) {
        lastFogRef = scene.fog;
        baseFogDensity = scene.fog.density;
      }
      scene.fog.density = baseFogDensity * tensionState.visualHints.fogDensityMult;
    } else if (lastFogRef !== null) {
      lastFogRef = null;
    }

    if (collapse.phase === 'idle') {
      let exposureDip = 0;
      if (climaxVfxTimer > 0) {
        const u = 1 - climaxVfxTimer / CLIMAX_VFX_DURATION;
        const dipAmp = settings.reducedMotion ? 0.2 : 0.36;
        exposureDip = Math.sin(Math.min(1, u / 0.45) * Math.PI) * dipAmp;
      } else if (tensionState.visualHints.climaxPowerDip) {
        exposureDip = 0.14;
      }
      pipeline.controls.setClimaxExposureDip?.(exposureDip);
    }
  }

  /** Render sync, HUD copy and one draw. `dt` is seconds since the last rendered frame. */
  function present(alpha: number, dt: number): void {
    const t = tick();
    const p = playerPosition(alpha);
    const time = Math.max(0, (t - 1 + alpha) / 60);
    // Swap event buffers to avoid allocating a fresh array via splice(0) every frame.
    const events = frameEvents;
    frameEvents = eventsBuf;
    frameEvents.length = 0;
    eventsBuf = events;
    feedback(events);

    const playing = flow.state === 'playing';
    if (worldTerminal?.isCaptured()) {
      const tp = worldTerminal.view.placement;
      rig.setFocusOverride({
        x: tp.x,
        y: 1.65,
        z: tp.z,
        azimuth: tp.rotationY,
        pitch: THREE.MathUtils.degToRad(20),
        distance: 2.95,
      });
    } else {
      rig.setFocusOverride(null);
    }
    rig.update(p, playing && !isUiCaptured() ? aim : null, dt, time);
    frameInfo.tick = t;
    frameInfo.alpha = alpha;
    frameInfo.time = time;
    frameInfo.dt = dt;
    frameInfo.focus = p;
    frameInfo.azimuth = rig.azimuth;
    if (!rebuilding) {
      for (const v of views) v.update(sim, events, frameInfo);
      worldTerminal?.update(sim, {
        timeSec: time,
        reducedMotion: settings.reducedMotion,
        overlayOpen: hud.capturesInput(),
      });
    }

    updateLiveZoneTension(p.x, p.z, dt);
    const r = run();
    const friction = (r?.friction ?? 0) / 100;
    const decay =
      decayOverride !== null
        ? decayOverride
        : Math.min(1, friction * GAME.frictionDecay + (modules.narrator?.decay() ?? 0));
    screenFlash.update(dt, settings.reduceFlashing);
    const c = pipeline.controls;
    const tensionShift = settings.reducedMotion ? 0 : tensionState.visualHints.vignetteIntensity * 0.4;
    c.shift = Math.min(1, screenFlash.pulse + friction * 0.25 + tensionShift);
    c.flash = screenFlash.level;
    c.flashColor.setHex(screenFlash.color);
    c.fade += (fadeGoal - c.fade) * Math.min(1, dt / GAME.fade);
    if (Math.abs(fadeGoal - c.fade) < 0.002) c.fade = fadeGoal;
    focusVec.set(p.x, 0.9, p.z);
    c.focus = rig.camera.position.distanceTo(focusVec);
    cursor.update(
      playing && !hud.capturesInput() && !testMode ? cursorMode : 'hidden',
      cursorPos.x,
      cursorPos.z,
      time,
      playing && !hud.capturesInput() && !testMode ? actions.moveTo : null,
    );

    if (audio) {
      listenerState.x = p.x;
      listenerState.z = p.z;
      listenerState.azimuth = rig.azimuth;
      listenerState.tick = t;
      listenerState.reduceFlashing = settings.reduceFlashing;
      audio.handle(events, listenerState);
      audio.update(listenerState, mixFor(p), dt);
    }
    const lines = modules.narrator?.update(sim, events) ?? [];
    for (const l of lines) sync.bark(l.speaker, l.line);
    const refusal = collapseTrigger(modules.narrator);
    // Saved first: a reload during the Collapse continues after the ending.
    if (refusal === 'reached') persist();
    else if (refusal === 'start' && collapse.phase === 'idle') collapse.start();
    if (collapse.phase !== 'idle') {
      collapse.update(dt, rig.camera, c, p);
      for (const l of modules.narrator?.collapse?.() ?? []) sync.bark(l.speaker, l.line);
    }

    viewportSize.w = canvas.clientWidth || window.innerWidth;
    viewportSize.h = canvas.clientHeight || window.innerHeight;
    const patch = sync.build(sim, events, rig, p, viewportSize, dt);
    if (r?.flow === 'dead' && flow.state !== 'dead') flow.send({ type: 'DIED' });
    const curOpenStation = store.getState().openStation;
    if (curOpenStation === null) shortcutOpenedStation = null;
    if (
      r &&
      curOpenStation &&
      (r.scene !== 'hub' || (shortcutOpenedStation !== curOpenStation && r.nearStation !== curOpenStation))
    ) {
      patch.openStation = null;
      shortcutOpenedStation = null;
    } else delete patch.openStation;
    patch.flow = flow.state;
    patch.decay = decay;
    const activeConversation = modules.narrator?.conversation?.() ?? null;
    patch.conversation = activeConversation;
    patch.collapsePhase = collapse.phase;
    patch.fps = opts.showFps ? fps : 0;
    store.setState(patch);
    hubRouter.syncConversationHandoff(activeConversation);

    // Live 3D Splintered-Web Title Sculpture (ref-23.jpg) when on the title screen.
    const showTitleWeb = flow.state === 'title' && !testMode;
    titleSculpture.setVisible(showTitleWeb);
    if (!cachedLevelGroup && !rebuilding) cachedLevelGroup = scene.getObjectByName('level') ?? null;
    if (showTitleWeb) {
      if (cachedLevelGroup) cachedLevelGroup.visible = false;
      if (scene.background !== titleBg) scene.background = titleBg;
      rig.camera.position.set(0, 0, 8.2);
      rig.camera.lookAt(0, 0, 0);
      const px = input.pointer.x * 2 - 1;
      const py = -(input.pointer.y * 2 - 1);
      titleSculpture.update(performance.now() * 0.001, px, py);
    } else if (cachedLevelGroup && !rebuilding && !cachedLevelGroup.visible) {
      cachedLevelGroup.visible = true;
    }

    // Update WebGPU batched particle bursts (three.quarks/webgpu) on combat hits & crits.
    for (const ev of events) {
      if (ev.type === 'hit') {
        quarksFx.burst(ev.x, 1.0, ev.z, ev.crit ? 0xff2442 : 0x18e0d0, ev.crit ? 22 : 10);
      }
    }
    quarksFx.update(dt);

    // One frame is several passes (shadows, scene, post); count them all.
    renderer.info.reset();
    if (!warming) pipeline.render();
    statsOverlay.update();
  }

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
    if (!levelBuilt && !rebuilding && flow.state !== 'title') {
      void transitionWithPreload(transitionLabel(sim.level.theme, sim.level.depth));
    }
    if (document.visibilityState === 'visible' && !rebuilding) {
      if (adaptive.update(now - lastTime)) {
        resize();
        statsOverlay.setNote(`res ${Math.round(adaptive.scale * 100)}%`);
      }
    } else adaptive.reset();
    lastTime = now;
    fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
    if (input.gesture && audio && !audio.unlocked && flow.state !== 'title') void audio.unlock();

    const playing = flow.state === 'playing' && !rebuilding;
    if (playing) {
      if (autoplayEnabled) {
        if (input.pressed('inventory')) hud.toggleInventory();
      } else if (worldTerminal?.isCaptured()) {
        actions.moveX = actions.moveZ = 0;
        actions.attack = false;
        actions.dodge = false;
        actions.interact = false;
        actions.moveTo = null;
        if (input.pointer.inside) {
          worldTerminal.handlePointerMove(input.pointer.x, input.pointer.y, rig.camera);
        }
        if (input.leftPressed) {
          worldTerminal.handlePointerClick(input.pointer.x, input.pointer.y, rig.camera);
        }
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
        if (autoplayEnabled) {
          const botActions = stepAutoplayBot(sim, autoplayBot);
          aim.x = botActions.aimX;
          aim.z = botActions.aimZ;
          simStep(botActions);
          emitAutoplayState(false);
        } else {
          actions.dodge = latch.dodge;
          actions.interact = latch.interact;
          latch.dodge = latch.interact = false;
          skills.take(actions, heroPose);
          simStep(actions);
        }
        accumulator -= STEP;
        n++;
      }
      if (accumulator > STEP * GAME.maxStepsPerFrame) accumulator = 0;
      // Real time, not the capped step: a slow machine saves as often as a fast one.
      sinceSave += elapsed;
      if (sinceSave > GAME.autosave) persist();
    } else if (flow.state === 'dead' && pending.length > 0) {
      simStep(noActions());
    }
    input.endFrame();
    present(playing ? accumulator / STEP : 1, dt);
    requestAnimationFrame(guardedLoop);
  }

  async function persist(): Promise<void> {
    sinceSave = 0;
    if (!useSaves) return;
    const data = () => (seenBeatIds.size > 0 ? toSave(sim, { seenBeatIds: [...seenBeatIds] }) : toSave(sim));
    await persistCharacter(session, data, modules.narrator);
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

  /* ---------- start ---------- */
  const request = testMode ? null : takeStartRequest();
  // The title screen needs no level; one is built when the player leaves the title, or right below.
  if (testMode || flow.state !== 'title') await buildViews();
  else if (!request) placeDownloads?.shown(sim, { onTitle: true, hasProgress: session.hasProgress() });
  present(1, STEP);
  if (!testMode) {
    requestAnimationFrame(guardedLoop);
    if (request === 'prologue') intents.startPrologue?.();
    else if (request) intents.flow(request);
  }

  /* ---------- test hooks ---------- */
  const heldActions = (): Actions => {
    if (autoplayEnabled) {
      const botActions = stepAutoplayBot(sim, autoplayBot);
      if (testActions.commands?.length) {
        botActions.commands.push(...testActions.commands);
        testActions.commands = [];
      }
      emitAutoplayState(false);
      return botActions;
    }
    const a = noActions();
    Object.assign(a, testActions, { commands: [...(testActions.commands ?? [])] });
    if (skills.pending) skills.take(a, heroPose);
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
        worldTerminal: worldTerminal
          ? {
              state: worldTerminal.getSnapshot().state,
              menu: worldTerminal.getSnapshot().menu,
              x: worldTerminal.view.placement.x,
              z: worldTerminal.view.placement.z,
              dist: worldTerminal.view.distanceTo(p.x, p.z),
              captured: worldTerminal.isCaptured(),
              drawCallsBudget: worldTerminal.view.getDrawCallBudgetCount(),
            }
          : null,
      };
    },
    save: persist,
    zoneTension() {
      return {
        tension: tensionState.tension,
        band: tensionState.band,
        musicState: musicHook.getMusicState(),
        floorIndex: tensionInput.floorIndex,
        totalFloors: tensionInput.totalFloors,
        clearanceRatio: tensionInput.clearanceRatio,
        remainingHostiles: tensionInput.remainingHostiles,
        awakeEnemies: tensionInput.awakeEnemies,
        bossState: tensionInput.bossState,
        bossPhase: tensionInput.bossPhase,
        climaxVfxActive: climaxVfxTimer > 0 || tensionState.visualHints.climaxPowerDip,
        climaxVfxTriggerCount,
        visualHints: { ...tensionState.visualHints },
        audioHints: { ...tensionState.audioHints },
        musicTransitions: [...musicHook.getTransitionHistory()],
      };
    },
    deployZone(zoneId) {
      const zoneMod = getZoneModule(zoneId);
      const sectorId = zoneMod?.sectorId ?? 'sector1';
      const sectorMod = getSectorModule(sectorId);
      const sectorPrefix = sectorMod?.displayName.split('—')[0]?.trim() ?? 'SECTOR I';
      const label = `${sectorPrefix} // ${zoneMod?.displayName ?? zoneId.toUpperCase()}`;
      const sectorDeployers: Readonly<Record<string, (s: Sim, id: string) => { ok: boolean }>> = {
        sector1: (s, id) => deploySector1Zone(s, id as Sector1ZoneId),
        sector2: (s, id) => deploySector2Zone(s, id as Sector2ZoneIdContract),
        sector3: (s, id) => deploySector3Zone(s, id as Sector3ZoneIdContract),
      };
      let ok = false;
      void transitionWithPreload(label, () => {
        if (zoneMod?.onEnter) {
          zoneMod.onEnter(sim);
          ok = true;
          return;
        }
        const deployer = sectorDeployers[sectorId] ?? sectorDeployers.sector1;
        ok = deployer ? deployer(sim, zoneId).ok : false;
      });
      return ok || true;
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
    setMusicDriver(driver) {
      musicHook.setDriver(driver);
    },
    async hotSwapViews(next) {
      modules.views = next;
      await buildViews();
    },
    dispose() {
      disposed = true;
      climaxVfxTimer = 0;
      pipeline.controls.setClimaxExposureDip?.(0);
      musicHook.dispose();
      offBurst();
      offStats();
      offInspector();
      hubShortcutAc.abort();
      hubShortcuts.dispose();
      statsOverlay.dispose();
      orbitalTransition?.dispose();
      zonePreload.dispose();
      placeDownloads?.dispose();
      quarksFx.dispose();
      persist();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onWorldTerminalKeyDown, true);
      window.removeEventListener('collex:vfx-preview', onVfxPreview);
      window.removeEventListener(AUTOPLAY_TOGGLE_EVENT, onAutoplayToggle);
      window.removeEventListener(AUTOPLAY_QUERY_EVENT, onAutoplayQuery);
      document.removeEventListener('visibilitychange', onHide);
      if (worldTerminal) {
        worldTerminal.dispose();
        worldTerminal = null;
      }
      for (const v of views) v.dispose();
      input.dispose();
      hud.dispose();
      cursor.dispose();
      collapse.dispose();
      audio?.dispose();
      destroySim(sim);
    },
  };
}
