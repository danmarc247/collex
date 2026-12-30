/** The prompt for the first combination on its way from the simulation to the HUD. */
import { expect, test } from 'vitest';
import { createComboHintFeed } from '../../../src/game/hudSync/comboHint';
import { step } from '../../../src/sim/step';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { Run } from '../../../src/sim/world/traits';
import { actions, invulnerable, placePlayer, refSim, runState, spawn } from '../sim/helpers';

function fightAtLevel3() {
  const sim = refSim();
  sim.world.set(Run, { ...runState(sim), level: 3 });
  placePlayer(sim, 12, 12);
  invulnerable(sim);
  spawn(sim, 'enforcer', 12, 16, { awake: true });
  return sim;
}

test('the feed is empty before the fight, names the keys in it, and keeps its object', () => {
  const sim = fightAtLevel3();
  const feed = createComboHintFeed();
  expect(feed.read(sim)).toBeNull();
  step(sim, actions());
  const first = feed.read(sim);
  const { slots } = getSkillLoadout(sim);
  expect(slots[first?.poisonSlot ?? -1]?.skillId).toBe('slurry_trench');
  expect(slots[first?.burnSlot ?? -1]?.skillId).toBe('blood_orbit');
  step(sim, actions());
  expect(feed.read(sim)).toBe(first);
});

test('moving a skill to another key during the prompt shows the new key', () => {
  const sim = fightAtLevel3();
  const feed = createComboHintFeed();
  step(sim, actions());
  const { poisonSlot = 0, burnSlot = 0 } = feed.read(sim) ?? {};
  step(sim, actions({ commands: [{ type: 'swap_skill_slots', a: poisonSlot, b: burnSlot }] }));
  expect(feed.read(sim)).toEqual({ poisonSlot: burnSlot, burnSlot: poisonSlot });
});
