import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createSaving } from '../../../src/game/game/saving';

vi.mock('idb-keyval', async () => (await import('../fixtures/idbMemory')).idbKeyval);

import { type CharacterSession, persistCharacter } from '../../../src/game/game/characterSession';
import { saveKeyForSlot } from '../../../src/game/storage';
import { saveOnLeave } from '../../../src/game/storage/leaveSave';
import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { deployZone, descend, killAll } from '../fixtures/campaignRun';
import { db } from '../fixtures/idbMemory';

const session: CharacterSession = {
  plan: () => 'run',
  begin() {},
  hasProgress: () => true,
  saveTarget: () => 0,
  takeFirstSave: () => false,
  recordProgress() {},
};

const sims: SimInternal[] = [];
beforeEach(() => db.reset());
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
  test('Tab closed: the write has started before the pagehide handler returns', async () => {
    const sim = start();
    const page = new EventTarget();
    const off = saveOnLeave(() => persistCharacter(session, () => toSave(sim), null), page);
    page.dispatchEvent(new Event('pagehide'));
    // No await in between.
    expect(db.writes).toBe(1);
    await vi.waitFor(() => expect(db.data.get(saveKeyForSlot(0))).toMatchObject({ v: 2 }));
    off();
    page.dispatchEvent(new Event('pagehide'));
    expect(db.writes).toBe(1);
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
  const story = 'collex:story:slot:0';
  db.failing.add(story);
  const playing = { ...session };
  expect(await persistCharacter(playing, data, narrator)).toBe(false);
  db.failing.clear();
  expect(await persistCharacter(playing, data, narrator)).toBe(true);
  expect(db.data.get(story)).toBe('story at the gate');
  db.data.delete(story);
  expect(await persistCharacter(playing, data, narrator)).toBe(true);
  expect(db.data.has(story)).toBe(false);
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
  const release = db.hold();
  db.failing.add(saveKeyForSlot(0));
  const writes = [saving.persist(), saving.persist(), saving.persist()];
  expect(db.writes).toBe(3);
  expect(saveWarning).not.toHaveBeenCalled();
  db.failAttempts = 2;
  release();
  await Promise.all(writes);
  expect(saveWarning.mock.calls).toEqual([[true], [false]]);
});
