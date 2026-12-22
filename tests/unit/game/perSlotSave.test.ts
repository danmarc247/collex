import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const idbStore = new Map<string, unknown>();

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => idbStore.get(key)),
  set: vi.fn(async (key: string, value: unknown) => {
    idbStore.set(key, structuredClone(value));
  }),
  del: vi.fn(async (key: string) => {
    idbStore.delete(key);
  }),
  keys: vi.fn(async () => Array.from(idbStore.keys())),
}));

import {
  createCharacterInSlot,
  createEmptyRoster,
  deleteCharacterSlot,
  getActiveRosterSlotIndex,
  isSlotFreshlyCreated,
  loadRoster,
  markSlotFreshlyCreated,
  ROSTER_STORAGE_KEY,
  type RosterStorageLike,
  saveRoster,
  selectActiveSlot,
} from '../../../src/game/rosterStorage';
import {
  clearSaveForSlot,
  loadRawSave,
  loadRawSaveForSlot,
  saveKeyForSlot,
  storeSave,
  storeSaveForSlot,
} from '../../../src/game/storage';
import { setSlotRecovery } from '../../../src/game/storage/recovery';

function createMemoryStorage(): RosterStorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

function makeFakeSave(level: number, zone: number, seed: number) {
  return {
    v: 2,
    seed,
    run: {
      level,
      xp: level * 100,
      sectorsCleared: zone,
      bestDepth: zone,
      kills: level * 10,
      deaths: 0,
      compliance: 100,
      friction: 0,
      fellFor: 0,
    },
  };
}

