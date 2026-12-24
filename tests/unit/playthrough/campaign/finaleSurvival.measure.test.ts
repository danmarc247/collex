/** Reproduce the mortal finale comparison with FINALE_SURVIVAL=1. Never inject extra health or victory. */

import { expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../../src/sim/create';
import type { WeaponClass } from '../../../../src/sim/items/types';
import { enterFinale, finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import { FINALE } from '../../../../src/sim/systems/finaleTuning';
import { STIM } from '../../../../src/sim/tuning';
import { Health } from '../../../../src/sim/world/traits';
import { ROUTE } from '../../fixtures/campaignRoute';
import { equipFighter } from '../../fixtures/fighter';
import { FinaleClock, finaleTimes } from '../../sim/finaleFight';
import { actions, inv, must, player, runState } from '../../sim/helpers';
import { fightSeconds } from '../../sim/zoneBossFight';
import { Recorder } from './record';
import { ScriptedPlayer } from './scriptedPlayer';
import { MAX_TRIES } from './visit';

const weapons: WeaponClass[] = ['halberd', 'baton', 'shotgun', 'rifle'];
const seeds = [1, 2, 3, 4, 5];

function measure(seed: number, weapon: WeaponClass, retry?: { checkpoint: boolean }) {
  const sim = createSim({ scene: 'reference', seed }) as SimInternal;
  try {
    equipFighter(sim, { weapon, level: retry ? 1 : FINALE.gateLevel, tier: retry ? 1 : 3 });
    inv(sim).stims = 5;
    let risen = retry?.checkpoint ?? false;
    const limit = retry ? 2 : MAX_TRIES;
    const attempts = [];
    for (let i = 0; i < limit; i++) {
      enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: risen });
      const bot = new ScriptedPlayer(sim, weapon);
      const rt = must(finaleRuntime(sim));
      const recorder = new Recorder(sim);
      const clock = new FinaleClock();
      const startStims = inv(sim).stims;
      const { hp: startHp, max } = must(player(sim).get(Health));
      let minHealth = startHp / max;
      let result = 'timeout';
      for (let tick = 0; tick < 60 * 900; tick++) {
        clock.count(rt);
        bot.play();
        risen ||= rt.boss !== null;
        recorder.afterStep();
        const health = must(player(sim).get(Health));
        minHealth = Math.min(minHealth, health.hp / health.max);
        if (runState(sim).flow === 'dead') {
          result = 'died';
          break;
        }
        if (rt.finale.core !== null) {
          result = 'core';
          break;
        }
      }
      const endStims = inv(sim).stims;
      const { stims, killedBy, biggest } = recorder.record;
      attempts.push({
        result,
        startHp,
        max,
        minHealth,
        biggest: biggest.share,
        startStims,
        endStims,
        stims,
        killedBy,
        ticks: clock.ticks,
      });
      if (result !== 'died') break;
      if (i + 1 < limit) {
        bot.run(actions({ commands: [{ type: 'respawn' }] }));
        expect(runState(sim).flow).toBe('playing');
      }
    }
    return { seed, weapon, attempts };
  } finally {
    destroySim(sim);
  }
}

if (process.env.FINALE_SURVIVAL === '1') {
  test.each(weapons)(
    'mortal finale with %s',
    (weapon) => {
      for (const seed of seeds) {
        const row = measure(seed, weapon);
        console.log('FINALE_SURVIVAL', JSON.stringify(row));
        expect(row.attempts.at(-1)?.result).toBe('core');
      }
    },
    180000,
  );
}

test('the mortal fighter takes damage and reaches the exposed core', () => {
  const row = measure(1, 'halberd');
  expect(row.attempts).toHaveLength(1);
  const first = must(row.attempts[0]);
  expect(first.result).toBe('core');
  expect(first.minHealth).toBeLessThan(1);
  expect(first.biggest).toBeGreaterThan(0);
  expect(first.ticks.every((t) => t > 0)).toBe(true);
}, 30000);

if (process.env.FINALE_SURVIVAL === '1') {
  test.each(weapons)(
    'compare %s boss durations',
    (weapon) => {
      for (const seed of seeds) {
        const finale = finaleTimes(seed, { weapon, tier: 3, skills: true, level: 29 });
        const zones = ROUTE.flatMap((stop) =>
          stop.zones.map(({ id }) => [id, fightSeconds(id, weapon, seed, true)] as const),
        );
        console.log('BOSS_TIMES', JSON.stringify({ weapon, seed, finale, zones }));
        expect(zones.every(([, t]) => Number.isFinite(t))).toBe(true);
      }
    },
    240000,
  );
}

test.each([false, true])(
  'underlevelled retries preserve the Sovereign checkpoint %s',
  (checkpoint) => {
    const row = measure(1, 'halberd', { checkpoint });
    const first = must(row.attempts[0]);
    const second = must(row.attempts[1]);
    expect(first.result).toBe('died');
    expect(second.startHp).toBe(second.max);
    expect(second.startStims).toBe(Math.max(STIM.minAfterHub, first.endStims));
    expect(second.ticks[0] === 0).toBe(checkpoint);
  },
  30000,
);
