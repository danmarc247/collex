import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { getLiveBossState, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { must } from '../../../src/sim/systems/internal';
import { actions, invulnerable, refSim, spawn } from './helpers';

test('a boss attacks in the same order in every world with the same seed', () => {
  // both worlds are alive at once, so their entity numbers differ in the world part
  const play = () => {
    const sim = refSim(42);
    const boss = spawn(sim, 'understudy', 12, 8, { awake: true });
    registerLiveBoss(sim, boss, { zoneId: 'cyanotype_vault' });
    const seen: string[] = [];
    for (let i = 0; i < 1500; i++) {
      invulnerable(sim, 10);
      step(sim, actions());
      const a = must(getLiveBossState(sim.world, boss)).sequencer.currentAttack;
      if (a && seen.at(-1) !== `${a.attackIndex} ${a.pattern}`) seen.push(`${a.attackIndex} ${a.pattern}`);
    }
    return seen;
  };
  const first = play();
  expect(first.length).toBeGreaterThan(3);
  expect(play()).toEqual(first);
  expect(play()).toEqual(first);
});
