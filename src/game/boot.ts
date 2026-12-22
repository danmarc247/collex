import { BUILD_LABEL } from '../build';
import './base.css';
import { applyLook } from '../engine/look';
import { createEngine } from '../engine/renderer';
import type { SceneId } from '../sim/actions';
import { ensureBuiltInSectorsRegistered } from '../sim/content/registerBuiltInSectors';
import { hasStartRequest } from './characterSession';
import { crashText } from './crashText';
import { createGame, type Game } from './game';
import { type GameHooks, stats } from './hooks';
import { type IntroLoader, startIntroLoader } from './hud/introLoader';
import { loadModules } from './registry';
import { adoptLegacySave, disableSaveCopies, loadRawSave, loadSettings, loadStory } from './storage';

/**
 * Entry point: reads the URL, starts the renderer, loads the pluggable modules and hands
 * everything to the game loop. Also owns the one crash path and the test hooks.
 */
const SCENES: readonly SceneId[] = ['reference', 'hub', 'tenement', 'foundry', 'stacks'];

const params = new URLSearchParams(location.search);
const testMode = params.get('test') === '1';
// Test mode ignores the stored character unless ?save=1 asks for it.
const useSaves = !testMode || params.get('save') === '1';
const forceWebGL = params.get('forceWebGL') === '1';
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const sceneParam = params.get('scene');
const scene = SCENES.includes(sceneParam as SceneId) ? (sceneParam as SceneId) : null;
// Start depth: the stacks floor, or the hub sector (0 to 4). Absent: the game decides.
const depthParam = Number.parseInt(params.get('depth') ?? '', 10);
const depth = Number.isFinite(depthParam) ? Math.max(0, depthParam) : null;
const zone = params.get('zone') ?? params.get('tileset') ?? null;
const qualityParam = params.get('quality');
const quality =
  qualityParam === 'minimal' ||
  qualityParam === 'low' ||
  qualityParam === 'mid' ||
  qualityParam === 'high' ||
  qualityParam === 'ultra'
    ? qualityParam
    : null;
const collapsePreview = params.get('collapse') === '1';
const worldUiNarrative = params.get('worldUiNarrative') === '1';
const exposeHooks = testMode || import.meta.env.DEV;

const hooks: GameHooks = {
  ready: false,
  error: null,
  faults: 0,
  snapshot: () => {
    throw new Error('not ready');
  },
  step: () => {},
  frame: async () => {},
  setActions: () => {},
  setCamera: async () => {},
  bench: async () => ({ cpuMs: stats([]), frameMs: stats([]), drawCalls: 0, triangles: 0 }),
  probe: () => ({ enemy: null, stations: [], exitOpen: false, openStation: null }),
  save: async () => {},
};
if (exposeHooks) window.__game = hooks;

let activeLoader: IntroLoader | null = null;
let activeGame: Game | null = null;

/** One crash path: sets the hook error, aborts the intro loader, and shows the HTML overlay. */
function fail(reason: unknown): void {
  activeLoader?.abort();
  const message = reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason);
  if (hooks.error === null) hooks.error = message;
  const overlay = document.getElementById('overlay');
  if (!overlay?.hidden) return;
  const text = crashText(reason);
  const title = document.createElement('p');
  title.textContent = text.title;
  const hint = document.createElement('p');
  hint.textContent = `${text.hint} (${BUILD_LABEL})`;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Reload';
  button.addEventListener('click', () => location.reload());
  overlay.replaceChildren(title, hint, button);
  overlay.hidden = false;
}
/**
 * Before the game is ready every uncaught error is fatal. Afterwards a failed sound or a blocked
 * storage call must not end the session: the game loop and the renderer report their own failures.
 */
function onUncaught(reason: unknown): void {
  if (!hooks.ready) {
    fail(reason);
    return;
  }
  hooks.faults++;
  console.warn(`fault ${hooks.faults} during play, the game goes on`, reason);
}
window.addEventListener('error', (e) => onUncaught(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => onUncaught(e.reason));

async function boot(): Promise<void> {
  ensureBuiltInSectorsRegistered();
  const loader = startIntroLoader(!testMode && !collapsePreview);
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
  // An older save is adopted before anything is read.
  const saved = (testMode ? Promise.resolve() : adoptLegacySave()).then(() =>
    Promise.all([
      loadSettings(),
      useSaves ? loadRawSave() : Promise.resolve(undefined),
      useSaves ? loadStory() : Promise.resolve(null),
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
  const [[settings, rawSave], modules] = await Promise.all([saved, pendingModules]);
  loader.setProgress(84, 'CALIBRATING 16 REGIONAL TILESETS');
  const game = await createGame({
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
    modules,
    quality,
    collapsePreview,
    worldUiNarrative,
    onFatal: fail,
    showFps: import.meta.env.DEV && !testMode,
  });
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
