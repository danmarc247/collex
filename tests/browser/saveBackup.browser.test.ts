import { clear, get, setMany } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  createCharacterInSlot,
  createEmptyRoster,
  loadAccountLedger,
  loadRoster,
  saveAccountLedger,
  saveRoster,
  selectActiveSlot,
} from '../../src/game/contracts/rosterStorage';
import { createCharacterSession } from '../../src/game/game/characterSession';
import { loadRawSave, loadStory, saveKeyForSlot, storeSaveForSlot, storeStory } from '../../src/game/storage';
import { exportSaveBackup, importSaveBackup } from '../../src/game/storage/saveBackup';
import { createRng } from '../../src/sim/core';
import { createSim, destroySim } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { parseSave, toSave } from '../../src/sim/save';
import { Inventory, Run } from '../../src/sim/world/traits';

// Real IndexedDB and localStorage; only setMany is wrapped, to make one write fail.
vi.mock('idb-keyval', async (orig) => {
  const actual = await orig<typeof import('idb-keyval')>();
  return { ...actual, setMany: vi.fn(actual.setMany) };
});

async function wipe() {
  localStorage.clear();
  await clear();
}
beforeEach(wipe);
afterEach(wipe);

/** A save as the game writes it, at this level and with one item in the bag. */
function playedSave(level: number) {
  const sim = createSim({ seed: level, scene: 'hub', skipPrologue: true });
  try {
    const run = sim.world.get(Run);
    const inv = sim.world.get(Inventory);
    if (!run || !inv) throw new Error('no run');
    sim.world.set(Run, { level });
    inv.items.push(generateItem(createRng(level), inv, { level, tier: 3, kind: 'weapon' }));
    inv.currencies.scrip = level * 100;
    return toSave(sim);
  } finally {
    destroySim(sim);
  }
}

/** Slot 1 and slot 4 played, slot 2 just created. Returns what each played slot loads. */
async function threeCharacters() {
  let roster = createEmptyRoster();
  for (const i of [0, 1, 3])
    roster = createCharacterInSlot(roster, i, { id: `c${i}`, callsign: `UNIT-${i}` });
  saveRoster(roster);
  for (const [slot, level] of [
    [0, 5],
    [3, 12],
  ] as const) {
    await storeSaveForSlot(slot, playedSave(level));
    await storeStory(`story of ${slot}`, slot);
  }
  saveAccountLedger({ sharedScrip: 900, sharedTape: 4, sharedRedactions: 1, unlockedCodexIds: ['a'] });
}

async function loadSlot(slot: number) {
  saveRoster(selectActiveSlot(loadRoster(), slot));
  return { save: parseSave(await loadRawSave()), story: await loadStory() };
}

describe('Save backup', () => {
  test('Restore after losing everything: every slot loads with the same level, items and story', async () => {
    await threeCharacters();
    const before = [await loadSlot(0), await loadSlot(1), await loadSlot(3)];
    expect(before[0]?.save?.run.level).toBe(5);
    expect(before[2]?.save?.inventory.items).toHaveLength(1);
    const backup = await exportSaveBackup();

    await wipe();
    expect(loadRoster().slots.every((s) => s === null)).toBe(true);
    await importSaveBackup(backup);

    expect([await loadSlot(0), await loadSlot(1), await loadSlot(3)]).toEqual(before);
    expect(loadRoster().slots.map((s) => s?.callsign)).toEqual([
      'UNIT-0',
      'UNIT-1',
      undefined,
      'UNIT-3',
      undefined,
      undefined,
    ]);
    expect(loadAccountLedger().sharedScrip).toBe(900);
  });

  test('Characters that are not in the backup are gone, with their saves', async () => {
    await threeCharacters();
    const backup = await exportSaveBackup();
    saveRoster(createCharacterInSlot(loadRoster(), 5, { callsign: 'LATER' }));
    await storeSaveForSlot(5, playedSave(2));
    await importSaveBackup(backup);
    expect(loadRoster().slots[5]).toBeNull();
    expect(await get(saveKeyForSlot(5))).toBeUndefined();
  });

  test('The running game does not go on with, or save over, a restored character', async () => {
    await threeCharacters();
    await loadSlot(0);
    const backup = await exportSaveBackup();
    const running = createCharacterSession({ hasSave: true });
    expect(running.plan()).toBe('run');
    running.begin();
    await importSaveBackup(backup);
    expect(running.saveTarget()).toBe('none');
    expect(running.plan()).toBe('reload');

    // The same in a browser that never had a character.
    await wipe();
    const empty = createCharacterSession({ hasSave: false });
    await importSaveBackup(backup);
    expect(empty.plan()).toBe('reload');
  });

  test('Backup that cannot be used: refused with the reason, and nothing changes', async () => {
    await threeCharacters();
    const backup = JSON.parse(await exportSaveBackup());
    const state = async () => JSON.stringify([{ ...localStorage }, await get(saveKeyForSlot(0))]);
    const before = await state();
    const damaged = structuredClone(backup);
    damaged.characters[3].save.run.level = 0;
    const cases: [string, RegExp][] = [
      ['{broken', /INVALID/],
      ['null', /INVALID/],
      [JSON.stringify({ ...backup, version: 99 }), /INVALID/],
      [JSON.stringify({ version: 1, roster: backup.roster, ledger: backup.ledger }), /OLD BACKUP/],
      [JSON.stringify(damaged), /SLOT 4 IS DAMAGED/],
    ];
    for (const [text, reason] of cases) {
      await expect(importSaveBackup(text)).rejects.toThrow(reason);
      expect(await state()).toBe(before);
    }
    vi.mocked(setMany).mockRejectedValueOnce(new DOMException('full', 'QuotaExceededError'));
    await expect(importSaveBackup(JSON.stringify(backup))).rejects.toThrow(/BLOCKED OR FULL/);
    expect(await state()).toBe(before);
  });

  test('A roster that cannot be written takes the restored saves back', async () => {
    await threeCharacters();
    const backup = await exportSaveBackup();
    await storeSaveForSlot(0, playedSave(9));
    const before = JSON.stringify(await get(saveKeyForSlot(0)));
    const full = {
      getItem: (key: string) => localStorage.getItem(key),
      setItem() {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem() {},
    };
    await expect(importSaveBackup(backup, full)).rejects.toThrow(/NOTHING CHANGED/);
    expect(JSON.stringify(await get(saveKeyForSlot(0)))).toBe(before);
  });
});
