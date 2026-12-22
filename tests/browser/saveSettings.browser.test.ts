import * as idb from 'idb-keyval';
import { del, get, set } from 'idb-keyval';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { DEFAULT_LOOT_FILTER, presetFilter } from '../../src/game/lootFilter';
import {
  loadRawSave,
  loadSettings,
  loadStory,
  storeSave,
  storeSettings,
  storeStory,
} from '../../src/game/storage';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { parseSave, toSave } from '../../src/sim/save';

// Real IndexedDB: the keys below are the ones the game reads back after a reload.
// The storage layer's get and set are wrapped so one call can be made to fail (blocked storage).
vi.mock('idb-keyval', async (orig) => {
  const actual = await orig<typeof import('idb-keyval')>();
  return { ...actual, get: vi.fn(actual.get), set: vi.fn(actual.set) };
});
const SETTINGS_KEY = 'collex.settings.v1';
const SAVE_KEY = 'collex.save.v1';
const STORY_KEY = 'collex.story.v1';

/** The OS-preference default for reduced motion, read the same way storage.ts reads it. */
const osReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

afterEach(async () => {
  vi.clearAllMocks();
  localStorage.removeItem('collex.uiOptions.v1');
  await del(SETTINGS_KEY);
  await del(SAVE_KEY);
  await del(STORY_KEY);
});

describe('settings', () => {
  test('a stored settings object is read back under collex.settings.v1', async () => {
    const s = { ...DEFAULT_SETTINGS, master: 0.5, subtitles: false };
    await storeSettings(s);
    expect(await get(SETTINGS_KEY)).toEqual(s);
    expect(await loadSettings()).toEqual(s);
  });

  test('invalid stored settings fall back to the defaults: master 3, or an unknown quality', async () => {
    await set(SETTINGS_KEY, { ...DEFAULT_SETTINGS, master: 3 });
    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      reducedMotion: osReduced(),
      reduceFlashing: osReduced(),
    });
    await set(SETTINGS_KEY, { ...DEFAULT_SETTINGS, quality: 'extreme' });
    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      reducedMotion: osReduced(),
      reduceFlashing: osReduced(),
    });
  });

  test('nothing stored and the OS prefers reduced motion: reducedMotion and reduceFlashing are true, the rest are defaults', async () => {
    const spy = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((q: string) => ({ matches: q.includes('reduce'), media: q }) as MediaQueryList);
    try {
      expect(await loadSettings()).toEqual({
        ...DEFAULT_SETTINGS,
        reducedMotion: true,
        reduceFlashing: true,
      });
    } finally {
      spy.mockRestore();
    }
  });

  test('settings stored before Reduce flashing existed take the OS preference and keep the rest', async () => {
    const { reduceFlashing: _, ...old } = { ...DEFAULT_SETTINGS, master: 0.5 };
    await set(SETTINGS_KEY, old);
    expect(await loadSettings()).toEqual({ ...old, reduceFlashing: osReduced() });
  });

  test('blocked storage: reads return the defaults and writes are ignored without throwing', async () => {
    vi.mocked(idb.get).mockRejectedValueOnce(new Error('blocked'));
    expect(await loadSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      reducedMotion: osReduced(),
      reduceFlashing: osReduced(),
    });
    await expect(storeSettings(DEFAULT_SETTINGS)).resolves.toBeUndefined();
  });
});

describe('story state and run save', () => {
  test('story state is stored as a string and read back; a non-string is treated as no state', async () => {
    await storeStory('{"v":1}');
    expect(await loadStory()).toBe('{"v":1}');
    await set(STORY_KEY, 42);
    expect(await loadStory()).toBeNull();
  });

  test('a run save round trips under collex.save.v1 and validates with the simulation schema', async () => {
    const sim = createSim({ seed: 42, scene: 'hub', skipPrologue: true });
    try {
      const save = toSave(sim);
      save.inventory.stims = 3;
      save.run.kills = 17;
      save.run.deaths = 3;
      save.inventory.currencies.scrip = 321;
      await storeSave(save);
      const raw = await loadRawSave();
      expect(await get(SAVE_KEY)).toEqual(save);
      const parsed = parseSave(raw);
      expect(parsed).not.toBeNull();
      expect(parsed?.inventory).toEqual(save.inventory);
      if (!parsed) throw new Error('Invalid run');
      const restored = createSim({ seed: parsed.seed, scene: 'hub', save: parsed });
      try {
        const after = toSave(restored);
        expect(after.seed).toBe(42);
        expect(after.inventory).toEqual(save.inventory);
        expect(after.run).toMatchObject({ kills: 17, deaths: 3 });
      } finally {
        destroySim(restored);
      }
    } finally {
      destroySim(sim);
    }
  });

  test('a save with two items sharing one id is rejected by the schema', () => {
    const sim = createSim({ seed: 42, scene: 'hub' }) as SimInternal;
    try {
      const save = toSave(sim);
      const item = generateItem(sim.rng.loot, save.inventory, {
        tier: 1,
        level: 1,
        kind: 'weapon',
        weaponClass: 'baton',
      });
      save.inventory.items.push(item, { ...item });
      expect(parseSave(JSON.parse(JSON.stringify(save)))).toBeNull();
    } finally {
      destroySim(sim);
    }
  });

  test('blocked storage on read: no raw save, so the game starts a fresh run', async () => {
    vi.mocked(idb.get).mockRejectedValueOnce(new Error('private mode'));
    expect(await loadRawSave()).toBeUndefined();
  });
});

describe('loot filter persistence', () => {
  const legacy = { master: 0.31, effects: 0.41, ambience: 0.51, music: 0.61, quality: 'low' as const };
  test('legacy settings keep volumes and quality while defaulting the filter', async () => {
    await set(SETTINGS_KEY, legacy);
    expect(await loadSettings()).toMatchObject({ ...legacy, lootFilter: DEFAULT_LOOT_FILTER });
  });
  test('an invalid tier resets only the filter in either storage backend', async () => {
    const lootFilter = presetFilter('strict');
    const raw = {
      ...legacy,
      lootFilter: { ...lootFilter, rules: [{ ...lootFilter.rules[0], conditions: { tierMin: 9 } }] },
    };
    await set(SETTINGS_KEY, raw);
    expect(await loadSettings()).toMatchObject({ ...legacy, lootFilter: DEFAULT_LOOT_FILTER });
    localStorage.setItem('collex.uiOptions.v1', JSON.stringify(raw));
    expect(await loadSettings()).toMatchObject({ ...legacy, lootFilter: DEFAULT_LOOT_FILTER });
  });
  test('a three-rule filter retains its order after reload from local storage or IndexedDB', async () => {
    const lootFilter = presetFilter('strict');
    expect(lootFilter.rules).toHaveLength(3);
    await storeSettings({ ...DEFAULT_SETTINGS, lootFilter });
    expect((await loadSettings()).lootFilter).toEqual(lootFilter);
    localStorage.removeItem('collex.uiOptions.v1');
    expect((await loadSettings()).lootFilter).toEqual(lootFilter);
  });
});
