/** Spec death-recap: damage history and killing blow. */
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import {
  type EnemyLiveState,
  getEnemyLiveState,
  hurtPlayer,
  killEnemy,
  setEnemyLiveState,
} from '../../../src/sim/systems/combat';
import { hazardCause } from '../../../src/sim/systems/damageCause';
import { DAMAGE_HISTORY, readDamageHistory, readKillingBlow } from '../../../src/sim/systems/damageHistory';
import { Enemy, Health, Projectile } from '../../../src/sim/world/traits';
import { actions, hpOf, invulnerable, must, placePlayer, player, refSim, run, spawn } from './helpers';

const heal = (sim: SimInternal, hp: number) => player(sim).set(Health, { hp, max: 1000 });
/** An empty floor: only the test hurts the player. */
function calm(seed = 7): SimInternal {
  const sim = refSim(seed);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  heal(sim, 1000);
  invulnerable(sim, 0);
  return sim;
}

describe('damage history', () => {
  test('Mixed damage: a melee hit, a hazard and burn give one entry of each kind', () => {
    const sim = calm();
    placePlayer(sim, 12, 12);
    const e = spawn(sim, 'enforcer', 30, 12, { awake: false });
    hurtPlayer(sim, 40, 13, 12, 0, e);
    e.destroy();
    for (let i = 0; i < 3; i++) {
      run(sim, actions(), 10);
      hurtPlayer(sim, 5, 12, 12, 0, null, { cause: hazardCause('slag') });
    }
    applyAilmentBuildup(sim, 'burn', 100, undefined, { id: 'slag' });
    run(sim, actions(), 100);
    const history = readDamageHistory(sim);
    expect(history.map((d) => [d.kind, d.source.id])).toEqual([
      ['melee', 'enforcer'],
      ['hazard', 'slag'],
      ['ailment', 'burn'],
    ]);
    const sum = history.reduce((n, d) => n + d.amount, 0);
    expect(sum).toBeCloseTo(1000 - hpOf(player(sim)), 3);
    expect(history[2]).toMatchObject({ by: { id: 'slag' } });
  });

  test('Old damage drops out after 601 steps', () => {
    const sim = calm();
    hurtPlayer(sim, 10, 0, 0, 0, null);
    run(sim, actions(), DAMAGE_HISTORY.steps);
    expect(readDamageHistory(sim)).toHaveLength(1);
    run(sim, actions(), 1);
    expect(readDamageHistory(sim)).toHaveLength(0);
  });

  test('a long fire counts only what it did in the last 600 steps', () => {
    const sim = calm();
    for (let i = 0; i < 100; i++) {
      hurtPlayer(sim, 5, 0, 0, 0, null, { cause: hazardCause('slag') });
      run(sim, actions(), 20);
    }
    const [only, ...rest] = readDamageHistory(sim);
    expect(rest).toHaveLength(0);
    expect(must(only).to - must(only).from).toBeLessThanOrEqual(DAMAGE_HISTORY.steps);
    expect(must(only).amount).toBeLessThanOrEqual((5 * DAMAGE_HISTORY.steps) / 20 + 5);
  });

  test('losses more than 30 steps apart stay apart, and at most 32 entries are kept', () => {
    const sim = calm();
    hurtPlayer(sim, 5, 0, 0, 0, null, { cause: hazardCause('slag') });
    run(sim, actions(), 31);
    hurtPlayer(sim, 5, 0, 0, 0, null, { cause: hazardCause('slag') });
    expect(readDamageHistory(sim)).toHaveLength(2);
    for (let i = 0; i < 40; i++) hurtPlayer(sim, 1, 0, 0, 0, null, { cause: hazardCause(`h${i}`) });
    const history = readDamageHistory(sim);
    expect(history).toHaveLength(DAMAGE_HISTORY.maxEntries);
    expect(history.at(-1)?.source.id).toBe('h39');
  });

  test('a bolt names its shooter, also when the shooter is gone', () => {
    const sim = calm();
    placePlayer(sim, 12, 12);
    const e = spawn(sim, 'drone', 17, 12, { awake: true });
    for (let i = 0; i < 300 && [...sim.world.query(Projectile)].length === 0; i++) run(sim, actions(), 1);
    run(sim, actions(), 1);
    e.destroy();
    run(sim, actions(), 60);
    expect(readDamageHistory(sim)).toMatchObject([
      { kind: 'projectile', source: { id: 'drone', rank: 'normal' } },
    ]);
  });

  test('Same result: reading the history in every step changes nothing', () => {
    const play = (read: boolean) => {
      const sim = refSim(11);
      for (let i = 0; i < 6; i++) spawn(sim, i % 2 ? 'runner' : 'drone', 10 + i, 12, { awake: true });
      run(sim, actions({ moveX: 0.3, attack: true }), 600, () => {
        if (!read) return;
        readDamageHistory(sim);
        readKillingBlow(sim);
      });
      return summarize(sim);
    };
    expect(play(true)).toEqual(play(false));
  });
});

describe('killing blow', () => {
  test('Killed by an elite: the explosion of a volatile brute', () => {
    const sim = calm();
    placePlayer(sim, 12, 12);
    const e = spawn(sim, 'enforcer', 13, 12, { elite: true, awake: true });
    setEnemyLiveState(sim.world, e, {
      spawnLevel: 10,
      frozenAtSpawn: true,
      role: 'elite',
      category: 'rare',
      affixes: [],
      strippedByAntiClump: false,
      affixHpMult: 1,
      affixDamageMult: 1,
      affixSpeedMult: 1,
      affixArmorBonus: 0,
      baseHpMult: 1,
      ...getEnemyLiveState(sim.world, e),
      archetypeId: 'slag_brute',
      act2Affixes: ['volatile'],
    } as EnemyLiveState);
    heal(sim, 1);
    killEnemy(sim, e, false);
    // where the blast warns first, a level-up by this kill must not heal the player
    for (let i = 0; i < 60 && !readKillingBlow(sim); i++) {
      heal(sim, 1);
      run(sim, actions(), 1);
    }
    const blow = must(readKillingBlow(sim));
    expect(blow).toMatchObject({ kind: 'explosion', source: { id: 'slag_brute', rank: 'elite' } });
    expect(blow.source.affixes).toContain('volatile');
    // the full blast, not the one point of health that was left
    expect(blow.amount).toBeGreaterThan(1);
  });

  test('Killed by an ailment: names burn and who caused it', () => {
    const sim = calm();
    const e = spawn(sim, 'heretic', 30, 12, { awake: false });
    applyAilmentBuildup(sim, 'burn', 100, 'volatile', e);
    expect(getAilmentState(sim).burn.active).toBe(true);
    e.destroy();
    heal(sim, 1);
    run(sim, actions(), 60);
    expect(readKillingBlow(sim)).toMatchObject({
      kind: 'ailment',
      source: { id: 'burn' },
      by: { id: 'heretic', rank: 'normal' },
    });
  });

  test('Cleared on respawn', () => {
    const sim = calm();
    hurtPlayer(sim, 1e6, 0, 0, 0, null, { cause: hazardCause('vent') });
    run(sim, actions(), 120);
    expect(readKillingBlow(sim)).toMatchObject({ kind: 'hazard', source: { id: 'vent' } });
    step(sim, actions({ commands: [{ type: 'respawn' }] }));
    expect(readKillingBlow(sim)).toBeNull();
    expect(readDamageHistory(sim)).toHaveLength(0);
  });
});
