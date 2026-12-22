import { afterEach, describe, expect, test } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';
import { type ExtendedSaveData, parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { enterFinale } from '../../../src/sim/systems/finaleRuntime';
import { deployPrologueZone0, offeredResume } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { Clock, Health, Inventory, Run } from '../../../src/sim/traits';
import { saveAt } from '../fixtures/campaignRoute';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function open(save?: ExtendedSaveData | null, skipPrologue = true): SimInternal {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue, ...(save ? { save } : {}) }) as SimInternal;
  sims.push(sim);
  return sim;
}
const reopen = (sim: SimInternal) => {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  if (!save) throw new Error('save refused');
  return open(save, false);
};

describe('no resume choice', () => {
  test('No resume into the finale: the character loads in the outpost', () => {
    const sim = open(saveAt(4, { cleared: 3, signed: true }));
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
    step(sim, noActions());
    const again = reopen(sim);
    expect(again.world.get(Run)?.scene).toBe('hub');
    expect(offeredResume(again)).toBeUndefined();
  });

  test('Unfinished prologue: it starts in the corridor again', () => {
    const sim = open(null, false);
    deployPrologueZone0(sim);
    step(sim, noActions());
    const place = sim.level.zoneId;
    const again = reopen(sim);
    expect(offeredResume(again)).toBeUndefined();
    expect(again.level.zoneId).toBe(place);
    expect(again.prologue?.prologueCompleted).toBe(false);
  });
});

describe('What a run save holds', () => {
  const base = () => toSave(open());

  test('Round trip: same seed, inventory and counters', () => {
    const sim = open(saveAt(1));
    const again = reopen(sim);
    expect(again.world.get(Clock)?.seed).toBe(sim.world.get(Clock)?.seed);
    expect(again.world.get(Inventory)).toEqual(sim.world.get(Inventory));
    const counters = (s: SimInternal) => {
      const { kills, deaths, sectorsCleared, bestDepth, compliance, friction, fellFor } = toSave(s).run;
      return { kills, deaths, sectorsCleared, bestDepth, compliance, friction, fellFor };
    };
    expect(counters(again)).toEqual(counters(sim));
  });

  test('Duplicate item ids are rejected', () => {
    const save = base();
    const item = generateItem(createRng(3), save.inventory, { level: 1, tier: 1, kind: 'weapon' });
    expect(parseSave({ ...save, inventory: { ...save.inventory, items: [item] } })).not.toBeNull();
    expect(parseSave({ ...save, inventory: { ...save.inventory, items: [item, item] } })).toBeNull();
  });

  test('Level and XP survive', () => {
    const save = base();
    const parsed = parseSave({ ...save, run: { ...save.run, level: 7, xp: 55 } });
    const sim = open(parsed);
    expect(sim.world.get(Run)).toMatchObject({ level: 7, xp: 55, xpNext: xpForLevel(7) });
    expect(sim.player?.get(Health)?.max).toBe(172);
  });

  test.each([
    ['level 0', { level: 0 }],
    ['a fractional level', { level: 2.5 }],
    ['XP at the XP needed', { level: 7, xp: xpForLevel(7) }],
  ])('Invalid level or XP: %s is rejected', (_name, run) => {
    const save = base();
    expect(parseSave({ ...save, run: { ...save.run, ...run } })).toBeNull();
  });

  test('a level above the cap, from before there was one, becomes level 30', () => {
    const save = base();
    expect(parseSave({ ...save, run: { ...save.run, level: 45, xp: 900 } })?.run).toMatchObject({
      level: 30,
      xp: 0,
    });
  });
});
