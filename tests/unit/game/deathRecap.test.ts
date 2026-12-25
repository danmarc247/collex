import { describe, expect, test } from 'vitest';
import { buildDeathRecap } from '../../../src/game/game/deathRecap';
import type { SimInternal } from '../../../src/sim/create';
import { applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { hazardCause } from '../../../src/sim/systems/damageCause';
import { Enemy, Health } from '../../../src/sim/world/traits';
import { actions, invulnerable, placePlayer, player, refSim, run, spawn } from '../sim/helpers';

/** An empty floor and a player with 210 maximum health. */
function calm(hp: number): SimInternal {
  const sim = refSim(7);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  player(sim).set(Health, { hp, max: 210 });
  invulnerable(sim, 0);
  placePlayer(sim, 12, 12);
  return sim;
}
const hazard = (sim: SimInternal, amount: number, id: string) =>
  hurtPlayer(sim, amount, 12, 12, 0, null, { cause: hazardCause(id), tick: true });

describe('death recap', () => {
  test('Recap visible: names the enemy, the amount, its share and how to avoid it', () => {
    const sim = calm(50);
    const e = spawn(sim, 'enforcer', 13, 12, { awake: false });
    hurtPlayer(sim, 84, 13, 12, 0, e);
    const recap = buildDeathRecap(sim);
    expect(recap?.sentence).toBe('Killed by ENFORCER: melee hit, 84 damage, 40 % of your health.');
    expect(recap?.hint).toContain('Dodge');
  });

  test.each([
    ['shockwave', 'expanding ring'],
    ['laser', 'sweeping beam'],
  ] as const)('a fatal %s gives the matching dodge hint', (sourceKind, warning) => {
    const sim = calm(1);
    const boss = spawn(sim, 'understudy', 13, 12, { awake: false });
    hurtPlayer(sim, 84, 13, 12, 0, boss, { sourceKind });
    const recap = buildDeathRecap(sim);
    expect(recap?.sentence).toContain(sourceKind);
    expect(recap?.rows[0]?.name).toContain(sourceKind);
    expect(recap?.hint).toContain(warning);
  });

  test('Single source: one row, however often it hit', () => {
    const sim = calm(60);
    hazard(sim, 30, 'slag');
    run(sim, actions(), 60);
    hazard(sim, 40, 'slag');
    expect(buildDeathRecap(sim)?.rows).toEqual([{ name: 'MOLTEN SLAG · hazard', amount: 70, share: 33 }]);
  });

  test('the three largest sources, largest first', () => {
    const sim = calm(100);
    hazard(sim, 10, 'vent');
    hazard(sim, 5, 'arc');
    hazard(sim, 40, 'slag');
    hazard(sim, 60, 'laser_prism');
    expect(buildDeathRecap(sim)?.rows.map((r) => r.amount)).toEqual([60, 40, 10]);
  });

  test('an ailment names what caused it', () => {
    const sim = calm(1);
    applyAilmentBuildup(sim, 'burn', 100, undefined, { id: 'slag' });
    run(sim, actions(), 120);
    expect(buildDeathRecap(sim)?.sentence).toMatch(/^Killed by BURN from MOLTEN SLAG: ailment, /);
  });

  test('nothing to say about the living', () => {
    const sim = calm(200);
    hazard(sim, 5, 'slag');
    expect(buildDeathRecap(sim)).toBeNull();
  });
});
