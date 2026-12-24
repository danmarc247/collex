/** Rulebook progression, "When the game saves": after 12 seconds of play, and when the page is hidden. */
import { afterEach, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { watchPage } from '../../../src/game/game/pageEvents';
import { createSaving } from '../../../src/game/game/saving';

const idb = vi.hoisted(() => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('idb-keyval', () => ({ ...idb, setMany: async () => {}, del: async () => {}, keys: async () => [] }));

import { createSim, destroySim } from '../../../src/sim/create';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('the character is stored once more than 12 seconds were played, then the count starts again', () => {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  const saving = createSaving({
    sim,
    flow: createFlow(true),
    session: {
      plan: () => 'run',
      begin() {},
      hasProgress: () => true,
      saveTarget: () => 0,
      takeFirstSave: () => false,
      recordProgress() {},
    },
    modules: { narrator: null },
    testMode: false,
    useSaves: true,
    seenBeatIds: () => new Set(),
    saveWarning() {},
  });
  for (let second = 0; second < 12; second++) saving.played(1);
  expect(idb.set).not.toHaveBeenCalled();
  saving.played(0.5);
  expect(idb.set).toHaveBeenCalledTimes(1);
  for (let second = 0; second < 12; second++) saving.played(1);
  expect(idb.set).toHaveBeenCalledTimes(1);
  destroySim(sim);
});

test('hiding the page stores the character; showing it again does not', () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', new EventTarget());
  const persist = vi.fn();
  const stop = watchPage({
    flow: createFlow(true),
    audio: null,
    collapse: { phase: 'idle' },
    testMode: false,
    persist,
  });
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  expect(persist).toHaveBeenCalledTimes(1);
  page.visibilityState = 'visible';
  page.dispatchEvent(new Event('visibilitychange'));
  expect(persist).toHaveBeenCalledTimes(1);
  stop();
});
