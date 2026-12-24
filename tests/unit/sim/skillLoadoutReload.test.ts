import { describe, expect, it } from 'vitest';
import { createSim } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import { getSkillLoadout } from '../../../src/sim/systems';
import { swapSkillSlots } from '../../../src/sim/systems/skills';

describe('skillLoadout save/reload persistence', () => {
  it('preserves custom skill slot bindings through toSave -> parseSave -> createSim', () => {
    const sim = createSim({ scene: 'hub', seed: 7 });
    const loadout = getSkillLoadout(sim);
    const firstBound = loadout.slots.findIndex((slot) => slot.skillId !== null);
    expect(firstBound).toBeGreaterThanOrEqual(0);
    const targetSlot = firstBound === 3 ? 2 : 3;

    swapSkillSlots(loadout, firstBound as 0 | 1 | 2 | 3, targetSlot as 0 | 1 | 2 | 3);
    const expectedSlots = loadout.slots.map((slot) => slot.skillId);

    const parsed = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(parsed.skillLoadout).toEqual(expectedSlots);

    const reloaded = createSim({ scene: 'hub', seed: 7, save: parsed });
    expect(getSkillLoadout(reloaded).slots.map((slot) => slot.skillId)).toEqual(expectedSlots);
  });
});
