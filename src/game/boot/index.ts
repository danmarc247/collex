import '../base.css';
import { startLoaderSound } from '../../engine/audio/startup';
import { applyLook } from '../../engine/look';
import { createEngine } from '../../engine/renderer';
import { ensureBuiltInSectorsRegistered } from '../../sim/sectors/registerBuiltInSectors';
import { activeReview as review } from '../contracts/reviews';
import { getActiveSlot, loadRoster } from '../contracts/rosterStorage';
import { bindPreloadRenderer, createGame, type Game, hasStartRequest, reloadAndStart } from '../game';
import { preloadTitleMenu } from '../hud';
import { type IntroLoader, startIntroLoader } from '../overlays/introLoader';
import {
  adoptLegacySave,
  disableSaveCopies,
  hasStoredSettings,
  loadRawSave,
  loadSettings,
  loadStory,
  type Recovery,
  resetOldCharacters,
  storeSettings,
} from '../storage';
import { installCrashPath } from './crashPath';
import { restartAfterDeviceLoss } from './deviceLoss';
import { runGpuAutoCalibration } from './gpuAutoCalibrate';
import { warmHudPaint } from './paintWarmup';
import { readBootParams } from './params';
import { guardPendingAudio } from './pendingAudio';
import { createPendingHooks } from './pendingHooks';
import { loadModules, loadViews } from './registry';

/**
 * Entry point: reads the URL, starts the renderer, loads the pluggable modules and hands
 * everything to the game loop. The settings, the crash path and the test hooks are in `boot/`.
 */
const {
  testMode,
  useSaves: requestedSaves,
  forceWebGL,
  seed,
  scene,
  depth,
  zone,
  quality,
  collapsePreview,
  testTitle,
  worldUiNarrative,
} = readBootParams(location.search);

const useSaves = !review && requestedSaves;
let removeBanner: (() => void) | undefined;
const hooks = createPendingHooks();
if (testMode || import.meta.env.DEV) window.__game = hooks;

let activeLoader: IntroLoader | null = null;
let activeGame: Game | null = null;
const fatal = new AbortController();
let replaced = false;
let activeRenderer: Awaited<ReturnType<typeof createEngine>>['renderer'] | undefined;
const reportFailure = installCrashPath(
  hooks,
  (reason) => {
    fatal.abort(reason);
    activeLoader?.abort();
  },
  fatal.signal,
);

function fail(reason: unknown) {
  if (!replaced) reportFailure(reason);
}

async function disposeRenderer(renderer: typeof activeRenderer): Promise<void> {
  if (!renderer) return;
  await import('../../engine/assets').then(({ disposeKtx2Loader }) => disposeKtx2Loader()).catch(() => {});
  await import('../view/level/atmosphere/environment')
    .then(({ disposeNeonEnvironment }) => disposeNeonEnvironment(renderer))
    .catch(() => {});
  await renderer.dispose();
}

