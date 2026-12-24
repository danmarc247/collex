import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const idb = new Map<string, unknown>();
let failCopies = false;

vi.mock('idb-keyval', () => ({
  get: async (key: string) => structuredClone(idb.get(key)),
  set: async (key: string, value: unknown) => void idb.set(key, structuredClone(value)),
  setMany: async (entries: [string, unknown][]) => {
    if (failCopies) throw new DOMException('full', 'QuotaExceededError');
    for (const [key, value] of entries) idb.set(key, structuredClone(value));
  },
  del: async (key: string) => void idb.delete(key),
  keys: async () => [...idb.keys()],
}));

import {
  createCharacterInSlot,
  createEmptyRoster,
  deleteCharacterSlot,
  loadRoster,
  saveRoster,
  selectActiveSlot,
} from '../../../src/game/rosterStorage';
import {
  loadRawSave,
  removeSaveCopies,
  saveKeyForSlot,
  storeSaveForSlot,
  writeStoredCharacters,
} from '../../../src/game/storage';
import type { SaveCopy } from '../../../src/game/storage/copies';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';

const template = (() => {
  const sim = createSim({ seed: 3, scene: 'hub', skipPrologue: true });
  try {
    return toSave(sim);
  } finally {
    destroySim(sim);
  }
})();

const saveAt = (level: number): ExtendedSaveData => ({ ...template, run: { ...template.run, level } });
const damaged = (level: number) => ({ ...saveAt(level), run: { ...template.run, level: 0 } });

const START = Date.parse('2026-12-22T09:00:00Z');
const key = (slot: number) => saveKeyForSlot(slot);
const copy = (slot: number, n: 1 | 2) => idb.get(`${key(slot)}.bak${n}`) as SaveCopy | undefined;
const levelOf = (c: SaveCopy | undefined) => parseSave(c?.save)?.run.level;
const loadedLevel = async () => parseSave(await loadRawSave())?.run.level;

/** Saves every 12 s of play, like the game does. */
async function play(slot: number, level: number, seconds: number) {
  for (let t = 0; t < seconds; t += 12) {
    vi.setSystemTime(Date.now() + 12_000);
    await storeSaveForSlot(slot, saveAt(level));
  }
}

beforeEach(() => {
  idb.clear();
  failCopies = false;
  vi.useFakeTimers({ toFake: ['Date'], now: START });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const local = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  });
  let roster = createEmptyRoster();
  for (const i of [0, 1]) roster = createCharacterInSlot(roster, i, { id: `c${i}` });
  saveRoster(selectActiveSlot(roster, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Rolling backups', () => {
  test('the first save of a character is copied at once', async () => {
    await storeSaveForSlot(0, saveAt(1));
    expect(levelOf(copy(0, 1))).toBe(1);
    expect(copy(0, 2)).toBeUndefined();
  });

  test('Copy after five minutes: the previous save becomes the newest copy, the oldest is dropped', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await play(0, 2, 288);
    expect(levelOf(copy(0, 1))).toBe(1);
    await play(0, 3, 12);
    // 300 s: the save before this one had level 2.
    expect([levelOf(copy(0, 1)), levelOf(copy(0, 2))]).toEqual([2, 1]);
    expect(copy(0, 1)?.savedAt).toBe(START + 288_000);
    await play(0, 4, 300);
    expect([levelOf(copy(0, 1)), levelOf(copy(0, 2))]).toEqual([4, 2]);
  });

  test('time with the game closed is no play', async () => {
    await storeSaveForSlot(0, saveAt(1));
    vi.setSystemTime(START + 86_400_000);
    await storeSaveForSlot(0, saveAt(2));
    expect(levelOf(copy(0, 1))).toBe(1);
  });

  test('a save that does not validate is never copied', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await play(0, 2, 288);
    idb.set(key(0), damaged(2));
    await play(0, 3, 12);
    expect(levelOf(copy(0, 1))).toBe(1);
    // The next save finds a good one and takes the copy that is due.
    await play(0, 3, 12);
    expect(levelOf(copy(0, 1))).toBe(3);
  });

  test('a damaged copy does not push out a good one', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await play(0, 2, 312);
    const bad = copy(0, 1);
    idb.set(`${key(0)}.bak1`, { ...bad, save: damaged(2) });
    await play(0, 3, 312);
    expect([levelOf(copy(0, 1)), levelOf(copy(0, 2))]).toEqual([3, 1]);
  });

  test('saves in quick succession take one copy', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await play(0, 2, 288);
    vi.setSystemTime(Date.now() + 12_000);
    await Promise.all([storeSaveForSlot(0, saveAt(3)), storeSaveForSlot(0, saveAt(4))]);
    expect(levelOf(copy(0, 2))).toBe(1);
  });

  test('Slots stay apart', async () => {
    await storeSaveForSlot(0, saveAt(5));
    const before = structuredClone([copy(0, 1), copy(0, 2)]);
    await play(1, 9, 624);
    expect([copy(0, 1), copy(0, 2)]).toEqual(before);
    expect(levelOf(copy(1, 1))).toBe(9);
  });

  test('a copy that cannot be written does not hurt the save', async () => {
    failCopies = true;
    await storeSaveForSlot(0, saveAt(6));
    expect(await loadedLevel()).toBe(6);
  });
});

