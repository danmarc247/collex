import { describe, expect, test } from 'vitest';
import { AILMENT_DEFS, applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { travel } from '../../../src/sim/systems/flow';
import { stimStep } from '../../../src/sim/systems/player';
import { leechLife, siphonLife } from '../../../src/sim/systems/playerRecovery';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { STIM } from '../../../src/sim/tuning';
import { Health } from '../../../src/sim/world/traits';
import { actions, hpOf, inv, makeSim, player, refSim, run, runState } from './helpers';

type TestSim = ReturnType<typeof refSim>;

function ail(sim: TestSim, id: 'burn' | 'poison' | 'shock'): void {
  applyAilmentBuildup(sim, id, AILMENT_DEFS[id].threshold);
  expect(getAilmentState(sim)[id].active).toBe(true);
}

function setHp(sim: TestSim, hp: number, max = 100): void {
  player(sim).set(Health, { hp, max });
}

const stim = () => actions({ commands: [{ type: 'useStim' }] });

describe('ailments change the fight, not only the character sheet', () => {
  test('Active Shock amplifies incoming hit damage', () => {
    const loss = (shocked: boolean) => {
      const sim = refSim();
      setHp(sim, 1000, 1000);
      if (shocked) ail(sim, 'shock');
      hurtPlayer(sim, 100, 0, 0, 0, null);
      return 1000 - hpOf(player(sim));
    };
    expect(loss(true) / loss(false)).toBeCloseTo(1.2, 1);
  });

  test('Active Poison cuts leech, siphon and stim healing by 40 percent', () => {
    const gains = (poisoned: boolean) => {
      const sim = refSim();
      sim.p.stats.leechPct = 10;
      getPassiveSkillsState(sim).unlocked.kinetic_siphon = true;
      if (poisoned) ail(sim, 'poison');
      const gain = (heal: () => void) => {
        setHp(sim, 100, 1000);
        heal();
        return hpOf(player(sim)) - 100;
      };
      sim.p.stimSteps = 1;
      sim.p.stimPerStep = 10;
      return [
        gain(() => leechLife(sim, 100)),
        gain(() => siphonLife(sim, 'kill')),
        gain(() => stimStep(sim)),
      ];
    };
    const healthy = gains(false);
    const poisoned = gains(true);
    expect(Math.min(...healthy)).toBeGreaterThan(0);
    for (const [i, gain] of healthy.entries()) expect(poisoned[i]).toBeCloseTo(gain * 0.6, 6);
  });

  test('Stim cleanses active Poison and grants immunity, and then heals in full', () => {
    const sim = refSim();
    inv(sim).stims = 1;
    setHp(sim, 40);
    ail(sim, 'poison');
    run(sim, stim(), 1);
    const poison = getAilmentState(sim).poison;
    expect(poison.active).toBe(false);
    expect(poison.remainingSteps).toBe(0);
    expect(poison.immunitySteps).toBeGreaterThanOrEqual(AILMENT_DEFS.poison.immunitySteps - 1);
    expect(sim.events).toContainEqual(
      expect.objectContaining({ type: 'ailmentCleanse', ailment: 'poison', reason: 'stim' }),
    );
    expect(hpOf(player(sim))).toBeGreaterThanOrEqual(40 + 100 * STIM.healShare * 0.35);
  });

  test('At full health a stim still cures Poison, but is not wasted without it', () => {
    const sim = refSim();
    inv(sim).stims = 2;
    run(sim, stim(), 1);
    expect(inv(sim).stims).toBe(2);
    ail(sim, 'poison');
    run(sim, stim(), 1);
    expect(inv(sim).stims).toBe(1);
    expect(getAilmentState(sim).poison.active).toBe(false);
  });

  test('The automatic stim cleanses Poison too', () => {
    const sim = refSim();
    inv(sim).stims = 1;
    getPassiveSkillsState(sim).unlocked.auto_stim_injector = true;
    ail(sim, 'poison');
    setHp(sim, 10);
    run(sim, actions(), 1);
    expect(inv(sim).stims).toBe(0);
    expect(getAilmentState(sim).poison.active).toBe(false);
  });

  test('Hub return clears all ailments and timers', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement' });
    ail(sim, 'burn');
    ail(sim, 'shock');
    applyAilmentBuildup(sim, 'poison', 20);
    travel(sim, 'hub');
    expect(runState(sim).scene).toBe('hub');
    const state = getAilmentState(sim);
    for (const id of ['burn', 'poison', 'shock'] as const) {
      expect(state[id]).toMatchObject({ active: false, stacks: 0, buildup: 0, immunitySteps: 0 });
    }
  });
});
