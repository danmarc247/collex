/** The views of the current level, and the change from one level to the next behind the loading screen. */
import type * as THREE from 'three/webgpu';
import type { Pipeline } from '../../engine/look';
import { isReducedMotion } from '../../engine/reducedMotion';
import { revealForWarmup } from '../../engine/warmup';
import type { SimEvent } from '../../sim/events';
import { type Sim, STEP } from '../../sim/sim';
import { ARRIVALS, type CameraRig } from '../camera';
import type { Flow } from '../flow';
import type { OrbitalTransitionOverlay } from '../hud/orbitalTransitionOverlay';
import type { ZonePreloadOverlay } from '../hud/zonePreloadOverlay';
import type { HudSync } from '../hudSync';
import type { GameModules } from '../modules';
import type { PlaceDownloads } from '../placeDownloads';
import { resolveTileset } from '../view/level/tilesets';
import type { FrameInfo, View, ViewContext } from '../view/types';
import type { HeroPosition } from './heroPosition';
import { GAME } from './tuning.data';
import type { WorldTerminal } from './worldTerminal';
import type { ZoneTension } from './zoneTension';

export interface LevelViews {
  /** The level is being swapped: the game stands still and no view is updated. */
  readonly rebuilding: boolean;
  /** A level was built since the page loaded; the title screen needs none. */
  readonly built: boolean;
  /** The scene is compiled with everything revealed: draw nothing. */
  readonly warming: boolean;
  /** `travel()` runs and builds the views itself. */
  readonly travelling: boolean;
  /** What the views are told about the frame; the caller fills it in before `update()`. */
  readonly frame: FrameInfo;
  update(events: readonly SimEvent[]): void;
  /** Moves the fade to black toward its goal. */
  fade(dt: number): void;
  /** The level's part of the scene, once there is one. */
  group(): THREE.Object3D | null;
  /** Builds the views for the level the simulation is in now. */
  build(): Promise<void>;
  /** Shows the loading screen, does `work` (which changes the level) and builds the views. */
  travel(label: string, work?: () => void): Promise<void>;
  dispose(): void;
}

export function createLevelViews(deps: {
  sim: Sim;
  scene: THREE.Scene;
  rig: CameraRig;
  pipeline: Pipeline;
  ctx: ViewContext;
  modules: GameModules;
  flow: Flow;
  hero: HeroPosition;
  tension: Pick<ZoneTension, 'levelChanged'>;
  terminal: Pick<WorldTerminal, 'remove' | 'place'>;
  hudSync: Pick<HudSync, 'reset'>;
  loadingScreen: ZonePreloadOverlay;
  overlay: Pick<OrbitalTransitionOverlay, 'play' | 'stop'> | null;
  downloads: PlaceDownloads | null;
  persist(): Promise<void>;
  onFatal(reason: unknown): void;
}): LevelViews {
  const { sim, scene, rig, pipeline, ctx, modules, flow, hero, terminal, loadingScreen, downloads } = deps;
  const frame: FrameInfo = { tick: 0, alpha: 1, time: 0, dt: STEP, focus: hero.focus, azimuth: 0 };
  let views: View[] = [];
  let group: THREE.Object3D | null = null;
  let rebuilding = false;
  let built = false;
  let warming = false;
  let travelling = false;
  let fadeGoal = 0;
  let disposed = false;

  const findGroup = (): THREE.Object3D | null => scene.getObjectByName('level') ?? null;

  const updateViews = (events: readonly SimEvent[]): void => {
    for (const v of views) v.update(sim, events, frame);
  };

  // Start both clocks together, after compilation and the final loading frame.
  const arrive = () => {
    if (ctx.testMode || flow.state !== 'playing' || ctx.reducedMotion || isReducedMotion()) return;
    const kind =
      sim.level.zoneId === 'zone0_prologue' ? 'opening' : sim.level.theme === 'hub' ? 'hub' : 'zone';
    const at = hero.at(1);
    rig.startFlyby(at.x, at.z, kind, () => performance.now());
    if (!ctx.reduceFlashing) deps.overlay?.play({ durationMs: ARRIVALS[kind].seconds * 1000 });
  };

  const warm = async (): Promise<void> => {
    warming = true;
    const restore = revealForWarmup(scene);
    try {
      await pipeline.warm();
    } finally {
      restore();
      warming = false;
    }
  };

  async function build(): Promise<void> {
    rebuilding = true;
    built = true;
    downloads?.pause();
    group = null;
    deps.tension.levelChanged();
    for (const v of views) v.dispose();
    views = [];
    terminal.remove();
    deps.hudSync.reset();
    views = await Promise.all(modules.views.map((make) => make(ctx, sim)));
    group = findGroup();
    terminal.place();
    modules.audio?.setScene(sim.level.theme, sim.level.depth, sim.level.lights, resolveTileset(sim.level).id);
    const at = hero.at(1);
    rig.snap(at.x, at.z);
    // One update builds the figures around the start, then everything the level can show compiles
    // while the screen is still covered.
    frame.focus = at;
    frame.dt = 0;
    updateViews([]);
    await warm();
    rebuilding = false;
    fadeGoal = 0;
    downloads?.shown(sim, { onTitle: false, hasProgress: true });
  }

  async function travel(label: string, work?: () => void): Promise<void> {
    if (disposed) return;
    travelling = true;
    rebuilding = true;
    try {
      await loadingScreen.show(label, 'GENERATING SECTOR GEOMETRY', ctx.reduceFlashing);
      if (disposed) return;
      deps.overlay?.stop();
      // Never arm the distortion shader for a plain fade or an instant transition.
      fadeGoal = ctx.testMode || ctx.reduceFlashing || ctx.reducedMotion || isReducedMotion() ? 0 : 1;
      pipeline.controls.fade = fadeGoal;
      work?.();
      // A reload must not undo the travel or bring the tutorial back. Building blocks the page, so save first.
      if (work) await deps.persist().catch(reportError);
      await loadingScreen.setProgress(52, 'COMPILING MATERIALS & LIGHTING');
      if (disposed) return;
      await build();
      await loadingScreen.setProgress(92, 'SYNCHRONIZING ENTITIES');
      if (disposed) return;
      // The opaque overlay does the visible fade; end the shader fade so its stripes never show.
      fadeGoal = 0;
      pipeline.controls.fade = 0;
      loadingScreen.finish();
      arrive();
    } catch (reason) {
      // Half a level cannot be played.
      deps.onFatal(reason);
    } finally {
      travelling = false;
      rebuilding = false;
      fadeGoal = 0;
      pipeline.controls.fade = 0;
    }
  }

  return {
    get rebuilding() {
      return rebuilding;
    },
    get built() {
      return built;
    },
    get warming() {
      return warming;
    },
    get travelling() {
      return travelling;
    },
    frame,
    update: updateViews,
    fade(dt) {
      const c = pipeline.controls;
      c.fade += (fadeGoal - c.fade) * Math.min(1, dt / GAME.fade);
      if (Math.abs(fadeGoal - c.fade) < 0.002) c.fade = fadeGoal;
    },
    group() {
      if (!group && !rebuilding) group = findGroup();
      return group;
    },
    build,
    travel,
    dispose() {
      disposed = true;
      for (const v of views) v.dispose();
    },
  };
}
