/** The views of the current level, and the change from one level to the next behind the loading screen. */
import type * as THREE from 'three/webgpu';
import { residencyTracker } from '../../engine/assets/residency';
import type { Pipeline } from '../../engine/look';
import { isReducedMotion } from '../../engine/reducedMotion';
import { createSceneShelf } from '../../engine/sceneShelf';
import { revealForWarmup } from '../../engine/warmup';
import { resolveTileset } from '../../shared/tilesets';
import { isCombatWarmed, warmCombat } from '../../sim/combatWarmup';
import type { SimEvent } from '../../sim/world/events';
import { type Sim, STEP } from '../../sim/world/sim';
import { ARRIVALS, type CameraRig } from '../camera';
import type { Flow } from '../flow';
import type { HudSync } from '../hudSync';
import type { OrbitalTransitionOverlay } from '../overlays/orbitalTransitionOverlay';
import type { ZonePreloadOverlay } from '../overlays/zonePreloadOverlay';
import { finishEntryAssets } from '../view/entryAssets';
import type { FrameInfo, View, ViewContext } from '../view/types';
import type { HeroPosition } from './heroPosition';
import type { GameModules, ViewFactory } from './modules';
import type { PlaceDownloads } from './placeDownloads';
import { settleArrival } from './settleArrival';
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
  /** The level's part of the scene, once there is one. */
  group(): THREE.Object3D | null;
  /** Builds the views for the level the simulation is in now. */
  build(next?: ViewFactory[]): Promise<void>;
  /**
   * Before the title: builds, compiles and draws the first place once, unseen, then keeps it out of the scene. A
   * start in this very level only puts it back; from any other level it is disposed.
   */
  rehearse(step: (id: 'build' | 'shaders') => void): Promise<void>;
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
  previousOpening?: boolean;
  downloads: PlaceDownloads | null;
  persist(): Promise<void>;
  onFatal(reason: unknown): void;
}): LevelViews {
  const { sim, scene, rig, pipeline, ctx, modules, flow, hero, terminal, loadingScreen, downloads } = deps;
  const frame: FrameInfo = { tick: 0, alpha: 1, time: 0, dt: STEP, focus: hero.focus, azimuth: 0 };
  let views: View[] = [];
  const shelf = createSceneShelf<View>(scene);
  let group: THREE.Object3D | null = null;
  let rebuilding = false;
  let built = false;
  let warming = false;
  let combatReady = false;
  let travelling = false;
  let disposed = false;
  let released = false;
  let deferredDownloadTimer: ReturnType<typeof setTimeout> | null = null;
  const cancelDeferredDownload = (): void => {
    if (deferredDownloadTimer === null) return;
    clearTimeout(deferredDownloadTimer);
    deferredDownloadTimer = null;
  };
  function releaseFactories() {
    if (released) return;
    released = true;
    for (const make of modules.views) make.release?.();
  }

  const findGroup = (): THREE.Object3D | null => scene.getObjectByName('level') ?? null;

  const updateViews = (events: readonly SimEvent[]): void => {
    for (const v of views) v.update(sim, events, frame);
  };

  const attachEntryAssets = () =>
    finishEntryAssets(() => {
      if (disposed) return;
      frame.dt = 0;
      updateViews([]);
    });

  const arrivalKind = (preparing = false): keyof typeof ARRIVALS | null => {
    if (ctx.testMode || (!preparing && flow.state !== 'playing') || ctx.reducedMotion || isReducedMotion())
      return null;
    if (sim.level.zoneId === 'wet_room_finale') return 'finale';
    return sim.level.zoneId === 'zone0_prologue'
      ? deps.previousOpening
        ? 'previousOpening'
        : 'opening'
      : sim.level.theme === 'hub'
        ? 'hub'
        : 'zone';
  };

  const waitAnimationFrame = (): Promise<void> =>
    typeof requestAnimationFrame === 'function'
      ? new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        })
      : Promise.resolve();

  const yieldFrame = async (): Promise<void> => {
    if (ctx.testMode) return;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  };

  // Start both clocks together, after compilation and the final loading frame.
  const arrive = () => {
    const kind = arrivalKind();
    if (!kind) return;
    const at = hero.at(1);
    rig.startFlyby(at.x, at.z, kind, () => performance.now());
    // Count from the actual reveal, even if the loading circle needed longer to finish.
    const delayMs = Math.round(ARRIVALS[kind].seconds * 1000) + 120;
    deferredDownloadTimer = setTimeout(() => {
      deferredDownloadTimer = null;
      if (!disposed) downloads?.shown(sim, { onTitle: false, hasProgress: true });
    }, delayMs);

    if (!ctx.reduceFlashing) deps.overlay?.play({ durationMs: ARRIVALS[kind].seconds * 1000 });
  };

  const warm = async (): Promise<void> => {
    warming = true;
    // Only pale Zones have enough light from their surroundings for a shade in it to show.
    pipeline.useContactShade?.(resolveTileset(sim.level).whiteMode);
    const restore = revealForWarmup(scene);
    try {
      await pipeline.warm();
    } finally {
      restore();
      warming = false;
    }
  };

  // Once per session on combat zones, after yielding once so asset fetches dispatch first.
  async function prepareCombat(): Promise<void> {
    if (combatReady || sim.level.theme === 'hub') return;
    if (isCombatWarmed()) {
      combatReady = true;
      return;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (disposed || combatReady) return;
    warmCombat();
    combatReady = true;
  }

  // A sibling may still resolve after another factory failed or the session ended.
  let cancelPending: (() => void) | undefined;
  async function prepareViews(): Promise<View[] | null> {
    const ready: View[] = [];
    const controller = new AbortController();
    const { signal } = controller;
    const cancel = () => {
      if (signal.aborted) return;
      controller.abort();
      for (const view of ready) view.dispose();
      ready.length = 0;
    };
    cancelPending = cancel;
    try {
      const pending = Promise.all(
        modules.views.map(async (make) => {
          const view = await make(ctx, sim, signal);
          if (signal.aborted) view.dispose();
          else ready.push(view);
          return view;
        }),
      );
      const [result] = await Promise.all([pending, prepareCombat()]);
      return signal.aborted ? null : result;
    } catch (reason) {
      cancel();
      if (disposed) return null;
      throw reason;
    } finally {
      if (cancelPending === cancel) cancelPending = undefined;
    }
  }

  function clearViews(): void {
    cancelPending?.();
    for (const v of views) v.dispose();
    views = [];
    group = null;
  }

  // One build at a time: a second one would dispose what the first is still compiling.
  let running: Promise<void> | null = null;
  let journey: Promise<void> | null = null;

  async function buildUnlocked(next?: ViewFactory[]): Promise<void> {
    if (disposed) return;
    if (next && rebuilding) throw new Error('Cannot replace views during a level transition');
    while (running) {
      cancelPending?.();
      await running;
    }
    if (disposed) return;
    let finished!: () => void;
    running = new Promise((resolve) => {
      finished = resolve;
    });
    rebuilding = true;
    try {
      await rebuild(next);
    } catch (reason) {
      // A partial scene cannot be played. Drop its shared actor pool as well.
      clearViews();
      releaseFactories();
      throw reason;
    } finally {
      // The journey goes on until the loading screen is gone.
      rebuilding = travelling;
      running = null;
      finished();
    }
  }

  /** External builds serialize behind any active `travel()` journey so neither races the other. */
  async function build(next?: ViewFactory[]): Promise<void> {
    if (disposed) return;
    if (next && (rebuilding || journey)) throw new Error('Cannot replace views during a level transition');
    while (journey) await journey;
    if (disposed) return;
    return buildUnlocked(next);
  }

  async function rebuild(next?: ViewFactory[]): Promise<void> {
    built = true;
    cancelDeferredDownload();
    downloads?.pause();
    deps.tension.levelChanged();
    clearViews();
    const kept = shelf.take(sim.level);
    if (next) {
      if (!released) for (const make of modules.views) if (!next.includes(make)) make.release?.();
      modules.views = next;
    }
    released = false;
    terminal.remove();
    deps.hudSync.reset();
    residencyTracker.enterPlace(resolveTileset(sim.level).id);
    const prepared = kept ?? (await prepareViews());
    if (!prepared) return;
    if (disposed) {
      for (const view of prepared) view.dispose();
      return;
    }
    views = prepared;
    // Before the first draw uploads the new textures, so the old ones never add to the peak.
    residencyTracker.evictOldPlaces();
    await yieldFrame();
    if (disposed) return;
    group = findGroup();
    terminal.place();
    modules.audio?.setScene(sim.level.theme, sim.level.depth, sim.level.lights, resolveTileset(sim.level).id);
    const at = hero.at(1);
    rig.snap(at.x, at.z);
    const kind = travelling ? arrivalKind() : null;
    if (kind) rig.previewFlybyStart?.(at.x, at.z, kind);
    // One update builds the figures around the start (from the pulled-back fly-by pose when
    // arriving), then everything the level can show compiles while the screen is still covered.
    frame.focus = at;
    frame.dt = 0;
    updateViews([]);
    await yieldFrame();
    if (disposed) return;
    const attached = await attachEntryAssets();
    if (disposed) return;
    await yieldFrame();
    if (disposed) return;
    if (travelling) await loadingScreen.step('shaders');
    if (disposed) return;
    // A shelved scene already compiled its hidden variants. Still draw the arrival pose below.
    if (!kept || attached) await warm();
    if (disposed) return;
    if (travelling) await loadingScreen.step('settle');
    if (disposed) return;
    if (kind) {
      if (typeof requestAnimationFrame === 'function' && pipeline.render) {
        // The regular loop continues painting the HUD but must not overwrite the entry camera.
        warming = true;
        try {
          await settleArrival(
            () => new Promise((resolve) => requestAnimationFrame(resolve)),
            () => {
              if (disposed) return false;
              rig.previewFlybyStart?.(at.x, at.z, kind);
              frame.dt = 0;
              frame.focus = at;
              updateViews([]);
              pipeline.render();
              return true;
            },
            async () => {
              await pipeline.waitForGPU?.();
            },
          );
        } finally {
          warming = false;
        }
      }
    } else {
      downloads?.shown(sim, { onTitle: false, hasProgress: true });
    }
  }

  async function rehearse(step: (id: 'build' | 'shaders') => void): Promise<void> {
    if (disposed || built || running || journey) return;
    rebuilding = true;
    let ready = false;
    shelf.mark();
    try {
      step('build');
      residencyTracker.enterPlace(resolveTileset(sim.level).id);
      const prepared = await prepareViews();
      if (!prepared || disposed) return;
      views = prepared;
      await yieldFrame();
      if (disposed) return;
      const at = hero.at(1);
      rig.snap(at.x, at.z);
      const kind = arrivalKind(true);
      if (kind) rig.previewFlybyStart?.(at.x, at.z, kind);
      frame.focus = at;
      frame.dt = 0;
      updateViews([]);
      await yieldFrame();
      if (disposed) return;
      await attachEntryAssets();
      if (disposed) return;
      await yieldFrame();
      if (disposed) return;
      step('shaders');
      await warm();
      if (disposed) return;
      pipeline.render?.();
      await waitAnimationFrame();
      ready = !disposed;
    } catch (reason) {
      // Only a preparation: the start builds the place again and reports what is wrong with it.
      console.warn('first place not prepared', reason);
    } finally {
      if (ready) {
        shelf.put(sim.level, views);
        views = [];
      }
      clearViews();
      rebuilding = false;
    }
  }

  // A second journey starts when the first has arrived, so neither changes the level under the other.
  async function travel(label: string, work?: () => void): Promise<void> {
    while (journey) await journey;
    if (disposed) return;
    journey = go(label, work);
    try {
      await journey;
    } finally {
      journey = null;
    }
  }

  async function go(label: string, work?: () => void): Promise<void> {
    travelling = true;
    rebuilding = true;
    try {
      await loadingScreen.show(label, ctx.reduceFlashing);
      if (disposed) return;
      if (running) await running;
      if (disposed) return;
      deps.overlay?.stop();
      work?.();
      // Persist in parallel with view building; awaited before finish() to preserve reload durability.
      const persisted = work ? deps.persist().catch(reportError) : Promise.resolve();
      await loadingScreen.step('build');
      if (disposed) return;
      await buildUnlocked();
      await persisted;
      if (disposed) return;
      // The camera starts to turn as the circle opens onto the place.
      await loadingScreen.finish(sim.level.theme === 'hub');
      if (disposed) return;
      arrive();
    } catch (reason) {
      // Half a level cannot be played. Dismiss the preload curtain so the fault overlay is visible.
      loadingScreen.dispose();
      deps.onFatal(reason);
    } finally {
      travelling = false;
      rebuilding = false;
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
    group() {
      if (!group && !rebuilding) group = findGroup();
      return group;
    },
    build,
    rehearse,
    travel,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelDeferredDownload();
      clearViews();
      for (const view of shelf.take(sim.level) ?? []) view.dispose();
      releaseFactories();
    },
  };
}
