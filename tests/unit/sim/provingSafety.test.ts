import { expect, test } from 'vitest';
import { AILMENT_DEFS, applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { Health, Position, PrevPosition, Run } from '../../../src/sim/world/traits';
import { actions, hpOf, inv, makeSim, must, placePlayer, player, run, runState } from './helpers';

function setup(inside = true) {
  const sim = makeSim({ scene: 'hub', seed: 7 });
  const bay = must(sim.provingBay);
  const at = inside ? bay.center : { x: bay.bounds.maxX + 1, z: bay.center.z };
  placePlayer(sim, at.x, at.z);
  inv(sim).stims = 2;
  player(sim).set(Health, { hp: 1, max: 100 });
  getPassiveSkillsState(sim).unlocked.auto_stim_injector = false;
  inv(sim).currencies.scrip = 900;
  return { sim, bay };
}
test.each([true, false])(
  'manual and automatic injections heal without a charge only inside the bay (inside %s)',
  (inside) => {
    for (const auto of [false, true]) {
      const { sim } = setup(inside);
      getPassiveSkillsState(sim).unlocked.auto_stim_injector = auto;
      run(sim, auto ? actions() : actions({ commands: [{ type: 'useStim' }] }), 1);
      expect(hpOf(player(sim))).toBeGreaterThan(1);
      expect(inv(sim).stims).toBe(inside ? 2 : 1);
    }
  },
);
test.each(['hit', 'burn'])(
  'a lethal %s resets the live player at the bay entrance without a death',
  (cause) => {
    const { sim, bay } = setup();
    inv(sim).stims = 0;
    const scrip = inv(sim).currencies.scrip;
    // Level 20 books a real Scrip penalty. Set it at impact, without granting a new cheat-death passive.
    if (cause === 'hit') sim.world.set(Run, { ...runState(sim), level: 20 });
    if (cause === 'hit') expect(hurtPlayer(sim, 50, 0, 0, 2, null)).toBe(true);
    else {
      applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold);
      getAilmentState(sim).burn.tickTimer = 1;
      run(sim, actions(), 1);
    }
    expect(runState(sim).flow).toBe('playing');
    expect(hpOf(player(sim))).toBe(100);
    expect(player(sim).get(Position)).toEqual(bay.entrance);
    expect(player(sim).get(PrevPosition)).toEqual(bay.entrance);
    expect(inv(sim).currencies.scrip).toBe(scrip);
    expect(sim.events.some((e) => e.type === 'playerDeath' || (e.type === 'hit' && e.killed))).toBe(false);
  },
);
test('a lethal hit beyond the bay bounds is still fatal', () => {
  const { sim } = setup(false);
  sim.world.set(Run, { ...runState(sim), level: 20 });
  hurtPlayer(sim, 50, 0, 0, 0, null);
  expect(runState(sim).flow).toBe('dead');
  expect(inv(sim).currencies.scrip).toBe(810);
});
