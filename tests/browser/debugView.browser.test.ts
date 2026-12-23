import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { SURFACES } from '../../src/engine/assets/manifest';
import { LOADED_LIBRARIES } from '../../src/engine/libraryRegistry';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { buildInkGraph, parseSpecMarkdown, parseTasks } from '../../src/game/hud/debug/parsers';
import type { HudIntents, HudState } from '../../src/game/hud/state';

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let intents: HudIntents;
let story: ReturnType<NonNullable<HudIntents['storyVisits']>>;

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};

async function openTab(id: string): Promise<void> {
  const dialog = q('[data-testid=debug-atlas]');
  if (dialog.hidden) q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
  // the first opening loads the view
  await vi.waitFor(() => q<HTMLButtonElement>(`[data-tab="${id}"]`).click(), { timeout: 5000 });
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  story = null;
  intents = {
    storyVisits: () => story,
    musicStatus: () => 'zone_amber_dew.mp3 · missing',
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
  vi.restoreAllMocks();
});

describe('Debug view tabs without dev data', () => {
  beforeEach(() => {
    // Stub /__dev/* and dev/devdata.json to simulate a production build without dev data endpoints.
    const realFetch = globalThis.fetch.bind(globalThis);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/__dev/') || url.includes('dev/devdata.json')) {
        return new Response(null, { status: 404, statusText: 'Not Found' });
      }
      return realFetch(input, init);
    });
  });
  // The browser test server has no /__dev endpoints and no dev/devdata.json snapshot.
  for (const [tab, testid] of [
    ['beads', 'dbg-beads-empty'],
    ['openspec', 'dbg-openspec-empty'],
    ['ink', 'dbg-ink-empty'],
  ] as const) {
    test(`${tab} tab mounts and shows its empty state`, async () => {
      await openTab(tab);
      await vi.waitFor(() => q(`[data-testid=${testid}]`), { timeout: 5000 });
      expect(q(`[data-testid=${testid}]`).textContent).toMatch(/No data in this build/);
    });
  }

  test('inspector tab mounts disabled when no renderer binding answers', async () => {
    await openTab('inspector');
    await vi.waitFor(() => q('[data-testid=dbg-inspector-toggle]'), { timeout: 5000 });
    expect(q<HTMLButtonElement>('[data-testid=dbg-inspector-toggle]').disabled).toBe(true);
    expect(q('[data-testid=dbg-inspector-status]').textContent).toMatch(/only in a running game/);
  });

  test('library lab mounts with one card per registry entry', async () => {
    await openTab('libraries');
    await vi.waitFor(() => q('[data-testid=dbg-lab]'), { timeout: 5000 });
    expect(host.querySelectorAll('[data-lib]').length).toBeGreaterThan(10);
  });

  test('Library Lab runs one counter timer only while visible and mounted', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const start = vi.spyOn(window, 'setInterval');
    const stop = vi.spyOn(window, 'clearInterval');
    const timers = () =>
      start.mock.calls.flatMap(([, ms], i) => (ms === 1000 ? [start.mock.results[i]?.value] : []));
    await openTab('libraries');
    await vi.waitFor(() => q('[data-testid=dbg-lab]'), { timeout: 5000 });
    expect(timers()).toHaveLength(0);
    const change = (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    change('visible');
    change('visible');
    expect(timers()).toHaveLength(1);
    change('hidden');
    expect(stop).toHaveBeenCalledWith(timers()[0]);
    change('visible');
    expect(timers()).toHaveLength(2);
    await openTab('beads');
    expect(stop).toHaveBeenCalledWith(timers()[1]);
    change('hidden');
    change('visible');
    expect(timers()).toHaveLength(2);
  });

  test('closing the view disposes the active tab', async () => {
    await openTab('beads');
    await vi.waitFor(() => q('[data-testid=dbg-beads-empty]'), { timeout: 5000 });
    q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
    expect(host.querySelector('[data-testid=dbg-beads]')).toBeNull();
  });

  test('asset gallery and Library Lab expose catalog entries and adapter links', async () => {
    await openTab('asset_gallery');
    await vi.waitFor(
      () => expect(q('[data-testid=dbg-asset-gallery] .dbgx-ag-title').textContent).toBeTruthy(),
      { timeout: 5000 },
    );
    expect(q('[data-tab=asset_gallery]').textContent).toBe('ASSET GALLERY');
    q<HTMLButtonElement>('[data-gallery-cat="TEXTURES"]').click();
    const images = [...host.querySelectorAll<HTMLImageElement>('.dbgx-ag-grid img')];
    expect(images.map((img) => new URL(img.src).pathname).sort()).toEqual(
      Object.values(SURFACES)
        .map(({ color }) => new URL(import.meta.env.BASE_URL + color, document.baseURI).pathname)
        .sort(),
    );
    q<HTMLButtonElement>('[data-gallery-cat="WEAPONS"]').click();
    expect(q('.dbgx-ag-grid').textContent).toContain('WEAPON GLB');
    await openTab('libraries');
    await vi.waitFor(() => expect(q('[data-testid=dbg-lib-profiler] table')).toBeTruthy(), { timeout: 5000 });
    expect(q('[data-tab=libraries]').textContent).toBe('LIBRARY LAB');
    for (const lib of LOADED_LIBRARIES) {
      const card = q(`[data-lib="${lib.pkg}"]`).textContent;
      expect(card).toContain(`${lib.pkg}@${lib.version}`);
      expect(card).toContain(lib.module);
      for (const [name, version] of Object.entries(lib.packages ?? {})) {
        expect(card).toContain(`${name}@${version}`);
      }
      for (const link of [...lib.readsFrom, ...lib.feedsInto]) expect(card).toContain(link);
    }
  });

  test('live state shows the current music slot separately from local audition', async () => {
    await openTab('state');
    expect(q('[data-testid=live-music-slot]').textContent).toBe('zone_amber_dew.mp3 · missing');
  });

  test('legacy atlas tabs still render', async () => {
    await openTab('tilesets');
    await vi.waitFor(() => expect(host.querySelectorAll('.dbg-card').length).toBeGreaterThan(5), {
      timeout: 5000,
    });
  });
});

