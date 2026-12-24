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
import { isolateSettingsStorage, SETTINGS_KEY } from './fixtures/settingsStorage';

// Real IndexedDB: the keys below are the ones the game reads back after a reload.
// The storage layer's get and set are wrapped so one call can be made to fail (blocked storage).
vi.mock('idb-keyval', async (orig) => {
  const actual = await orig<typeof import('idb-keyval')>();
  return { ...actual, get: vi.fn(actual.get), set: vi.fn(actual.set) };
});
isolateSettingsStorage();
const SAVE_KEY = 'collex.save.v1';
const STORY_KEY = 'collex.story.v1';

/** The OS-preference default for reduced motion, read the same way storage.ts reads it. */
const osReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

afterEach(async () => {
  vi.clearAllMocks();
  await del(SAVE_KEY);
  await del(STORY_KEY);
});

describe('settings', () => {
  test('interface scale defaults to Auto for old saves and survives a reload independently of text', async () => {
    const { uiScale, ...old } = DEFAULT_SETTINGS;
    expect(uiScale).toBe('auto');
    await set(SETTINGS_KEY, { ...old, master: 0.4 });
    expect(await loadSettings()).toMatchObject({ uiScale: 'auto', master: 0.4 });
    await storeSettings({ ...old, uiScale: 1.4, textScale: 1.15, hudScale: 1.15 });
    expect(await loadSettings()).toMatchObject({ uiScale: 1.4, textScale: 1.15 });
    localStorage.removeItem('collex.uiOptions.v1');
    expect(await loadSettings()).toMatchObject({ uiScale: 1.4, textScale: 1.15 });
  });

  test('out-of-range interface scale falls back to default settings', async () => {
    await set(SETTINGS_KEY, { ...DEFAULT_SETTINGS, uiScale: 5, master: 0.4 });
    expect(await loadSettings()).toMatchObject({ uiScale: 'auto', master: DEFAULT_SETTINGS.master });
  });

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

// These legacy keys belong to a profile without a character roster.
describe('story state and run save', () => {
  test('story state is stored as a string and read back; a non-string is treated as no state', async () => {
    await storeStory('{"v":1}');
    expect(await loadStory(null)).toBe('{"v":1}');
    await set(STORY_KEY, 42);
    expect(await loadStory(null)).toBeNull();
  });

  test('a run save round trips under collex.save.v1 and validates with the simulation schema', async () => {
    const sim = createSim({ seed: 42, scene: 'hub', skipPrologue: true });
    try {
      const save = toSave(sim);
      save.inventory.stims = 3;
      save.run.kills = 17;
      save.run.deaths = 3;
      save.inventory.currencies.scrip = 321;
      await storeSave(save, null);
      const raw = await loadRawSave(null);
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
    expect(await loadRawSave(null)).toBeUndefined();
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

describe('control bindings persistence', () => {
  test('Defaults include both dodge keys and both dodge buttons', async () => {
    const fresh = await loadSettings();
    expect(fresh.bindings.dodge).toEqual(['Space']);
    expect(fresh.padBindings.dodge).toEqual([1, 4]);
  });
  test('Old settings keep all four volumes and supply keyboard and pad defaults', async () => {
    const volumes = { master: 0.23, effects: 0.34, ambience: 0.45, music: 0.56 };
    await set(SETTINGS_KEY, volumes);
    const loaded = await loadSettings();
    expect(loaded).toMatchObject(volumes);
    expect(loaded.bindings.stim).toEqual(['KeyQ']);
    expect(loaded.padBindings.interact).toEqual([2]);
  });
  test('Legacy keybind overrides migrate without losing the four skill actions', async () => {
    await set(SETTINGS_KEY, { keybinds: { stim: ['KeyV'], skill4: ['KeyG'] } });
    const loaded = await loadSettings();
    expect(loaded.bindings.stim).toEqual(['KeyV']);
    expect(loaded.bindings.skill1).toEqual(['Digit1']);
    expect(loaded.bindings.skill4).toEqual(['KeyG']);
  });
  test('Bad entries reset per action while valid keys, pad buttons and volume survive', async () => {
    const raw = {
      master: 0.36,
      bindings: {
        dodge: ['NotAKey'],
        attack: ['Mouse0', 'KeyK'],
        up: [],
        right: ['KeyG', 'KeyH', 'KeyL', 'KeyM'],
        stim: ['Escape'],
        interact: [null],
      },
      padBindings: { dodge: [16], interact: [10], attack: [], stim: [1, 2, 3], inventory: [-1] },
    };
    await set(SETTINGS_KEY, raw);
    localStorage.setItem('collex.uiOptions.v1', JSON.stringify(raw));
    for (let pass = 0; pass < 2; pass++) {
      const loaded = await loadSettings();
      expect(loaded.master).toBe(0.36);
      // The stored layout is from before the panel actions, so the skill loadout finds its key taken.
      expect(loaded.bindings).toEqual({
        ...DEFAULT_SETTINGS.bindings,
        attack: ['Mouse0', 'KeyK'],
        skills: [],
      });
      expect(loaded.padBindings).toEqual({ ...DEFAULT_SETTINGS.padBindings, interact: [10] });
      localStorage.removeItem('collex.uiOptions.v1');
    }
  });
  test('Stim on V and a pad remap survive reload from local storage and IndexedDB', async () => {
    const bindings = { ...DEFAULT_SETTINGS.bindings, stim: ['KeyV'] };
    const padBindings = { ...DEFAULT_SETTINGS.padBindings, interact: [10] };
    await storeSettings({ ...DEFAULT_SETTINGS, bindings, padBindings });
    expect(await loadSettings()).toMatchObject({ bindings, padBindings });
    localStorage.removeItem('collex.uiOptions.v1');
    expect(await loadSettings()).toMatchObject({ bindings, padBindings });
  });
});
