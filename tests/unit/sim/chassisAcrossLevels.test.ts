import { afterEach, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { CHASSIS_PROFILE_IDS, setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { loadLevel } from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Run } from '../../../src/sim/world/traits';

let sim: Sim | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

test.each(CHASSIS_PROFILE_IDS)('%s keeps its bonuses through every level change', (profile) => {
  const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sim = s;
  const r = s.world.get(Run);
  if (!r) throw new Error('no run');
  s.world.set(Run, { ...r, level: 16 });
  const bare = { ...s.p.stats };
  s.statsDirty = true;
  setActiveChassisProfile(s, profile);
  step(s, noActions());
  const before = { ...s.p.stats };
  expect(before).not.toEqual(bare);

  for (const scene of ['tenement', 'hub', 'tenement'] as const) {
    loadLevel(s, scene, 0);
    expect(s.world.get(Run)?.scene).toBe(scene);
    expect(s.p.stats).toEqual(before);
    step(s, noActions());
    expect(s.p.stats).toEqual(before);
  }
});
