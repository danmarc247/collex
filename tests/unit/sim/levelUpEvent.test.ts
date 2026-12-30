import { expect, test } from 'vitest';
import { setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { grantXp, xpForLevel } from '../../../src/sim/systems/rating';
import { Run } from '../../../src/sim/world/traits';
import { makeSim, runState } from './helpers';

function atLevel(level: number) {
  const sim = makeSim({ scene: 'hub' });
  sim.world.set(Run, { ...runState(sim), level, xp: 0, xpNext: xpForLevel(level) });
  sim.events.length = 0;
  return sim;
}
test('one grant from 2 to 3 announces the passive, the starter pair and the rarity once', () => {
  const sim = atLevel(2);
  grantXp(sim, xpForLevel(2));
  expect(sim.events.filter((e) => e.type === 'levelUp')).toEqual([
    {
      type: 'levelUp',
      from: 2,
      to: 3,
      unlocks: ['reinforced_bulkhead', 'slurry_trench', 'blood_orbit', 'tier:2'],
    },
  ]);
  expect(sim.events.filter((e) => e.type === 'rarityUnlock')).toEqual([{ type: 'rarityUnlock', tier: 2 }]);
});
test('a single grant from 4 to 6 announces both milestones together', () => {
  const sim = atLevel(4);
  grantXp(sim, xpForLevel(4) + xpForLevel(5));
  expect(sim.events.filter((e) => e.type === 'levelUp')).toEqual([
    {
      type: 'levelUp',
      from: 4,
      to: 6,
      unlocks: ['kinetic_siphon', 'impact_momentum', 'rebar_sweep', 'tier:3'],
    },
  ]);
});
test('XP at level 30 emits nothing', () => {
  const sim = atLevel(30);
  expect(grantXp(sim, 100000)).toBe(false);
  expect(sim.events).toEqual([]);
});
test('grants below a threshold are silent and consecutive level-ups stay separate', () => {
  const sim = atLevel(2);
  grantXp(sim, xpForLevel(2) - 1);
  expect(sim.events).toEqual([]);
  grantXp(sim, 1);
  grantXp(sim, xpForLevel(3));
  expect(sim.events.filter((e) => e.type === 'levelUp').map((e) => [e.from, e.to])).toEqual([
    [2, 3],
    [3, 4],
  ]);
});

test.each([
  ['vanguard_breacher', 'seismic_overdrive', 'rig_overclock'],
  ['arc_technician', 'harmonic_overload', 'cryo_vent'],
  ['optic_marksman', 'zero_latency_execution', 'void_shutter'],
] as const)('level 16 grants only the active %s keystone and skill', (profile, keystone, skill) => {
  const sim = atLevel(15);
  setActiveChassisProfile(sim, profile);
  grantXp(sim, xpForLevel(15));
  expect(sim.events.filter((e) => e.type === 'levelUp')).toEqual([
    { type: 'levelUp', from: 15, to: 16, unlocks: [keystone, skill] },
  ]);
});
