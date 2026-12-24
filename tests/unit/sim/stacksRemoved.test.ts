/** `openspec/changes/remove-endless-stacks`: no way into endless floors, one fixed preview floor stays. */
import { afterEach, describe, expect, test } from 'vitest';

import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';
import { SaveSchema } from '../../../src/sim/save/schema';
import { step } from '../../../src/sim/step';
import { nextStop, travel } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import type { Sim } from '../../../src/sim/world/sim';
import { Run } from '../../../src/sim/world/traits';
import { actions } from './helpers';

const sims: Sim[] = [];
function make(scene: 'hub' | 'stacks', depth?: number): SimInternal {
  const sim = createSim({ seed: 7, scene, depth });
  sims.push(sim);
  return sim as SimInternal;
}
const scene = (sim: Sim) => sim.world.get(Run)?.scene;

afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

describe('No endless floors', () => {
  test('The gate refuses the Stacks', () => {
    const sim = make('hub');
    sim.world.set(Run, { nearStation: 'gate' });
    expect(travel(sim, 'stacks', 3)).toBe(false);
    expect(scene(sim)).toBe('hub');
  });

  test('The exit of the preview floor leads to the Outpost', () => {
    expect(nextStop('stacks')).toEqual({ scene: 'hub', depth: 0 });
    const sim = make('stacks');
    sim.world.set(Run, { exitOpen: true, nearStation: 'exit' });
    sim.events.length = 0;
    expect(travel(sim, 'stacks')).toBe(false);
    expect(travel(sim, 'hub')).toBe(true);
    expect(scene(sim)).toBe('hub');
  });

  test('The preview floor is the same at every requested depth', () => {
    const a = make('stacks', 1);
    const b = make('stacks', 9);
    expect(b.level.depth).toBe(1);
    expect(b.level.w).toBe(196);
    expect(b.level.tiles).toEqual(a.level.tiles);
    expect(b.level.spawns).toEqual(a.level.spawns);
  });

  test('No best depth is counted, shown to tests or saved', () => {
    const sim = make('stacks');
    step(sim, actions());
    expect(sim.world.get(Run)).not.toHaveProperty('bestDepth');
    expect(JSON.stringify(toSave(sim))).not.toContain('bestDepth');
  });

  test('A save from before keeps the Outposts its best depth had opened', () => {
    const save = structuredClone(toSave(make('hub')));
    delete save.run.outpost;
    const old = { ...save, run: { ...save.run, sectorsCleared: 1, bestDepth: 3 } };
    expect(SaveSchema.safeParse(old).success).toBe(true);
    const sim = createSim({ seed: 7, scene: 'hub', save: old });
    sims.push(sim);
    expect(sim.world.get(Run)?.outpost).toBe(3);
  });
});
