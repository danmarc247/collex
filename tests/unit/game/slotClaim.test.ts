/** Spec `save-recovery`, "One tab plays a character". */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { db } from '../fixtures/idbMemory';

vi.mock('idb-keyval', async () => (await import('../fixtures/idbMemory')).idbKeyval);

import { createFlow } from '../../../src/game/flow';
import type { CharacterSession } from '../../../src/game/game/characterSession';
import { createSaving } from '../../../src/game/game/saving';
import { CLAIM_GRACE_MS, claimSlot, type SlotLocks } from '../../../src/game/storage/slotClaim';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Sim } from '../../../src/sim/world/sim';

/** One lock per name, handed to the next in line when its holder is gone. */
function lockManager() {
  const lines = new Map<string, (() => void)[]>();
  const grant = (name: string) => lines.get(name)?.[0]?.();
  return {
    request(name: string, use: () => Promise<unknown>) {
      const line = lines.get(name) ?? [];
      lines.set(name, line);
      line.push(() => void use());
      if (line.length === 1) grant(name);
      return new Promise<never>(() => {});
    },
    /** The tab that holds the lock is closed. */
    closeHolder(name: string) {
      lines.get(name)?.shift();
      grant(name);
    },
  } satisfies SlotLocks & { closeHolder(name: string): void };
}

let sim: Sim;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  db.reset();
  sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
});
afterEach(() => {
  destroySim(sim);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('claimSlot', () => {
  test('without a lock manager the slot is never blocked', () => {
    const change = vi.fn();
    const claim = claimSlot(0, change, undefined);
    vi.advanceTimersByTime(CLAIM_GRACE_MS * 2);
    expect(claim.blocked()).toBe(false);
    expect(change).not.toHaveBeenCalled();
  });

  test('a lock manager that refuses does not stop saving', async () => {
    const claim = claimSlot(0, vi.fn(), { request: () => Promise.reject(new Error('SecurityError')) });
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(CLAIM_GRACE_MS * 2);
    expect(claim.blocked()).toBe(false);
  });

  test('a page that is just closing gives the slot over without a warning', () => {
    const locks = lockManager();
    claimSlot(0, vi.fn(), locks);
    const change = vi.fn();
    const claim = claimSlot(0, change, locks);
    vi.advanceTimersByTime(CLAIM_GRACE_MS - 1);
    locks.closeHolder('collex:slot:0');
    vi.advanceTimersByTime(CLAIM_GRACE_MS);
    expect(claim.blocked()).toBe(false);
    expect(change).not.toHaveBeenCalled();
  });

  test('another slot is free', () => {
    const locks = lockManager();
    claimSlot(0, vi.fn(), locks);
    const claim = claimSlot(1, vi.fn(), locks);
    vi.advanceTimersByTime(CLAIM_GRACE_MS);
    expect(claim.blocked()).toBe(false);
  });
});

const session: CharacterSession = {
  plan: () => 'run',
  begin() {},
  hasProgress: () => true,
  saveTarget: () => 0,
  takeFirstSave: () => false,
  recordProgress() {},
};

// Scenario: First tab closes
test('Same character in two tabs: the second one is told, saves nothing, and goes on when the first closes', async () => {
  const locks = lockManager();
  vi.stubGlobal('navigator', { locks });
  const tab = () => {
    const tabConflict = vi.fn();
    const saveWarning = vi.fn();
    const saving = createSaving({
      sim,
      session,
      flow: createFlow(false),
      modules: { narrator: null },
      testMode: false,
      useSaves: true,
      seenBeatIds: () => new Set(),
      saveWarning,
      tabConflict,
    });
    expect(saving.begin()).toBe(true);
    return { saving, tabConflict, saveWarning };
  };
  const first = tab();
  const second = tab();
  vi.advanceTimersByTime(CLAIM_GRACE_MS);
  expect(first.tabConflict).not.toHaveBeenCalled();
  expect(second.tabConflict).toHaveBeenLastCalledWith(true);

  await second.saving.persist();
  expect(db.writes).toBe(0);
  await first.saving.persist();
  expect(db.writes).toBeGreaterThan(0);
  expect(first.tabConflict).not.toHaveBeenCalled();
  expect(second.saveWarning).not.toHaveBeenCalled();

  const before = db.writes;
  locks.closeHolder('collex:slot:0');
  await second.saving.persist();
  expect(second.tabConflict).toHaveBeenLastCalledWith(false);
  expect(db.writes).toBeGreaterThan(before);
});

// Scenario: No lock manager
test.each([
  ['no lock manager', {}],
  ['a refusing one', { locks: { request: () => Promise.reject(new Error('SecurityError')) } }],
])('No lock manager: with %s the character is saved as usual', async (_, browser) => {
  vi.stubGlobal('navigator', browser);
  const tabConflict = vi.fn();
  const saving = createSaving({
    sim,
    session,
    flow: createFlow(false),
    modules: { narrator: null },
    testMode: false,
    useSaves: true,
    seenBeatIds: () => new Set(),
    saveWarning() {},
    tabConflict,
  });
  expect(saving.begin()).toBe(true);
  await Promise.resolve();
  vi.advanceTimersByTime(CLAIM_GRACE_MS * 2);
  await saving.persist();
  expect(db.writes).toBeGreaterThan(0);
  expect(tabConflict).not.toHaveBeenCalled();
});
