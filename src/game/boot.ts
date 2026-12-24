import './base.css';
import { startLoaderSound } from '../engine/audio/startup';
import { applyLook } from '../engine/look';
import { createEngine } from '../engine/renderer';
import { ensureBuiltInSectorsRegistered } from '../sim/sectors/registerBuiltInSectors';
import { installCrashPath } from './boot/crashPath';
import { restartAfterDeviceLoss } from './boot/deviceLoss';
import { warmHudPaint } from './boot/paintWarmup';
import { readBootParams } from './boot/params';
import { guardPendingAudio } from './boot/pendingAudio';
import { createPendingHooks } from './boot/pendingHooks';
import { hasStartRequest, reloadAndStart } from './characterSession';
import { activeReview as review } from './contracts/reviews';
import { createGame, type Game } from './game';
import { showFlashNotice } from './hud/flashNotice';
import { type IntroLoader, startIntroLoader } from './hud/introLoader';
import { showReviewBanner } from './hud/reviewBanner';
import { loadModules, loadViews } from './registry';
import { getActiveSlot, loadRoster } from './rosterStorage';
import {
  adoptLegacySave,
  disableSaveCopies,
  hasStoredSettings,
  loadRawSave,
  loadSettings,
  loadStory,
  resetOldCharacters,
  storeSettings,
} from './storage';
import type { Recovery } from './storage/recovery';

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
const removeBanner = review ? showReviewBanner(review) : undefined;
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

/** First start: nothing that moves or flickers is drawn before the notice is confirmed. */
async function confirmFlashNotice(): Promise<void> {
  if (testMode || (await hasStoredSettings())) return;
  const settings = await loadSettings();
  await storeSettings({
    ...settings,
    reduceFlashing: await showFlashNotice(settings.reduceFlashing, document.body, fatal.signal),
  });
}

async function boot(): Promise<void> {
  ensureBuiltInSectorsRegistered();
  if (!review) await confirmFlashNotice();
  fatal.signal.throwIfAborted();
  const options = review
    ? loadSettings().then(async (settings) => ({
        ...settings,
        reduceFlashing: await showFlashNotice(settings.reduceFlashing, document.body, fatal.signal),
      }))
    : loadSettings();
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
  loader.setProgress(24, 'INITIALIZING WEBGPU PIPELINE');
  // Downloads run beside renderer start-up and are awaited where they are needed.
  // The title screen needs no level: the game fetches those files after it is shown.
  if (review || testMode || collapsePreview || hasStartRequest()) {
    import('../engine/assets/loader')
      .then((assets) => assets.preloadCoreAssets())
      .catch((reason) => console.warn('asset preload unavailable', reason));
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
    await renderer.dispose();
    return;
  }
  activeRenderer = renderer;
  applyLook(renderer);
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

  loader.setProgress(52, 'LOADING HEX LATTICE & AUDIO ENGINE');
  const [[settings, rawSave, , loadedSlot], modules] = await Promise.all([saved, pendingModules]);
  loader.setProgress(84, 'CALIBRATING 16 REGIONAL TILESETS');
  fatal.signal.throwIfAborted();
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
    activeLoader?.dispose();
    activeGame?.dispose();
    activeGame = null;
    return activeRenderer?.dispose();
  });
  import.meta.hot.accept(['./registry.ts', './view/level/index.ts', './view/actors/index.ts'], async () => {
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
