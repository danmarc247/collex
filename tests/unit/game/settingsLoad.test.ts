import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadSettings, loadStory, storeStory, UI_OPTIONS_STORAGE_KEY } from '../../../src/game/storage';

const db = vi.hoisted(() => ({ data: new Map<string, unknown>(), broken: false }));

vi.mock('idb-keyval', () => ({
  get: async (k: string) => {
    if (db.broken) throw new Error('blocked');
    return db.data.get(k);
  },
  set: async (k: string, v: unknown) => {
    if (db.broken) throw new Error('blocked');
    db.data.set(k, v);
  },
  del: async () => {},
  keys: async () => [...db.data.keys()],
}));

const local = (text: string | null) =>
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k === UI_OPTIONS_STORAGE_KEY ? text : null),
    setItem: () => {},
  });

afterEach(() => {
  db.data.clear();
  db.broken = false;
  vi.unstubAllGlobals();
});

describe('loadSettings source order', () => {
  test('localStorage wins over the legacy IndexedDB record', async () => {
    db.data.set('collex.settings.v1', { master: 0.2 });
    local(JSON.stringify({ master: 0.7 }));
    expect((await loadSettings()).master).toBe(0.7);
  });

  test('corrupt localStorage falls back to the legacy record', async () => {
    db.data.set('collex.settings.v1', { master: 0.2 });
    local('{not json');
    expect((await loadSettings()).master).toBe(0.2);
  });

  test('blocked storage gives defaults that respect the OS reduced-motion preference', async () => {
    db.broken = true;
    local(null);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect((await loadSettings()).reducedMotion).toBe(true);
  });
});

describe('story save', () => {
  // Scenario: Story state is a string only
  test('round trips a string and rejects any other stored value', async () => {
    await expect(storeStory('state-1')).resolves.toBe(true);
    expect(db.data.get('collex.story.v1')).toBe('state-1');
    expect(await loadStory()).toBe('state-1');
    db.data.set('collex.story.v1', { not: 'a string' });
    expect(await loadStory()).toBeNull();
  });

  test('blocked storage never throws', async () => {
    db.broken = true;
    await expect(storeStory('x')).resolves.toBe(false);
    expect(await loadStory()).toBeNull();
  });
});

describe('system contrast preference', () => {
  const prefers = (part: string) =>
    vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: query.includes(part) }) });

  test('More contrast asked for: a first start uses the high-contrast skin, a saved choice stays', async () => {
    prefers('prefers-contrast: more');
    local(null);
    expect((await loadSettings()).uiSkin).toBe('high-contrast-telemetry');
    local(JSON.stringify({ uiSkin: 'industrial-noir' }));
    expect((await loadSettings()).uiSkin).toBe('industrial-noir');
  });

  test('No preference keeps the normal skin', async () => {
    prefers('nothing');
    local(null);
    expect((await loadSettings()).uiSkin).toBe('industrial-noir');
  });
});

test.each([
  [0.1, 0.5],
  [4, 1],
  [0.7, 0.7],
])('Speed out of range: a stored game speed of %s loads as %s', async (stored, used) => {
  local(JSON.stringify({ gameSpeed: stored }));
  expect((await loadSettings()).gameSpeed).toBe(used);
});
