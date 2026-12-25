import { clear, get, set } from 'idb-keyval';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createCharacterInSlot, createEmptyRoster, saveRoster } from '../../src/game/contracts/rosterStorage';
import { createFlow } from '../../src/game/flow';
import { createCharacterSession } from '../../src/game/game/characterSession';
import { createSaving } from '../../src/game/game/saving';
import { createHud, createHudStore } from '../../src/game/hud';
import { loadRawSave, saveKeyForSlot, storeSaveForSlot } from '../../src/game/storage';
import type { SaveCopy } from '../../src/game/storage/copies';
import { CLAIM_GRACE_MS, claimSlot } from '../../src/game/storage/slotClaim';
import { createSim, destroySim } from '../../src/sim/create';
import { parseSave, toSave } from '../../src/sim/save';
import { step } from '../../src/sim/step';
import { noActions } from '../../src/sim/world/actions';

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

test('Storage full and recovery: only consecutive failures warn and the next saved character clears the HUD', async () => {
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0));
  const session = createCharacterSession({ hasSave: false });
  session.begin();
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  store.setState({ flow: 'playing' });
  const hud = createHud(host, store, {
    command() {},
    flow() {},
    openStation() {},
    toggleInventory() {},
    settings() {},
    uiSound() {},
  });
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  const flow = createFlow(true);
  const saving = createSaving({
    sim,
    session,
    flow,
    modules: { narrator: null },
    useSaves: true,
    testMode: false,
    seenBeatIds: () => new Set(),
    saveWarning: (saveWarning) => store.setState({ saveWarning }),
  });
  const put = vi.spyOn(IDBObjectStore.prototype, 'put');
  const fail = async () => {
    put.mockImplementationOnce(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await saving.persist();
  };
  const visible = () =>
    host.querySelector<HTMLElement>('[data-testid=save-warning]')?.getClientRects().length;
  try {
    await fail();
    expect(visible()).toBeFalsy();
    await saving.persist();
    await fail();
    expect(visible()).toBeFalsy();
    await fail();
    expect(visible()).toBeTruthy();
    expect(host.querySelector('[data-testid=save-warning]')?.textContent).toMatch(
      /progress is not being saved/i,
    );
    expect(flow.state).toBe('playing');
    expect(hud.capturesInput()).toBe(false);
    step(sim, noActions());
    await saving.persist();
    expect(visible()).toBeFalsy();
    expect(parseSave(await get(saveKeyForSlot(0)))?.seed).toBe(7);
  } finally {
    put.mockRestore();
    hud.dispose();
    host.remove();
    destroySim(sim);
  }
});

test('Two tabs: the older game cannot overwrite the newer save, and the player is told', async () => {
  const sim = createSim({ seed: 5, scene: 'hub', skipPrologue: true });
  const base = toSave(sim);
  const at = (level: number) => ({ ...base, run: { ...base.run, level } });
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0));
  await storeSaveForSlot(0, at(3));
  await loadRawSave();
  // A second copy of the module is what a second tab has: the same browser storage, its own memory.
  const path = '../../src/game/storage/index.ts?tab=second';
  const second = (await import(/* @vite-ignore */ path)) as typeof import('../../src/game/storage');
  await second.loadRawSave();
  expect(await second.storeSaveForSlot(0, at(9))).toBe(true);

  const session = createCharacterSession({ hasSave: true });
  session.begin();
  const saveWarning = vi.fn();
  const saving = createSaving({
    sim,
    session,
    flow: createFlow(true),
    modules: { narrator: null },
    useSaves: true,
    testMode: false,
    seenBeatIds: () => new Set(),
    saveWarning,
  });
  const notice = () => document.querySelector('[data-testid=tab-notice]');
  try {
    expect(notice()).toBeNull();
    await saving.persist();
    expect(parseSave(await get(saveKeyForSlot(0)))?.run.level).toBe(9);
    expect(notice()?.getAttribute('role')).toBe('alert');
    expect(notice()?.textContent).toMatch(/another tab/);
    expect(saveWarning).not.toHaveBeenCalled();
    // After a reload this tab holds the newer save and saves again.
    await loadRawSave();
    await saving.persist();
    expect(notice()).toBeNull();
    expect(parseSave(await get(saveKeyForSlot(0)))?.run.level).toBe(1);
  } finally {
    notice()?.remove();
    destroySim(sim);
  }
});

test('One tab plays a character: the browser lock keeps a second claim out, and other slots are free', async () => {
  const taken = vi.fn();
  const [first, second, other] = [claimSlot(4, vi.fn()), claimSlot(4, taken), claimSlot(5, vi.fn())];
  await vi.waitFor(() => expect(taken).toHaveBeenCalledWith(true), { timeout: CLAIM_GRACE_MS + 2000 });
  expect([first.blocked(), second.blocked(), other.blocked()]).toEqual([false, true, false]);
});
