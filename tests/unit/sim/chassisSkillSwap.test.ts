import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import {
  CHASSIS_PROFILE_IDS,
  type ChassisProfileId,
  setActiveChassisProfile,
} from '../../../src/sim/systems/chassisProfiles';
import {
  assignSkillToSlot,
  CHASSIS_SKILL_UNLOCKS,
  getSkillLoadout,
  resolveSkillEligibility,
} from '../../../src/sim/systems/skills';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Inventory, Player, Run } from '../../../src/sim/world/traits';

/* Collex-0rl2: skills of the old chassis stayed in the bar after a respec and could still be cast. */

const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

/** Level 16 in the hub on `profile`, with the starter gear's skills replaced by all three of the chassis. */
function chassisSim(profile: ChassisProfileId): Sim {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  sims.push(sim);
  const run = sim.world.get(Run);
  const inv = sim.world.get(Inventory);
  if (!run || !inv) throw new Error('no run');
  run.level = 16;
  sim.world.set(Run, run);
  inv.currencies.scrip = 1_000_000;
  setActiveChassisProfile(sim, profile);
  step(sim, noActions());
  return sim;
}

function respec(sim: Sim, profileId: ChassisProfileId): void {
  const a = noActions();
  a.commands.push({ type: 'respec_chassis', profileId });
  step(sim, a);
}

function castTypes(sim: Sim, slot: number): string[] {
  const pe = sim.world.queryFirst(Player);
  const P = pe?.get(Player);
  if (!pe || !P) throw new Error('no player');
  pe.set(Player, { ...P, energy: P.energyMax });
  const a = noActions();
  if (slot === 0) a.skill1 = true;
  else if (slot === 1) a.skill2 = true;
  else if (slot === 2) a.skill3 = true;
  else a.skill4 = true;
  step(sim, a);
  return sim.events.map((e) => e.type as string);
}

const pairs = CHASSIS_PROFILE_IDS.flatMap((from) =>
  CHASSIS_PROFILE_IDS.filter((to) => to !== from).map((to) => [from, to] as const),
);

describe('chassis change and the skill bar', () => {
  test.each(pairs)('%s to %s: old chassis skills leave the bar, item skills stay', (from, to) => {
    const sim = chassisSim(from);
    const own = CHASSIS_SKILL_UNLOCKS[from].map((g) => g.skillId);
    // Slot 1 keeps what the starter weapon grants; the rest is filled from the chassis.
    const item = getSkillLoadout(sim).slots.find((s) => s.sourceItemId !== null)?.skillId ?? null;
    expect(item).not.toBeNull();
    assignSkillToSlot(sim, 0, item);
    const bound = own.filter((id) => resolveSkillEligibility(sim, id).source === 'chassis').slice(0, 2);
    expect(bound).toHaveLength(2);
    bound.forEach((id, i) => {
      expect(assignSkillToSlot(sim, i + 2, id)).toBe(true);
    });

    respec(sim, to);

    const slots = getSkillLoadout(sim).slots.map((s) => s.skillId);
    for (const id of bound) expect(slots).not.toContain(id);
    expect(slots[0]).toBe(item);
    expect(castTypes(sim, 2)).not.toContain('skillCast');
    expect(castTypes(sim, 0)).toContain('skillCast');
  });

  test('a chassis skill that is mid-cast is cancelled by the change', () => {
    const sim = chassisSim('arc_technician');
    assignSkillToSlot(sim, 3, 'arc_discharge');
    expect(castTypes(sim, 3)).toContain('skillCast');
    respec(sim, 'optic_marksman');
    expect(getSkillLoadout(sim).activeSlot).toBe(-1);
  });
});