describe('Debug parsers in the browser', () => {
  test('OpenSpec headings become requirements with scenarios', () => {
    const reqs = parseSpecMarkdown(
      '## ADDED Requirements\n### Requirement: A\ntext\n#### Scenario: S1\nx\n#### Scenario: S2\ny\n',
    );
    expect(reqs[0]?.scenarios.map((s) => s.name)).toEqual(['S1', 'S2']);
    expect(parseTasks('- [x] a\n- [ ] b').done).toBe(1);
  });

  test('ink graph links a choice to its knot', () => {
    const g = buildInkGraph({ 'a.ink': '=== one\nHi.\n* [Go] -> two\n=== two\nBye.\n' });
    expect(g.edges).toEqual([{ from: 'one', to: 'two', kind: 'choice' }]);
  });
});

test('the Ink graph reads the current character and drops old highlights when the story unloads', async () => {
  const real = globalThis.fetch.bind(globalThis);
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (String(input).endsWith('/__dev/ink'))
      return Response.json({
        files: { 'demo.ink': '=== first ===\nStart\n-> second\n=== second ===\nStop\n-> END' },
      });
    return real(input, init);
  });
  await openTab('ink');
  const first = await vi.waitFor(() => q('[data-node=first]'));
  const second = q('[data-node=second]');
  const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'SHOW VISITED');
  if (!button) throw Error('missing visits control');
  story = { visitCount: (id) => (id === 'first' ? 2 : 0) };
  button.click();
  expect(first.classList.contains('visited')).toBe(true);
  first.dispatchEvent(new MouseEvent('click'));
  expect(q('[data-testid=dbg-ink]').textContent).toContain('VISITS 2');
  story = { visitCount: (id) => (id === 'second' ? 1 : 0) };
  button.click();
  expect(first.classList.contains('visited')).toBe(false);
  expect(second.classList.contains('visited')).toBe(true);
  expect(q('[data-testid=dbg-ink]').textContent).toContain('VISITS 0');
  story = null;
  button.click();
  expect(second.classList.contains('visited')).toBe(false);
  expect(q('[data-testid=dbg-ink]').textContent).not.toContain('VISITS 0');
});

test.each([
  [640, 360],
  [1280, 720],
])('REVIEW jumps are visible and arrow navigable at %i × %i', async (width, height) => {
  await page.viewport(width, height);
  store.setState({ flow: 'playing' });
  await openTab('review');
  await vi.waitFor(() => q('.dbg-content a[href]'));
  const content = q('.dbg-content');
  const first = q('.dbg-content a[href]');
  const copy = q<HTMLButtonElement>('.dbg-content button');
  const shots = import.meta.env.VITE_REVIEW_SHOTS;
  if (shots) await page.screenshot({ path: `${shots}/review-${width}.png` });
  expect(content.clientHeight).toBeGreaterThan(80);
  expect(content.scrollWidth).toBeLessThanOrEqual(content.clientWidth);
  copy.focus();
  copy.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
  expect(document.activeElement === first).toBe(true);
});

test('opens on Sandbox and reports command results with or without a game binding', async () => {
  store.setState({ flow: 'playing' });
  q<HTMLButtonElement>('[data-testid=debug-trigger]').click();
  await vi.waitFor(() => q('[data-tab=sandbox].active'));
  const button = q<HTMLButtonElement>('.dbg-content .dbg-btn');
  button.click();
  expect(q('.dbg-log').textContent).toContain('No live game binding');
  intents.debugAction = () => 'Spawned a target';
  const sound = vi.spyOn(intents, 'uiSound');
  button.click();
  expect(q('.dbg-log').textContent).toContain('Spawned a target');
  expect(sound).toHaveBeenCalledWith('click');
});
