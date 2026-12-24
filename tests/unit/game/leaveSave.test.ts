import { afterEach, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createSaving } from '../../../src/game/game/saving';

const idb = vi.hoisted(() => ({ get: vi.fn(async () => undefined), set: vi.fn(async () => {}) }));
vi.mock('idb-keyval', () => ({ ...idb, setMany: async () => {}, del: async () => {}, keys: async () => [] }));

import { type CharacterSession, persistCharacter } from '../../../src/game/characterSession';
import { saveKeyForSlot } from '../../../src/game/storage';
import { saveOnLeave } from '../../../src/game/storage/leaveSave';
import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { deployZone, descend, killAll } from '../fixtures/campaignRun';

const session: CharacterSession = {
  plan: () => 'run',
  begin() {},
  hasProgress: () => true,
  saveTarget: () => 0,
  takeFirstSave: () => false,
  recordProgress() {},
};

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
  vi.clearAllMocks();
});
function start(): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true }) as SimInternal;
  sims.push(sim);
  return sim;
}

describe('Save on leaving and on floor change', () => {
  test('Tab closed: the write has started before the pagehide handler returns', () => {
    const sim = start();
    const page = new EventTarget();
    const off = saveOnLeave(() => persistCharacter(session, () => toSave(sim), null), page);
    page.dispatchEvent(new Event('pagehide'));
    // No await in between.
    expect(idb.set).toHaveBeenCalledWith(saveKeyForSlot(0), expect.objectContaining({ v: 2 }));
    off();
    page.dispatchEvent(new Event('pagehide'));
    expect(idb.set).toHaveBeenCalledTimes(1);
  });

  test('Next floor: the save names the Zone and floor 2', () => {
    const sim = start();
    deployZone(sim, 'corroded_noir');
    expect(toSave(sim)).toMatchObject({ resume: { zoneId: 'corroded_noir', floor: 1 } });
    killAll(sim);
    step(sim, noActions());
    descend(sim);
    expect(toSave(sim)).toMatchObject({ resume: { zoneId: 'corroded_noir', floor: 2 } });
  });
});
test('a failed story write retries without needing another narrator change', async () => {
  const sim = start();
  const data = () => toSave(sim);
  const narrator = {
    save: vi.fn<() => string | null>().mockReturnValueOnce('story at the gate').mockReturnValue(null),
  };
  idb.set.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('quota'));
  const playing = { ...session };
  expect(await persistCharacter(playing, data, narrator)).toBe(false);
  expect(await persistCharacter(playing, data, narrator)).toBe(true);
  expect(idb.set).toHaveBeenLastCalledWith('collex:story:slot:0', 'story at the gate');
  await persistCharacter(playing, data, narrator);
  expect(idb.set).toHaveBeenCalledTimes(5);
});
test('overlapping writes start immediately and report failure streaks in request order', async () => {
  const saveWarning = vi.fn();
  const saving = createSaving({
    sim: start(),
    flow: createFlow(true),
    session,
    modules: { narrator: null },
    testMode: false,
    useSaves: true,
    seenBeatIds: () => new Set(),
    saveWarning,
  });
  let rejectFirst!: (err: Error) => void;
  const first = new Promise<void>((_, reject) => {
    rejectFirst = reject;
  });
  idb.set.mockReturnValueOnce(first).mockRejectedValueOnce(new Error('quota'));
  const writes = [saving.persist(), saving.persist(), saving.persist()];
  expect(idb.set).toHaveBeenCalledTimes(3);
  expect(saveWarning).not.toHaveBeenCalled();
  rejectFirst(new Error('quota'));
  await Promise.all(writes);
  expect(saveWarning.mock.calls).toEqual([[true], [false]]);
});
