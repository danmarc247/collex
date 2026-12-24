/** Spec combat-fairness, requirement "Volatile trait by sector". */
import { expect, test } from 'vitest';
import {
  ENEMY_AFFIX_IDS,
  rollEnemyAffixes,
  SECTOR1_BARRED_AFFIXES,
} from '../../../src/sim/enemies/enemyAffixes';
import { getEnemyLiveState, killEnemy, setEnemyLiveState } from '../../../src/sim/systems/combat';
import { deploySector1Zone, deploySector3Zone } from '../../../src/sim/systems/flow';
import { Enemy, Run } from '../../../src/sim/world/traits';
import { actions, invulnerable, must, refSim, run, runState } from './helpers';

test('Sector III: a volatile enemy leaves a marked explosion', () => {
  const sim = refSim();
  sim.world.set(Run, { ...runState(sim), level: 13 });
  expect(deploySector3Zone(sim, 'bloom_gallery', { ignoreZoneLocks: true }).ok).toBe(true);
  invulnerable(sim, 600);
  run(sim, actions(), 1);
  const e = must(sim.world.queryFirst(Enemy));
  const live = must(getEnemyLiveState(sim.world, e));
  expect(live.act2Affixes).toBeUndefined();
  setEnemyLiveState(sim.world, e, { ...live, affixes: ['volatile_core'] });
  killEnemy(sim, e, false);
  const mark = sim.events.find((ev) => ev.type === 'telegraph');
  expect(mark).toMatchObject({ steps: 48 });
  const log = run(sim, actions(), 60);
  expect(log.filter(({ ev }) => ev.type === 'explosion')).toHaveLength(1);
});

test('Sector I: no enemy of a floor has the trait', () => {
  let traits = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = refSim(seed);
    sim.world.set(Run, { ...runState(sim), level: 5 });
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    run(sim, actions(), 1);
    for (const e of sim.world.query(Enemy)) {
      const { affixes } = must(getEnemyLiveState(sim.world, e));
      traits += affixes.length;
      expect(affixes).not.toContain('volatile_core');
    }
  }
  expect(traits).toBeGreaterThan(0);
});

test('a barred trait is replaced, and all other draws stay as they were', () => {
  let replaced = 0;
  for (let enemyId = 0; enemyId < 400; enemyId++) {
    const input = { seed: 5, enemyId, unitLevel: 15, category: 'rare' } as const;
    const free = rollEnemyAffixes(input);
    const barred = rollEnemyAffixes({ ...input, barred: SECTOR1_BARRED_AFFIXES });
    expect(barred).toHaveLength(1);
    if (free[0] === 'volatile_core') {
      replaced++;
      expect(ENEMY_AFFIX_IDS).toContain(barred[0]);
      expect(barred[0]).not.toBe('volatile_core');
    } else expect(barred).toEqual(free);
  }
  expect(replaced).toBeGreaterThan(0);
});
