import { describe, expect, test } from 'vitest';
import { deployPastPrologue } from '../../../src/game/deployPastPrologue';
import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';
import { getSector1FloorDescent } from '../../../src/sim/systems/flow';
import { Run } from '../../../src/sim/traits';

describe('Skip to Sector I from the tutorial (Collex-dr1y)', () => {
  test('a new character arrives in the Tenement, and a reload does not bring the tutorial back', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: false });
    expect(sim.prologue?.prologueCompleted).toBe(false);

    deployPastPrologue(sim);
    expect(sim.world.get(Run)?.scene).toBe('tenement');
    expect(sim.prologue?.prologueCompleted).toBe(true);
    const save = toSave(sim);
    destroySim(sim);

    const reloaded = createSim({ seed: 7, scene: 'hub', save });
    expect(reloaded.prologue?.prologueCompleted).toBe(true);
    expect(reloaded.level.theme).toBe('hub');
    destroySim(reloaded);
  });

  test('a save from inside the tutorial leaves it too', () => {
    const first = createSim({ seed: 7, scene: 'hub', skipPrologue: false });
    const save = toSave(first);
    destroySim(first);

    const sim = createSim({ seed: 7, scene: 'hub', save });
    expect(sim.prologue?.prologueCompleted).toBe(false);
    deployPastPrologue(sim);
    expect(sim.level.theme).toBe('tenement');
    expect(sim.prologue?.prologueCompleted).toBe(true);
    destroySim(sim);
  });

  test('the character stands on floor 1 of Corroded Noir, as after the gate of the outpost', () => {
    const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: false });
    deployPastPrologue(sim);
    expect(sim.level.tilesetId).toBe('corroded_noir');
    expect(getSector1FloorDescent(sim)).toMatchObject({ zoneId: 'corroded_noir', currentFloor: 1 });
    destroySim(sim);
  });
});