async function boot(): Promise<void> {
  ensureBuiltInSectorsRegistered();
  // Overlap stored-settings check with loader/engine startup instead of blocking boot on serial IDB I/O.
  const firstVisitCalibrationP =
    !testMode && !review && !quality
      ? hasStoredSettings()
          .then((has) => !has)
          .catch(() => false)
      : Promise.resolve(false);
  if (review) {
    removeBanner = (await import('../overlays/reviewBanner')).showReviewBanner(review);
  }
  fatal.signal.throwIfAborted();
  const options = loadSettings();
  let stopSound: (() => void) | undefined;
  const loader = startIntroLoader(
    !review && !testMode && !collapsePreview,
    () => stopSound?.(),
    options.then((settings) => settings.reduceFlashing),
  );
  if (document.body.classList.contains('intro-active')) stopSound = startLoaderSound(options);
  activeLoader = loader;
  const paintWarmed = warmHudPaint(document.body, fatal.signal);
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud') as HTMLElement;
  loader.step('card');
  // Downloads run beside renderer start-up and are awaited where they are needed.
  // The title screen needs no level: the game fetches those files after it is shown.
  if (review || testMode || collapsePreview || hasStartRequest()) {
    import('../../engine/assets/loader')
      .then((assets) => assets.preloadCoreAssets())
      .catch((reason) => console.warn('asset preload unavailable', reason));
  } else {
    // Pre-fetch the Title/Roster chunk alongside renderer startup to avoid a serial waterfall hop.
    void preloadTitleMenu();
  }
  if (testMode || review) disableSaveCopies();
  let recovery: Recovery | undefined;
  // Retire incompatible characters before considering any legacy save.
  const prepare =
    review || testMode || collapsePreview
      ? Promise.resolve()
      : resetOldCharacters().then(() => adoptLegacySave());
  const saved = prepare.then(() =>
    Promise.all([
      options,
      useSaves
        ? loadRawSave(undefined, (notice) => {
            recovery = notice;
          })
        : Promise.resolve(undefined),
      useSaves ? loadStory() : Promise.resolve(null),
      review ? null : getActiveSlot(loadRoster()),
    ]),
  );
  const pendingModules = loadModules({
    testMode,
    seed: review?.seed ?? seed,
    story: saved.then(([, , story]) => story),
    base: import.meta.env.BASE_URL,
    warn: (name, reason) => console.warn(`module ${name} unavailable`, reason),
  });
  const handOverAudio = guardPendingAudio(pendingModules, fatal.signal);
  // A failed read is reported by the await below; this only stops an early unhandled rejection.
  saved.catch(() => {});

  const { renderer, backend } = await createEngine(canvas, forceWebGL);
  if (fatal.signal.aborted) {
    bindPreloadRenderer(null);
    await disposeRenderer(renderer);
    return;
  }
  activeRenderer = renderer;
  applyLook(renderer);
  if (!testMode) bindPreloadRenderer(renderer);
  renderer.onDeviceLost = (info) => {
    // Hot replacement disposes the renderer itself. Tests and reviews keep the fault screen.
    const recover = useSaves && !replaced && !fatal.signal.aborted;
    fail(new Error(`device lost: ${info.message}`));
    if (!recover) return;
    void restartAfterDeviceLoss({
      flow: () => activeGame?.snapshot().flow,
      save: async () => activeGame?.save(),
      reloadAndStart,
      storage: window.sessionStorage,
      now: Date.now,
    });
  };

  const calibratedTier = (await firstVisitCalibrationP)
    ? runGpuAutoCalibration(renderer, backend)
    : undefined;
  loader.step('modules');
  const [[loadedSettings, rawSave, , loadedSlot], modules] = await Promise.all([saved, pendingModules]);
  if (review?.id === 'sound-comparison' && modules.audio) {
    (await import('../overlays/soundComparison')).showSoundComparison(modules.audio);
  }
  if (review?.id === 'effect-states' && modules.audio) {
    (await import('../overlays/effectReview')).showEffectReview(modules.audio, loadedSettings);
  }
  loader.step('game');
  fatal.signal.throwIfAborted();
  const settings = calibratedTier ? { ...loadedSettings, quality: calibratedTier } : loadedSettings;
  if (calibratedTier) void storeSettings(settings).catch(() => {});
  const game = await createGame({
    fatalSignal: fatal.signal,
    canvas,
    hudRoot,
    renderer,
    backend,
    testMode,
    useSaves,
    review,
    seed: review?.seed ?? seed,
    scene,
    depth,
    zone,
    settings,
    rawSave,
    loadedSlot,
    recovery,
    modules,
    quality,
    collapsePreview,
    testTitle,
    worldUiNarrative,
    onFatal: fail,
    onLoading: (step, part) => loader.step(step, part),
    showFps: import.meta.env.DEV && !testMode,
  });
  handOverAudio();
  paintWarmed();
  if (fatal.signal.aborted) {
    game.dispose();
    return;
  }
  activeGame = game;
  loader.finish();
  Object.assign(hooks, {
    snapshot: game.snapshot,
    step: game.step,
    frame: game.frame,
    setActions: game.setActions,
    setCamera: game.setCamera,
    bench: game.bench,
    probe: game.probe,
    save: game.save,
  });
  hooks.ready = true;
}

boot().catch(fail);

// Vite HMR hot-swap: live-replace pluggable view modules without restarting the ECS world or losing state.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    removeBanner?.();
    replaced = true;
    fatal.abort();
    bindPreloadRenderer(null);
    activeLoader?.dispose();
    activeGame?.dispose();
    activeGame = null;
    return disposeRenderer(activeRenderer);
  });
  import.meta.hot.accept(['./registry.ts', '../view/level/index.ts', '../view/actors/index.ts'], async () => {
    if (!activeGame) return;
    try {
      const next = await loadViews({
        warn(name, cause) {
          throw new Error(`hot-swap module ${name} unavailable`, { cause });
        },
      });
      if (!replaced) await activeGame.hotSwapViews(next);
    } catch (err) {
      if (replaced) return;
      console.warn('hot-swap failed, reloading', err);
      import.meta.hot?.invalidate();
    }
  });
}