beforeEach(() => {
  idbStore.clear();
  // The saves in this file are not complete; each test starts like a new page.
  setSlotRecovery(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('per-slot save isolation (storage.ts + rosterStorage.ts)', () => {
  test('saveKeyForSlot produces isolated keys for slots 0..5, preserves legacy key for null, and enforces bounds', () => {
    expect(saveKeyForSlot(null)).toBe('collex.save.v1');
    for (let i = 0; i < 6; i++) {
      expect(saveKeyForSlot(i)).toBe(`collex:save:slot:${i}`);
    }
    expect(() => saveKeyForSlot(-1)).toThrow(RangeError);
    expect(() => saveKeyForSlot(6)).toThrow(RangeError);
    expect(() => saveKeyForSlot(1.5)).toThrow(RangeError);
  });

  test('Slot 0 and Slot 1 store and load completely independent saves', async () => {
    const rosterStore = createMemoryStorage();
    vi.stubGlobal('localStorage', rosterStore);

    let roster = createEmptyRoster();
    roster = createCharacterInSlot(roster, 0, {
      callsign: 'K-04',
      chassisProfile: 'vanguard_breacher',
    });
    roster = createCharacterInSlot(roster, 1, {
      callsign: 'VEX-12',
      chassisProfile: 'arc_technician',
    });
    saveRoster(roster, rosterStore);

    const saveSlot0 = makeFakeSave(11, 3, 101);
    const saveSlot1 = makeFakeSave(4, 1, 202);

    // Select slot 0 and save via storeSave()
    roster = saveRoster(selectActiveSlot(roster, 0), rosterStore);
    expect(getActiveRosterSlotIndex(rosterStore)).toBe(0);
    await storeSave(saveSlot0);

    // Select slot 1 and save via storeSave()
    roster = saveRoster(selectActiveSlot(roster, 1), rosterStore);
    expect(getActiveRosterSlotIndex(rosterStore)).toBe(1);
    await storeSave(saveSlot1);

    // Direct per-slot reads are isolated
    expect(await loadRawSaveForSlot(0)).toEqual(saveSlot0);
    expect(await loadRawSaveForSlot(1)).toEqual(saveSlot1);
    expect(idbStore.get('collex:save:slot:0')).toEqual(saveSlot0);
    expect(idbStore.get('collex:save:slot:1')).toEqual(saveSlot1);

    // Active-slot loadRawSave() tracks selected slot cleanly
    expect(await loadRawSave()).toEqual(saveSlot1);
    saveRoster(selectActiveSlot(roster, 0), rosterStore);
    expect(await loadRawSave()).toEqual(saveSlot0);
  });

  test('deleting a slot clears its save cleanly and re-creating in that slot starts fresh', async () => {
    const rosterStore = createMemoryStorage();
    vi.stubGlobal('localStorage', rosterStore);

    let roster = createCharacterInSlot(createEmptyRoster(), 1, {
      callsign: 'OLD-UNIT',
      chassisProfile: 'optic_marksman',
    });
    saveRoster(roster, rosterStore);

    const oldLv11Save = makeFakeSave(11, 3, 777);
    await storeSaveForSlot(1, oldLv11Save);
    expect(await loadRawSaveForSlot(1)).toEqual(oldLv11Save);

    // Delete slot 1 and clear its IndexedDB save
    roster = saveRoster(deleteCharacterSlot(roster, 1), rosterStore);
    await clearSaveForSlot(1);

    expect(idbStore.has('collex:save:slot:1')).toBe(false);
    expect(await loadRawSaveForSlot(1)).toBeUndefined();

    // Even if stale data somehow lingered in IDB, creating a new unit in slot 1 marks it fresh
    idbStore.set('collex:save:slot:1', oldLv11Save);
    roster = saveRoster(
      createCharacterInSlot(roster, 1, {
        callsign: 'NEW-UNIT',
        chassisProfile: 'vanguard_breacher',
      }),
      rosterStore,
    );
    expect(isSlotFreshlyCreated(1, rosterStore)).toBe(true);
    expect(await loadRawSaveForSlot(1)).toBeUndefined();
    expect(await loadRawSave()).toBeUndefined();
  });

  test('creating a brand-new unit in Slot 2 returns undefined even when Slot 0 and legacy storage have a Lv 11 save', async () => {
    const rosterStore = createMemoryStorage();
    vi.stubGlobal('localStorage', rosterStore);

    const legacyLv11Save = makeFakeSave(11, 3, 42);
    const slot0Lv11Save = makeFakeSave(12, 4, 101);
    idbStore.set('collex.save.v1', legacyLv11Save);

    let roster = createCharacterInSlot(createEmptyRoster(), 0, {
      callsign: 'VET-01',
      chassisProfile: 'vanguard_breacher',
    });
    saveRoster(roster, rosterStore);
    await storeSaveForSlot(0, slot0Lv11Save);

    // Create brand-new unit in Slot 2 (automatically becomes activeSlotIndex = 2)
    roster = saveRoster(
      createCharacterInSlot(roster, 2, {
        callsign: 'FRESH-02',
        chassisProfile: 'arc_technician',
      }),
      rosterStore,
    );
    expect(getActiveRosterSlotIndex(rosterStore)).toBe(2);
    expect(isSlotFreshlyCreated(2, rosterStore)).toBe(true);

    // Must return undefined (fresh Lv 1 Zone 0 run), never Slot 0 or legacy Lv 11 save
    expect(await loadRawSave()).toBeUndefined();
    expect(await loadRawSaveForSlot(2)).toBeUndefined();

    // Slot 0's Lv 11 save remains untouched
    expect(await loadRawSaveForSlot(0)).toEqual(slot0Lv11Save);

    // Once Slot 2 saves its own Lv 1 run, it loads its own save cleanly
    const slot2Lv1Save = makeFakeSave(1, 0, 303);
    await storeSave(slot2Lv1Save);
    expect(isSlotFreshlyCreated(2, rosterStore)).toBe(false);
    expect(await loadRawSave()).toEqual(slot2Lv1Save);
    expect(await loadRawSaveForSlot(0)).toEqual(slot0Lv11Save);
  });

  test('freshly created Slot 0 never inherits legacy Lv 11 save, while pre-existing non-fresh Slot 0 falls back gracefully', async () => {
    const rosterStore = createMemoryStorage();
    vi.stubGlobal('localStorage', rosterStore);

    const legacyLv11Save = makeFakeSave(11, 3, 99);
    idbStore.set('collex.save.v1', legacyLv11Save);

    // Newly created Slot 0 is marked fresh -> must NOT inherit legacy save
    const freshRoster = saveRoster(
      createCharacterInSlot(createEmptyRoster(), 0, { callsign: 'FRESH-0' }),
      rosterStore,
    );
    expect(freshRoster.slots[0]?.fresh).toBe(true);
    expect(await loadRawSave()).toBeUndefined();

    // Pre-existing legacy roster JSON without `fresh: true` on Slot 0 -> gracefully falls back to legacy key
    const legacyRosterPayload = {
      schemaVersion: 1,
      activeSlotIndex: 0,
      slots: [
        {
          slotIndex: 0,
          id: 'slot_1',
          callsign: 'LEGACY-0',
          chassisProfile: 'vanguard_breacher',
          unitLevel: 11,
          sectorClearedCount: 3,
          lastPlayedAt: '2026-12-19T00:00:00.000Z',
          saveData: null,
        },
        null,
        null,
        null,
        null,
        null,
      ],
    };
    rosterStore.setItem(ROSTER_STORAGE_KEY, JSON.stringify(legacyRosterPayload));
    expect(loadRoster(rosterStore).slots[0]?.fresh).toBeUndefined();
    expect(await loadRawSave()).toEqual(legacyLv11Save);

    // Explicit markSlotFreshlyCreated(0) blocks legacy fallback again
    markSlotFreshlyCreated(0, rosterStore);
    expect(isSlotFreshlyCreated(0, rosterStore)).toBe(true);
    expect(await loadRawSave()).toBeUndefined();
  });

  test('backward compatibility: without any active roster slot, storeSave/loadRawSave use the legacy key', async () => {
    const rosterStore = createMemoryStorage();
    vi.stubGlobal('localStorage', rosterStore);

    expect(getActiveRosterSlotIndex(rosterStore)).toBeNull();
    const save = makeFakeSave(3, 1, 7);
    await storeSave(save);
    expect(idbStore.get('collex.save.v1')).toEqual(save);
    expect(await loadRawSave()).toEqual(save);
  });
});
