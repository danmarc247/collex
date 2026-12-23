import './base.css';
import { startLoaderSound } from '../engine/audio/startup';
import { applyLook } from '../engine/look';
import { createEngine } from '../engine/renderer';
import { ensureBuiltInSectorsRegistered } from '../sim/content/registerBuiltInSectors';
import { installCrashPath } from './boot/crashPath';
import { readBootParams } from './boot/params';
import { createPendingHooks } from './boot/pendingHooks';
import { hasStartRequest } from './characterSession';
import { createGame, type Game } from './game';
import { showFlashNotice } from './hud/flashNotice';
import { type IntroLoader, startIntroLoader } from './hud/introLoader';
import { loadModules } from './registry';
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
  useSaves,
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

const hooks = createPendingHooks();
if (testMode || import.meta.env.DEV) window.__game = hooks;

let activeLoader: IntroLoader | null = null;
let activeGame: Game | null = null;
const fatal = new AbortController();
const fail = installCrashPath(hooks, (reason) => {
  fatal.abort(reason);
  activeLoader?.abort();
});

/** First start: nothing that moves or flickers is drawn before the notice is confirmed. */
async function confirmFlashNotice(): Promise<void> {
  if (testMode || (await hasStoredSettings())) return;
  const settings = await loadSettings();
  await storeSettings({ ...settings, reduceFlashing: await showFlashNotice(settings.reduceFlashing) });
}

async function boot(): Promise<void> {
  ensureBuiltInSectorsRegistered();
  await confirmFlashNotice();
  const options = loadSettings();
  let stopSound: (() => void) | undefined;
  const loader = startIntroLoader(!testMode && !collapsePreview, () => stopSound?.());
  if (document.body.classList.contains('intro-active')) stopSound = startLoaderSound(options);
  activeLoader = loader;
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud') as HTMLElement;
  loader.setProgress(24, 'INITIALIZING WEBGPU PIPELINE');
  // Downloads run beside renderer start-up and are awaited where they are needed.
  // The title screen needs no level: the game fetches those files after it is shown.
  if (testMode || collapsePreview || hasStartRequest()) {
    import('../engine/assets/loader')
      .then((assets) => assets.preloadCoreAssets())
      .catch((reason) => console.warn('asset preload unavailable', reason));
  }
  if (testMode) disableSaveCopies();
  let recovery: Recovery | undefined;
  // Retire incompatible characters before considering any legacy save.
  const prepare =
    testMode || collapsePreview ? Promise.resolve() : resetOldCharacters().then(() => adoptLegacySave());
  const saved = prepare.then(() =>
    Promise.all([
      options,
      useSaves
        ? loadRawSave(undefined, (notice) => {
            recovery = notice;
          })
        : Promise.resolve(undefined),
      useSaves ? loadStory() : Promise.resolve(null),
      getActiveSlot(loadRoster()),
    ]),
  );
  const pendingModules = loadModules({
    testMode,
    seed,
    story: saved.then(([, , story]) => story),
    base: import.meta.env.BASE_URL,
    warn: (name, reason) => console.warn(`module ${name} unavailable`, reason),
  });
  // A failed read is reported by the await below; this only stops an early unhandled rejection.
  saved.catch(() => {});

  const { renderer, backend } = await createEngine(canvas, forceWebGL);
  applyLook(renderer);
  renderer.onDeviceLost = (info) => fail(new Error(`device lost: ${info.message}`));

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
    seed,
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
  fatal.signal.throwIfAborted();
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
  import.meta.hot.accept(['./registry.ts', './view/level/index.ts', './view/actors/index.ts'], async () => {
    if (!activeGame) return;
    try {
      const next = await loadModules({
        testMode,
        seed,
        story: null,
        base: import.meta.env.BASE_URL,
        warn: (name, reason) => console.warn(`hot-swap module ${name} unavailable`, reason),
      });
      await activeGame.hotSwapViews(next.views);
    } catch (err) {
      console.warn('hot-swap failed, reloading', err);
      import.meta.hot?.invalidate();
    }
  });
}
