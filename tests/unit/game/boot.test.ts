/**
 * The entry point `boot.ts` with the renderer, the game, the loader and storage replaced
 * (openspec/specs/boot-and-loader and test-hooks).
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { GameHooks } from '../../../src/game/hooks';

const boot = vi.hoisted(() => ({
  log: [] as string[],
  engine: null as null | (() => Promise<unknown>),
  renderer: {} as { onDeviceLost?: (info: { message: string }) => void },
  gameOptions: undefined as undefined | Record<string, unknown>,
  loader: undefined as unknown,
  flow: 'playing',
  save: vi.fn(async () => {}),
  reloadAndStart: vi.fn(async (saved: Promise<void>) => saved),
  loadRawSave: vi.fn(async () => undefined),
  loadStory: vi.fn(async () => null),
}));

vi.mock('../../../src/engine/audio/startup', () => ({ startLoaderSound: () => () => {} }));
vi.mock('../../../src/engine/look', () => ({ applyLook: () => {} }));
vi.mock('../../../src/engine/renderer', () => ({
  createEngine: () => boot.engine?.() ?? Promise.resolve({ renderer: boot.renderer, backend: 'webgl2' }),
}));
vi.mock('../../../src/engine/assets/loader', () => ({ preloadCoreAssets: async () => {} }));
vi.mock('../../../src/sim/sectors/registerBuiltInSectors', () => ({
  ensureBuiltInSectorsRegistered: () => {},
}));
vi.mock('../../../src/game/characterSession', () => ({
  hasStartRequest: () => false,
  reloadAndStart: boot.reloadAndStart,
}));
vi.mock('../../../src/game/game', () => ({
  createGame: async (options: Record<string, unknown>) => {
    boot.gameOptions = options;
    boot.log.push(`game created, ready ${(window as { __game?: GameHooks }).__game?.ready}`);
    return { save: boot.save, snapshot: () => ({ flow: boot.flow }), dispose() {} };
  },
}));
vi.mock('../../../src/game/hud/introLoader', () => ({
  startIntroLoader: (enabled: boolean) => {
    boot.loader = enabled;
    return {
      setProgress() {},
      finish: () => boot.log.push(`loader finish, ready ${(window as { __game?: GameHooks }).__game?.ready}`),
      abort() {},
      dispose() {},
    };
  },
}));
// Tested in a real page (tests/browser/paintWarmup.browser.test.ts).
vi.mock('../../../src/game/boot/paintWarmup', () => ({
  warmHudPaint: (parent: unknown, signal: AbortSignal) => {
    boot.log.push(`paint mark on the page: ${parent === document.body}, aborted ${signal.aborted}`);
    return () => boot.log.push('paint mark gone');
  },
}));
vi.mock('../../../src/game/registry', () => ({
  loadModules: async () => ({ audio: null, narrator: null, views: [] }),
  loadViews: async () => [],
}));
vi.mock('../../../src/game/storage', () => ({
  adoptLegacySave: async () => {},
  disableSaveCopies: () => {},
  hasStoredSettings: async () => true,
  loadRawSave: boot.loadRawSave,
  loadSettings: async () => ({ reduceFlashing: false }),
  loadStory: boot.loadStory,
  resetOldCharacters: async () => {},
  storeSettings: async () => {},
}));

interface Node {
  textContent: string;
  children: Node[];
  hidden: boolean;
}
const element = (): Node & Record<string, unknown> => {
  const node = {
    textContent: '',
    children: [] as Node[],
    hidden: true,
    append: (...more: Node[]) => void node.children.push(...more),
    replaceChildren: (...next: Node[]) => void node.children.splice(0, node.children.length, ...next),
    addEventListener() {},
  };
  return node;
};
let overlay: ReturnType<typeof element>;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  Object.assign(boot, { log: [], engine: null, renderer: {}, gameOptions: undefined, loader: undefined });
  boot.flow = 'playing';
  overlay = element();
  const page: Record<string, ReturnType<typeof element>> = { game: element(), hud: element(), overlay };
  const kept = new Map<string, string>();
  vi.stubGlobal(
    'window',
    Object.assign(new EventTarget(), {
      sessionStorage: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => void kept.set(key, value),
      },
    }),
  );
  vi.stubGlobal('document', {
    getElementById: (id: string) => page[id] ?? null,
    createElement: element,
    body: { classList: { contains: () => false } },
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const hooks = () => (window as unknown as { __game?: GameHooks }).__game;
const text = (node: Node): string => node.textContent + node.children.map(text).join(' ');

async function open(search: string): Promise<void> {
  vi.stubGlobal('location', { search, reload: vi.fn() });
  await import('../../../src/game/boot');
  await vi.waitFor(() => expect(hooks()?.ready || hooks()?.error).toBeTruthy());
}

test('Normal boot: ready becomes true only after the game exists and the loader was told to finish', async () => {
  await open('');
  expect(boot.log).toEqual([
    'paint mark on the page: true, aborted false',
    'game created, ready false',
    'paint mark gone',
    'loader finish, ready false',
  ]);
  expect(hooks()?.ready).toBe(true);
  expect(boot.loader).toBe(true);
});

test('Test boot: ?test=1 reads no save and no story and starts the game from the seed', async () => {
  await open('?test=1&seed=7');
  expect(boot.loadRawSave).not.toHaveBeenCalled();
  expect(boot.loadStory).not.toHaveBeenCalled();
  expect(boot.gameOptions).toMatchObject({ testMode: true, useSaves: false, seed: 7, rawSave: undefined });
});

test('a page without ?test=1 does read the save and the story', async () => {
  await open('');
  expect(boot.loadRawSave).toHaveBeenCalledOnce();
  expect(boot.loadStory).toHaveBeenCalledOnce();
});

test('Collapse preview: ?collapse=1 asks for no intro loader', async () => {
  await open('?collapse=1');
  expect(boot.loader).toBe(false);
});

test('Production page: without test=1 a production build publishes no window.__game', async () => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal('location', { search: '' });
  await import('../../../src/game/boot');
  await vi.waitFor(() => expect(boot.log).toContain('loader finish, ready undefined'));
  expect(hooks()).toBeUndefined();
});

test('Boot failure: a throwing engine sets __game.error and shows the Reload button', async () => {
  boot.engine = () => Promise.reject(new Error('no adapter'));
  await open('');
  expect(hooks()?.error).toBe('Error: no adapter');
  expect(hooks()?.ready).toBe(false);
  expect(overlay.hidden).toBe(false);
  expect(text(overlay)).toContain('System fault detected.');
  expect(overlay.children.at(-1)?.textContent).toBe('Reload');
});

test('Graphics device lost during play: the game saves and loads the page into the character again', async () => {
  await open('');
  boot.renderer.onDeviceLost?.({ message: 'gone' });
  await vi.waitFor(() => expect(boot.reloadAndStart).toHaveBeenCalledOnce());
  expect(boot.save).toHaveBeenCalledOnce();
});

// Scenario: Graphics device lost twice
// Scenario: Crash recorded
test('a device lost again at once: saved, `error` names it and the overlay with Reload stays', async () => {
  window.sessionStorage.setItem('collex:device-lost-at', String(Date.now()));
  await open('');
  boot.renderer.onDeviceLost?.({ message: 'gone' });
  await vi.waitFor(() => expect(boot.save).toHaveBeenCalledOnce());
  expect(boot.reloadAndStart).not.toHaveBeenCalled();
  expect(hooks()?.error).toBe('Error: device lost: gone');
  expect(overlay.hidden).toBe(false);
  expect(overlay.children.at(-1)?.textContent).toBe('Reload');
});
