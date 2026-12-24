/** A boss phase depends on health, whatever dealt the damage (Collex-v8mx). */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { applyEnemyAilmentBuildup } from '../../../src/sim/systems/ailmentCombos';
import { isBossInvulnerable } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { Health } from '../../../src/sim/world/traits';
import { actions, invulnerable, refSim, run, spawn } from './helpers';

const HP = 10_000;

function bossAt(share: number): { sim: SimInternal; boss: Entity } {
  const sim = refSim();
  invulnerable(sim);
  const boss = spawn(sim, 'understudy', 5, 5, { awake: true });
  boss.set(Health, { hp: HP * share, max: HP });
  return { sim, boss };
}

/** Phase changes in a log: the boss's ring marker, and the cue for the sound. */
const phases = (log: ReturnType<typeof run>) =>
  log.flatMap(({ ev }) => {
    const e = ev as { type: string; phase?: number; invulnTicks?: number };
    return e.type === 'phase' ? [[e.phase, e.invulnTicks]] : [];
  });

test.each([
  [0.6605, 2],
  [0.3305, 3],
])('burn alone takes a boss from %f of its health into phase %i, with the protection', (share, phase) => {
  const { sim, boss } = bossAt(share);
  applyEnemyAilmentBuildup(sim, boss, 'burn', 100);
  let guarded = false;
  const log = run(sim, actions(), 240, () => {
    guarded ||= isBossInvulnerable(sim.world, boss);
  });
  expect(phases(log)).toEqual([[phase, 48]]);
  expect(guarded).toBe(true);
});

test('burn above a threshold changes nothing, and a direct hit afterwards does not repeat a phase', () => {
  const high = bossAt(0.9);
  applyEnemyAilmentBuildup(high.sim, high.boss, 'burn', 100);
  expect(phases(run(high.sim, actions(), 240))).toEqual([]);

  const { sim, boss } = bossAt(0.6605);
  applyEnemyAilmentBuildup(sim, boss, 'burn', 100);
  expect(phases(run(sim, actions(), 240))).toHaveLength(1);
  damageEnemy(sim, boss, 5, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  expect(sim.events.some((ev) => (ev as { type: string }).type === 'phase')).toBe(false);
});
