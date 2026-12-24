/** Spec sector1-sim-contracts, "Reset on return and respawn". */
import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { AILMENT_DEFS, applyAilmentBuildup, summarizeAilments } from '../../../src/sim/systems/ailments';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { assignSkill } from '../../../src/sim/systems/skills/loadout';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { Run } from '../../../src/sim/world/traits';
import { clearZone, deployZone } from '../fixtures/campaignRun';
import { actions, makeSim, placePlayer, runState } from './helpers';

test.each(['the way out', 'respawn'])('%s clears passing effects and keeps the skill slots', (way) => {
  const sim = makeSim({ scene: 'hub', skipPrologue: true });
  if (way === 'respawn') deployZone(sim, 'corroded_noir');
  else clearZone(sim, 'corroded_noir');
  const loadout = getSkillLoadout(sim);
  assignSkill(loadout, 2, 'telemetry_ping');
  const slots = structuredClone(loadout.slots);
  const passives = getPassiveSkillsState(sim);
  Object.assign(passives, {
    carapaceStacks: 3,
    carapaceSteps: 500,
    overShield: 20,
    overShieldGraceSteps: 500,
  });
  applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
  applyAilmentBuildup(sim, 'shock', 40);
  expect(summarizeAilments(sim).burn.active).toBe(true);

  if (way === 'respawn') {
    sim.world.set(Run, { ...runState(sim), flow: 'dead' });
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
  } else {
    placePlayer(sim, sim.level.exit.x, sim.level.exit.z);
    step(sim, actions());
    step(sim, actions({ interact: true }));
  }

  expect(runState(sim)).toMatchObject({ scene: 'hub', flow: 'playing' });
  for (const ailment of Object.values(summarizeAilments(sim)))
    expect(ailment).toMatchObject({ active: false, buildup: 0, stacks: 0, immunitySteps: 0 });
  expect(getPassiveSkillsState(sim)).toMatchObject({ carapaceStacks: 0, carapaceSteps: 0, overShield: 0 });
  expect(getSkillLoadout(sim).slots).toEqual(slots);
});
