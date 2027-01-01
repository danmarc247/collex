/** The part of the game that tests, screenshots and measurements drive instead of a player and a clock. */
import type * as THREE from 'three/webgpu';
import type { Pipeline } from '../../engine/look';
import type { Backend } from '../../engine/renderer';
import { observeClock, observeRun, observeWorld } from '../../sim/observations';
import { summarizeForHooks } from '../../sim/summary';
import { getPrologueHudState, getSector2HudSnapshot, getSector3HudSnapshot } from '../../sim/systems';
import { type Actions, noActions } from '../../sim/world/actions';
import { type Sim, STEP } from '../../sim/world/sim';
import { CAMERA_NAMES, type CameraName, type CameraRig } from '../camera';
import type { Flow } from '../flow';
import type { Probe } from '../hooks';
import type { Autoplay } from './autoplay';
import { runBench } from './bench';
import type { HeroPosition } from './heroPosition';
import type { HubAccess } from './hubAccess';
import type { LevelViews } from './levelViews';
import type { PlayerInput } from './playerInput';
import type { Present } from './present';
import type { SimSteps } from './simSteps';
import type { Point } from './targets';
import type { Game, HudStore } from './types';
import type { Viewport } from './viewport';
import type { WorldTerminal } from './worldTerminal';

type TestHooks = Pick<
  Game,
  | 'snapshot'
  | 'step'
  | 'frame'
  | 'setActions'
  | 'setCamera'
  | 'bench'
  | 'probe'
  | 'prologueState'
  | 'sector2State'
  | 'sector3State'
>;

// A lost device can suspend animation frames indefinitely. Reject the wait on the crash path.
function waitForFrame(signal?: AbortSignal): Promise<number> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const id = requestAnimationFrame((time) => {
      signal?.removeEventListener('abort', cancel);
      resolve(time);
    });
    function cancel() {
      cancelAnimationFrame(id);
      reject(signal?.reason);
    }
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

function nearestEnemy(sim: Sim, from: Point): Probe['enemy'] {
  let nearest: Probe['enemy'] = null;
  for (const { enemy: E, position: q } of observeWorld(sim).enemies) {
    const dist = Math.hypot(q.x - from.x, q.z - from.z);
    if (!nearest || dist < nearest.dist) nearest = { x: q.x, z: q.z, dist, awake: E.awake };
  }
  return nearest;
}

export function createTestHooks(deps: {
  prepareFigure?(): Promise<void>;
  fatalSignal?: AbortSignal;
  sim: Sim;
  scene: THREE.Scene;
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  pipeline: Pipeline;
  viewport: Pick<Viewport, 'scale'>;
  rig: Pick<CameraRig, 'setNamed'>;
  store: HudStore;
  flow: Flow;
  hero: HeroPosition;
  autoplay: Autoplay;
  playerInput: Pick<PlayerInput, 'takeSkills' | 'actions'>;
  hubAccess: Pick<HubAccess, 'openNearStation'>;
  terminal: Pick<WorldTerminal, 'probe'>;
  levels: Pick<LevelViews, 'rebuilding'>;
  steps: Pick<SimSteps, 'run'>;
  present: Present;
}): TestHooks {
  const { sim, scene, renderer, pipeline, flow, hero, autoplay, levels, steps, present } = deps;
  const nextFrame = () => waitForFrame(deps.fatalSignal);
  /** Held until changed; commands, dodge and interact count for one step. */
  const held: Partial<Actions> = {};

  const nextActions = (): Actions => {
    if ((deps.store.getState().collapsePhase ?? 'idle') !== 'idle') return noActions();
    if (autoplay.enabled) {
      const bot = autoplay.nextActions();
      if (held.commands?.length) {
        bot.commands.push(...held.commands);
        held.commands = [];
      }
      autoplay.report();
      return bot;
    }
    const a = noActions();
    Object.assign(a, held, { commands: [...(held.commands ?? [])] });
    deps.playerInput.takeSkills(a);
    if (a.interact && deps.hubAccess.openNearStation()) a.interact = false;
    held.commands = [];
    held.dodge = false;
    held.interact = false;
    // A map order is held by PlayerInput. Let step clear it on arrival or interruption.
    const live = deps.playerInput.actions;
    if (live?.waypointTravel) return Object.assign(live, a, { moveTo: live.moveTo });
    return a;
  };

  /** Test mode has no wall clock: a presented frame covers the steps run since the last one. */
  let presentedTick = 0;
  const presentSteps = (): void => {
    deps.fatalSignal?.throwIfAborted();
    const tick = observeClock(sim)?.tick ?? 0;
    const dt = Math.max(1, tick - presentedTick) * STEP;
    presentedTick = tick;
    present(1, dt);
    deps.fatalSignal?.throwIfAborted();
  };
  const levelReady = async (): Promise<void> => {
    while (levels.rebuilding) await nextFrame();
  };

  return {
    snapshot: () => ({
      ...summarizeForHooks(sim),
      flow: flow.state,
      backend: deps.backend,
      drawCalls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
    }),
    step(n) {
      deps.fatalSignal?.throwIfAborted();
      for (let i = 0; i < n; i++) steps.run(nextActions());
    },
    async frame() {
      deps.fatalSignal?.throwIfAborted();
      steps.run(nextActions());
      await levelReady();
      await nextFrame();
      presentSteps();
    },
    setActions: (a) => void Object.assign(held, a),
    async setCamera(name) {
      if (!(CAMERA_NAMES as readonly string[]).includes(name)) throw new Error(`unknown camera: ${name}`);
      await levelReady();
      deps.fatalSignal?.throwIfAborted();
      deps.rig.setNamed(name as CameraName, hero.at(1));
      await nextFrame();
      presentSteps();
    },
    async bench(frames) {
      // Direct test entry skips arrivalWork. Match its inventory uploads before timing play.
      if (deps.prepareFigure) await deps.prepareFigure();
      return runBench({
        fatalSignal: deps.fatalSignal,
        viewport: deps.viewport,
        frames,
        nextFrame,
        step: () => steps.run(nextActions()),
        present: () => present(1, STEP),
        scene,
        renderer,
        pipeline,
      });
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
    probe() {
      const at = hero.at(1);
      return {
        ...(pipeline.steps.includes('grade') && pipeline.controls.gradeTarget
          ? {
              grade: {
                saturation: pipeline.controls.gradeTarget.saturation,
                lift: [...pipeline.controls.gradeTarget.lift],
                blend: pipeline.controls.gradeBlend ?? 1,
              },
            }
          : {}),
        enemy: nearestEnemy(sim, at),
        stations: sim.level.stations.map(({ kind, x, z }) => ({
          kind,
          x,
          z,
          dist: Math.hypot(x - at.x, z - at.z),
        })),
        exitOpen: observeRun(sim)?.exitOpen ?? false,
        openStation: deps.store.getState().openStation,
        worldTerminal: deps.terminal.probe(at),
      };
    },
  };
}
