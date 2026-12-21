import { BUILD_LABEL } from '../build';
import './base.css';
import { applyLook } from '../engine/look';
import { createEngine } from '../engine/renderer';
import type { SceneId } from '../sim/actions';
import { ensureBuiltInSectorsRegistered } from '../sim/content/registerBuiltInSectors';
import { createGame, type Game } from './game';
import { type GameHooks, stats } from './hooks';
import { showFlashNotice } from './hud/flashNotice';
import { type IntroLoader, startIntroLoader } from './hud/introLoader';
import { loadModules } from './registry';
import {
  adoptLegacySave,
  hasStoredSettings,
  loadRawSave,
  loadSettings,
  loadStory,
  storeSettings,
} from './storage';

/**
 * Entry point: reads the URL, starts the renderer, loads the pluggable modules and hands
 * everything to the game loop. Also owns the one crash path and the test hooks.
 */
const SCENES: readonly SceneId[] = ['reference', 'hub', 'tenement', 'foundry', 'stacks'];
const CRASH = {
  title: 'System fault detected.',
  hint: 'An unexpected fault occurred. Reloading usually resolves it.',
  reload: 'Reload',
} as const;

const params = new URLSearchParams(location.search);
const testMode = params.get('test') === '1';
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
  snapshot: () => {
    throw new Error('not ready');
  },
  step: () => {},
  frame: async () => {},
  setActions: () => {},
  setCamera: async () => {},
  bench: async () => ({ cpuMs: stats([]), frameMs: stats([]), drawCalls: 0, triangles: 0 }),
  probe: () => ({ enemy: null, stations: [], exitOpen: false, openStation: null }),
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
  const title = document.createElement('p');
  title.textContent = CRASH.title;
  const hint = document.createElement('p');
  hint.textContent = `${CRASH.hint} (${BUILD_LABEL})`;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = CRASH.reload;
  button.addEventListener('click', () => location.reload());
  overlay.replaceChildren(title, hint, button);
  overlay.hidden = false;
}
window.addEventListener('error', (e) => fail(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

/** First start: nothing that moves or flickers is drawn before the notice is confirmed. */
async function confirmFlashNotice(): Promise<void> {
  if (testMode || (await hasStoredSettings())) return;
  const settings = await loadSettings();
  await storeSettings({ ...settings, reduceFlashing: await showFlashNotice(settings.reduceFlashing) });
}

async function boot(): Promise<void> {
  ensureBuiltInSectorsRegistered();
  await confirmFlashNotice();
  const loader = startIntroLoader(!testMode && !collapsePreview);
  activeLoader = loader;
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud') as HTMLElement;
  loader.setProgress(24, 'INITIALIZING WEBGPU PIPELINE');
  const { renderer, backend } = await createEngine(canvas, forceWebGL);
  applyLook(renderer);
  renderer.onDeviceLost = (info) => fail(new Error(`device lost: ${info.message}`));

  loader.setProgress(52, 'LOADING HEX LATTICE & AUDIO ENGINE');
  if (!testMode) await adoptLegacySave();
  const [settings, rawSave, story] = await Promise.all([
    loadSettings(),
    testMode ? Promise.resolve(undefined) : loadRawSave(),
    testMode ? Promise.resolve(null) : loadStory(),
  ]);
  const modules = await loadModules({
    testMode,
    seed,
    story,
    base: import.meta.env.BASE_URL,
    warn: (name, reason) => console.warn(`module ${name} unavailable`, reason),
  });
  loader.setProgress(84, 'CALIBRATING 16 REGIONAL TILESETS');
  const game = await createGame({
    canvas,
    hudRoot,
    renderer,
    backend,
    testMode,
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
