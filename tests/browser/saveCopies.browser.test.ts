import { clear, get, set } from 'idb-keyval';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createCharacterInSlot, createEmptyRoster, saveRoster } from '../../src/game/rosterStorage';
import { loadRawSave, saveKeyForSlot, storeSaveForSlot } from '../../src/game/storage';
import type { SaveCopy } from '../../src/game/storage/copies';
import { createSim, destroySim } from '../../src/sim/create';
import { parseSave, toSave } from '../../src/sim/save';

// Real IndexedDB: the copy needs the save from before the write, asked for without waiting.
async function wipe() {
  localStorage.clear();
  await clear();
}
beforeEach(wipe);
afterEach(async () => {
  vi.useRealTimers();
  await wipe();
});

test('Restore a copy: after five minutes of play the save before the last one comes back', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const sim = createSim({ seed: 5, scene: 'hub', skipPrologue: true });
  const base = toSave(sim);
  destroySim(sim);
  const at = (level: number) => ({ ...base, run: { ...base.run, level } });
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0));

  await storeSaveForSlot(0, at(1));
  for (let i = 1; i <= 25; i++) {
    vi.setSystemTime(Date.now() + 12_000);
    await storeSaveForSlot(0, at(1 + i));
  }
  const key = saveKeyForSlot(0);
  expect(parseSave(await get(key))?.run.level).toBe(26);
  expect(parseSave((await get<SaveCopy>(`${key}.bak1`))?.save)?.run.level).toBe(25);
  expect(parseSave((await get<SaveCopy>(`${key}.bak2`))?.save)?.run.level).toBe(1);

  await set(key, { ...at(26), run: { ...base.run, level: 0 } });
  expect(parseSave(await loadRawSave())?.run.level).toBe(25);
});