describe('Copies belong to one character', () => {
  test('New character in a used slot: nothing of the deleted one comes back', async () => {
    const inventory = structuredClone(template.inventory);
    inventory.items.push(generateItem(createRng(7), inventory, { level: 7, tier: 3, kind: 'weapon' }));
    const rich = { ...saveAt(7), inventory };
    expect(parseSave(rich)?.inventory.items).toHaveLength(1);
    await storeSaveForSlot(0, rich);
    expect(copy(0, 1)?.owner).toContain('c0');

    vi.setSystemTime(START + 60_000);
    // Without `removeSaveCopies`, as if the page had closed before it ran: the owner alone must do.
    const roster = createCharacterInSlot(deleteCharacterSlot(loadRoster(), 0), 0, { id: 'c0' });
    saveRoster(selectActiveSlot(roster, 0));
    expect(await loadRawSave()).toBeUndefined();

    await storeSaveForSlot(0, damaged(1));
    expect(parseSave(await loadRawSave())).toBeNull();
    await storeSaveForSlot(0, saveAt(1));
    expect([levelOf(copy(0, 1)), copy(0, 2)]).toEqual([1, undefined]);
  });

  test('removing the copies of a slot leaves the others', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await storeSaveForSlot(1, saveAt(2));
    await removeSaveCopies(0);
    expect(copy(0, 1)).toBeUndefined();
    expect(levelOf(copy(1, 1))).toBe(2);
  });

  test('a restored backup replaces the copies too', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await writeStoredCharacters([{ save: saveAt(8), story: null }]);
    expect(copy(0, 1)).toBeUndefined();
  });
});

describe('Recovery from an unreadable save', () => {
  test('Restore a copy: the newest valid one is loaded', async () => {
    await storeSaveForSlot(0, saveAt(1));
    await play(0, 2, 312);
    idb.set(key(0), damaged(3));
    expect(await loadedLevel()).toBe(2);
    idb.set(`${key(0)}.bak1`, { ...copy(0, 1), save: 'x' });
    expect(await loadedLevel()).toBe(1);
  });

  test('a save that vanished is restored as well', async () => {
    await storeSaveForSlot(0, saveAt(4));
    idb.delete(key(0));
    expect(await loadedLevel()).toBe(4);
  });

  test('Nothing readable: the stored data is kept before a new run writes to the slot', async () => {
    await storeSaveForSlot(0, saveAt(4));
    const broken = damaged(4);
    idb.set(key(0), broken);
    idb.set(`${key(0)}.bak1`, null);
    expect(await loadRawSave()).toEqual(broken);
    await storeSaveForSlot(0, saveAt(1));
    expect(idb.get(`${key(0)}.unreadable`)).toEqual(broken);
  });
});

test.each([31, 99])('legacy level %s migrates to the new cap', (level) => {
  expect(parseSave(saveAt(level))?.run).toMatchObject({ level: 30, xp: 0 });
});

describe('invalid saves restore the last valid character', () => {
  test.each([
    [0, 0],
    [100, 0],
    [3.5, 0],
    [7, 1e6],
  ])('level %s, XP %s', async (level, xp) => {
    await storeSaveForSlot(0, saveAt(5));
    const broken = structuredClone(saveAt(level));
    broken.run.xp = xp;
    expect(parseSave(broken)).toBeNull();
    idb.set(key(0), broken);
    expect(await loadedLevel()).toBe(5);
  });
  test('XP at the exact next-level boundary is invalid', async () => {
    const { xpForLevel } = await import('../../../src/sim/systems/rating');
    await storeSaveForSlot(0, saveAt(5));
    const broken = structuredClone(saveAt(7));
    broken.run.xp = xpForLevel(7);
    expect(parseSave(broken)).toBeNull();
    idb.set(key(0), broken);
    expect(await loadedLevel()).toBe(5);
  });
  test('duplicate bag ids trigger backup recovery', async () => {
    await storeSaveForSlot(0, saveAt(4));
    const bad = structuredClone(saveAt(7));
    const weapon = bad.inventory.equipped.weapon;
    if (!weapon) throw new Error('Missing issue weapon');
    const item = { ...weapon, id: bad.inventory.nextId++ };
    bad.inventory.items.push(item);
    expect(parseSave(bad)).not.toBeNull();
    bad.inventory.items.push({ ...item });
    expect(parseSave(bad)).toBeNull();
    idb.set(key(0), bad);
    expect(await loadedLevel()).toBe(4);
  });
  test('level seven and 55 XP restore combat health and the next threshold', async () => {
    const { xpForLevel } = await import('../../../src/sim/systems/rating');
    const { Run, Health, IsPlayer } = await import('../../../src/sim/world/traits');
    const save = structuredClone(saveAt(7));
    save.run.xp = 55;
    await storeSaveForSlot(0, save);
    const loaded = parseSave(await loadRawSave());
    if (!loaded) throw new Error('Save rejected');
    const sim = createSim({ scene: 'hub', seed: loaded.seed, save: loaded });
    try {
      expect(sim.world.get(Run)).toMatchObject({ level: 7, xp: 55, xpNext: xpForLevel(7) });
      expect(sim.world.queryFirst(IsPlayer, Health)?.get(Health)?.max).toBe(172);
    } finally {
      destroySim(sim);
    }
  });
});
test('a stale start-over prompt cannot reset a different character or export its backups', async () => {
  await storeSaveForSlot(0, saveAt(5));
  await storeSaveForSlot(1, saveAt(7));
  idb.set(key(0), damaged(5));
  idb.set(`${key(0)}.bak1`, copy(1, 1));
  const before = structuredClone(idb);
  const notify = vi.fn();
  await loadRawSave(undefined, notify);
  expect(notify).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'unreadable', raw: { current: damaged(5), copies: [null, undefined] } }),
  );
  const notice = notify.mock.calls[0]?.[0];
  saveRoster(selectActiveSlot(loadRoster(), 1));
  expect(await notice.restart()).toBe(false);
  saveRoster(createCharacterInSlot(deleteCharacterSlot(loadRoster(), 0), 0, { id: 'replacement' }));
  expect(await notice.restart()).toBe(false);
  expect(loadRoster().slots[0]?.id).toBe('replacement');
  expect(idb).toEqual(before);
});
