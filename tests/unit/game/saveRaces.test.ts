/** Specs `save-recovery` (a slot has one writer) and `saves-settings` (save and story are written together). */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '../fixtures/idbMemory';

vi.mock('idb-keyval', async () => (await import('../fixtures/idbMemory')).idbKeyval);

import {
  createCharacterInSlot,
  createEmptyRoster,
  deleteCharacterSlot,
  loadRoster,
  saveRoster,
} from '../../../src/game/contracts/rosterStorage';
import { type CharacterSession, persistCharacter } from '../../../src/game/game/characterSession';
import * as here from '../../../src/game/storage';
import { createSim, destroySim } from '../../../src/sim/create';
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
const key = here.saveKeyForSlot(0);
const storedLevel = () => parseSave(db.data.get(key))?.run.level;

const session = (): CharacterSession => ({
  plan: () => 'run',
  begin() {},
  hasProgress: () => true,
  saveTarget: () => 0,
  takeFirstSave: () => false,
  recordProgress: vi.fn(),
});

/** The storage module as another tab has it: same browser storage, own memory. */
async function otherTab(): Promise<typeof here> {
  vi.resetModules();
  return import('../../../src/game/storage');
}

beforeEach(() => {
  db.reset();
  const local = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  });
  saveRoster(
    createCharacterInSlot(createEmptyRoster(), 0, { id: 'c0', lastPlayedAt: '2026-12-24T08:00:00Z' }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('A slot is never overwritten by an older game', () => {
  test('Two tabs: the one that loaded the older save cannot replace the newer one', async () => {
    await here.storeSaveForSlot(0, saveAt(3));
    const second = await otherTab();
    expect(parseSave(await here.loadRawSave())?.run.level).toBe(3);
    expect(parseSave(await second.loadRawSave())?.run.level).toBe(3);
    expect(await here.storeSaveForSlot(0, saveAt(9))).toBe(true);
    expect(await second.storeSaveForSlot(0, saveAt(4))).toBe(false);
    expect(storedLevel()).toBe(9);
    // The first tab goes on as before, and a reload of the second one makes it current.
    expect(await here.storeSaveForSlot(0, saveAt(10))).toBe(true);
    await second.loadRawSave();
    expect(await second.storeSaveForSlot(0, saveAt(11))).toBe(true);
    expect(storedLevel()).toBe(11);
    expect(await here.storeSaveForSlot(0, saveAt(10))).toBe(false);
  });

  test('Two tabs opened on a new character: the second to save is refused', async () => {
    const second = await otherTab();
    await here.loadRawSave();
    await second.loadRawSave();
    expect(await here.storeSaveForSlot(0, saveAt(2))).toBe(true);
    expect(await second.storeSaveForSlot(0, saveAt(1))).toBe(false);
    expect(storedLevel()).toBe(2);
  });

  test('the refused tab says so, and the title screen keeps the level of the newer save', async () => {
    await here.storeSaveForSlot(0, saveAt(3));
    await here.loadRawSave();
    const second = await otherTab();
    await second.loadRawSave();
    await second.storeSaveForSlot(0, saveAt(9));
    const old = session();
    expect(await persistCharacter(old, () => saveAt(4), null)).toBe('conflict');
    expect(old.recordProgress).toHaveBeenLastCalledWith(expect.objectContaining({ unitLevel: 9 }));
  });

  test('a save from before revisions existed loads and is saved over', async () => {
    db.data.set(key, saveAt(6));
    saveRoster({
      ...loadRoster(),
      slots: loadRoster().slots.map((s) => s && { ...s, fresh: false }),
    });
    expect(parseSave(await here.loadRawSave())?.run.level).toBe(6);
    expect(await here.storeSaveForSlot(0, saveAt(7))).toBe(true);
    expect(storedLevel()).toBe(7);
  });

  test('Replaced while waiting: a save never reaches the next character of its slot', async () => {
    const release = db.hold();
    const write = here.storeSaveForSlot(0, saveAt(8));
    saveRoster(
      createCharacterInSlot(deleteCharacterSlot(loadRoster(), 0), 0, {
        id: 'c0',
        lastPlayedAt: '2026-12-24T09:00:00Z',
      }),
    );
    release();
    expect(await write).toBe(false);
    expect(db.data.has(key)).toBe(false);
    expect(loadRoster().slots[0]?.fresh).toBe(true);
  });

  test('overlapping saves end in the order they were asked for', async () => {
    const results = [1, 2, 3, 4, 5].map((level) => here.storeSaveForSlot(0, saveAt(level)));
    expect(await Promise.all(results)).toEqual([true, true, true, true, true]);
    expect(storedLevel()).toBe(5);
  });
});

describe('Save and story are one write', () => {
  const story = 'collex:story:slot:0';
  const told = (text: string) => ({
    save: vi.fn<() => string | null>().mockReturnValueOnce(text).mockReturnValue(null),
  });

  test('Story cannot be written: the save stays the old one too, and both come with the next write', async () => {
    const playing = session();
    await persistCharacter(playing, () => saveAt(1), told('one'));
    db.failing.add(story);
    const narrator = told('two');
    expect(await persistCharacter(playing, () => saveAt(2), narrator)).toBe(false);
    expect([storedLevel(), db.data.get(story)]).toEqual([1, 'one']);
    db.failing.clear();
    expect(await persistCharacter(playing, () => saveAt(3), narrator)).toBe(true);
    expect([storedLevel(), db.data.get(story)]).toEqual([3, 'two']);
  });

  test('Answer not applied yet: the save already holds what the answer did to the meters', async () => {
    const base = saveAt(1);
    base.run.compliance = 98;
    base.run.friction = 10;
    const narrator = {
      ...told('answered'),
      unsettledFaction: () => ({ complianceDelta: 5, frictionDelta: -4 }),
    };
    await persistCharacter(session(), () => structuredClone(base), narrator);
    expect(parseSave(db.data.get(key))?.run).toMatchObject({ compliance: 100, friction: 6 });
  });
});

// Scenario: Keys cannot be listed
test('listing the storage keys in private mode gives none', async () => {
  db.blocked = true;
  await expect(here.listStorageKeys()).resolves.toEqual([]);
});

describe('A restore that fails half-way', () => {
  test('the stored characters can be put back', async () => {
    await here.storeSaveForSlot(0, saveAt(5));
    const before = structuredClone(db.data.get(key));
    const undo = await here.writeStoredCharacters([{ save: saveAt(12), story: 'other' }]);
    expect(storedLevel()).toBe(12);
    await undo();
    expect(db.data.get(key)).toEqual(before);
    expect(db.data.get('collex:story:slot:0')).toBeUndefined();
  });
});
