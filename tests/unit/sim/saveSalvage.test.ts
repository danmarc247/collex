import { describe, expect, it } from 'vitest';
import { createSim } from '../../../src/sim/create';
import { parseSave, salvageSave, toSave } from '../../../src/sim/save';
import { must } from '../../../src/sim/systems';
import { Run } from '../../../src/sim/world/traits';

function makeLevel7Save() {
  const sim = createSim({ scene: 'hub', seed: 7 });
  const run = must(sim.world.get(Run));
  sim.world.set(Run, { ...run, level: 7, xp: 42, kills: 19 });
  return JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
}

describe('salvageSave optional-field fault tolerance', () => {
  it('keeps parseSave strict while salvaging valid core and other optional fields when one optional sub-schema fails', () => {
    const raw = makeLevel7Save();
    raw.rarityPacing = { maxUnlockedTier: 999 };
    raw.sectorProgress = { outpost2GateState: 'corrupt_enum_value' };
    raw.seenBeatIds = [''];

    expect(parseSave(raw)).toBeNull();

    const salvaged = salvageSave(raw);
    expect(salvaged).not.toBeNull();
    if (!salvaged) return;
    expect(salvaged.run.level).toBe(7);
    expect(salvaged.run.xp).toBe(42);
    expect(salvaged.run.kills).toBe(19);
    expect(salvaged.rarityPacing).toBeUndefined();
    expect(salvaged.sectorProgress).toBeUndefined();
    expect(salvaged.seenBeatIds).toBeUndefined();
    // Other valid optional fields remain intact.
    expect(salvaged.chassisProfile).toBeDefined();
    expect(parseSave(salvaged)).not.toBeNull();
  });

  it('rejects saves whose core run or inventory is corrupted', () => {
    const badRun = makeLevel7Save();
    (badRun.run as Record<string, unknown>).level = 0;
    expect(salvageSave(badRun)).toBeNull();

    const badInv = makeLevel7Save();
    (badInv.inventory as Record<string, unknown>).stims = 999;
    expect(salvageSave(badInv)).toBeNull();
  });
});
