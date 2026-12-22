import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const idb = new Map<string, unknown>();
let failCopies = false;
let failSaves = false;

vi.mock('idb-keyval', () => ({
  get: async (key: string) => structuredClone(idb.get(key)),
  set: async (key: string, value: unknown) => {
    if (failSaves) throw new DOMException('full', 'QuotaExceededError');
    idb.set(key, structuredClone(value));
  },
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
  startSlotOver,
  storeSaveForSlot,
  writeStoredCharacters,
} from '../../../src/game/storage';
import type { SaveCopy } from '../../../src/game/storage/copies';
import { ageText, exportUnreadable, setSlotRecovery, slotRecovery } from '../../../src/game/storage/recovery';
import { onSaveHealth } from '../../../src/game/storage/saveHealth';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';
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
  failCopies = failSaves = false;
  setSlotRecovery(null);
  vi.useFakeTimers({ toFake: ['Date'], now: START });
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
    expect(await startSlotOver(0)).toBe(true);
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

  test('Restore a copy: its level and age are known until the next save', async () => {
    await storeSaveForSlot(0, saveAt(4));
    idb.set(key(0), damaged(5));
    vi.setSystemTime(START + 4 * 60_000);
    await loadRawSave();
    expect(slotRecovery()).toEqual({ kind: 'restored', slot: 0, level: 4, savedAt: START });
    expect(ageText(START, Date.now())).toBe('4 MIN');
    await storeSaveForSlot(0, saveAt(4));
    expect(slotRecovery()).toBeNull();
  });

  /** Slot 1 with a damaged save and two damaged copies, loaded. */
  async function nothingReadable() {
    await storeSaveForSlot(0, saveAt(4));
    const broken = damaged(4);
    idb.set(key(0), broken);
    idb.set(`${key(0)}.bak1`, null);
    expect(await loadRawSave()).toEqual(broken);
    return broken;
  }

  test('Nothing readable: nothing is written until the player chooses, and the export holds the data', async () => {
    const broken = await nothingReadable();
    const before = structuredClone([...idb]);
    await storeSaveForSlot(0, saveAt(1));
    expect([...idb]).toEqual(before);
    const recovery = slotRecovery();
    if (recovery?.kind !== 'unreadable') throw new Error('not reported');
    expect(JSON.parse(exportUnreadable(recovery)).unreadableSave).toEqual(JSON.parse(JSON.stringify(broken)));
    // Other slots are not affected.
    await storeSaveForSlot(1, saveAt(2));
    expect(parseSave(idb.get(key(1)))?.run.level).toBe(2);
  });

  test('Nothing readable: starting over keeps the data aside and gives a new character of the same name', async () => {
    const broken = await nothingReadable();
    const name = loadRoster().slots[0]?.callsign;
    expect(await startSlotOver(0)).toBe(true);
    expect(idb.get(`${key(0)}.unreadable`)).toEqual(broken);
    expect(loadRoster().slots[0]).toMatchObject({ callsign: name, unitLevel: 1, fresh: true });
    expect(await loadRawSave()).toBeUndefined();
    await storeSaveForSlot(0, saveAt(1));
    expect(await loadedLevel()).toBe(1);
  });

  test('Nothing readable: a full storage changes nothing', async () => {
    const broken = await nothingReadable();
    failCopies = true;
    const roster = loadRoster();
    expect(await startSlotOver(0)).toBe(false);
    expect(idb.get(key(0))).toEqual(broken);
    expect(loadRoster()).toEqual(roster);
  });
});

describe('Save failures are visible', () => {
  test('Storage full, then Storage works again: the warning follows two failures and one success', async () => {
    const seen: boolean[] = [];
    const off = onSaveHealth((failing) => seen.push(failing));
    failSaves = true;
    await storeSaveForSlot(0, saveAt(1));
    expect(seen).toEqual([]);
    await storeSaveForSlot(0, saveAt(1));
    await storeSaveForSlot(0, saveAt(1));
    expect(seen).toEqual([true]);
    failSaves = false;
    await storeSaveForSlot(0, saveAt(1));
    expect(seen).toEqual([true, false]);
    off();
  });
});
