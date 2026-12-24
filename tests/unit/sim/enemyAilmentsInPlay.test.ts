/** Spec enemy-ailment-combos, played through step(): hits of the player reach real enemies (Collex-3ntw). */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import {
  applyEnemyAilmentBuildup,
  ENEMY_AILMENT_DEFS,
  enemyIncomingDamageMult,
  getEnemyAilmentState,
  getVolatileSlagClouds,
} from '../../../src/sim/systems/ailmentCombos';
import { provingAilments, skillAilments, weaponAilments } from '../../../src/sim/systems/playerAilments';
import { WEAPONS } from '../../../src/sim/tuning';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  invulnerable,
  must,
  placePlayer,
  playerPos,
  refSim,
  run,
  spawn,
} from './helpers';

/** An enemy that survives every test and stands still unless the test lets it act. */
function tough(sim: SimInternal, x: number, z: number, awake = false): Entity {
  const e = spawn(sim, 'standin', x, z, { awake });
  e.set(Health, { hp: 1e6, max: 1e6 });
  return e;
}

const slot = (sim: SimInternal, e: Entity, id: 'burn' | 'poison' | 'shock' | 'cryo') =>
  getEnemyAilmentState(sim, e).slots[id];

describe('build-up from play', () => {
  test('a baton hit builds up shock by the value of the weapon', () => {
    const sim = refSim();
    equipWeapon(sim, 'baton');
    placePlayer(sim, 12, 12);
    const e = tough(sim, 13, 12, true);
    let hits = 0;
    run(sim, actions({ attack: true, aimX: 13, aimZ: 12 }), 40, () => {
      if (hits === 0 && sim.events.some((ev) => ev.type === 'hit' && ev.target === (e as number))) {
        hits = 1;
        expect(slot(sim, e, 'shock').buildup).toBe(weaponAilments(WEAPONS.baton)?.shock);
      }
    });
    expect(hits).toBe(1);
  });

  test('build-up fades when no further hit comes', () => {
    const sim = refSim();
    const e = tough(sim, 4, 4);
    applyEnemyAilmentBuildup(sim, e, 'poison', 50);
    run(sim, actions(), ENEMY_AILMENT_DEFS.poison.decayDelaySteps + 10);
    expect(slot(sim, e, 'poison').buildup).toBeLessThan(50);
  });

  test('the training range uses the same table', () => {
    expect(provingAilments(skillAilments('rebar_sweep'))).toEqual({ corrosive: 30 });
    expect(provingAilments(skillAilments('sodium_flare'))).toEqual({ burn: 55 });
    expect(provingAilments(undefined)).toBeUndefined();
  });
});

describe('active ailments', () => {
  test('burn takes health at its fixed rhythm and ends', () => {
    const sim = refSim();
    const e = tough(sim, 4, 4);
    applyEnemyAilmentBuildup(sim, e, 'burn', 100);
    const { tickIntervalSteps, durationSteps, dotPerStack } = ENEMY_AILMENT_DEFS.burn;
    run(sim, actions(), tickIntervalSteps - 1);
    expect(hpOf(e)).toBe(1e6);
    run(sim, actions(), 1);
    expect(hpOf(e)).toBe(1e6 - dotPerStack);
    run(sim, actions(), durationSteps);
    expect(slot(sim, e, 'burn').active).toBe(false);
    expect(hpOf(e)).toBe(1e6 - dotPerStack * (durationSteps / tickIntervalSteps));
  });

  test('shock ends too, and with it the extra damage', () => {
    const sim = refSim();
    const e = tough(sim, 4, 4);
    applyEnemyAilmentBuildup(sim, e, 'shock', 100);
    expect(enemyIncomingDamageMult(sim, e)).toBeCloseTo(1.2);
    run(sim, actions(), ENEMY_AILMENT_DEFS.shock.durationSteps);
    expect(enemyIncomingDamageMult(sim, e)).toBe(1);
  });

  test('burn can kill, by the normal way of dying', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 4, 4);
    e.set(Health, { hp: 2, max: 22 });
    applyEnemyAilmentBuildup(sim, e, 'burn', 100);
    const log = run(sim, actions(), 40);
    expect(log.filter(({ ev }) => ev.type === 'death')).toHaveLength(1);
  });

  test('cold halves the walking speed', () => {
    const walked = (cold: boolean) => {
      const sim = refSim();
      placePlayer(sim, 20, 12);
      const e = tough(sim, 4, 12, true);
      if (cold) applyEnemyAilmentBuildup(sim, e, 'cryo', 100);
      run(sim, actions(), 90);
      return must(e.get(Position)).x - 4;
    };
    expect(walked(true) / walked(false)).toBeCloseTo(0.5, 1);
  });

  test('cold doubles the time between attacks, and the marker still ends with the strike', () => {
    const attack = (cold: boolean) => {
      const sim = refSim();
      placePlayer(sim, 12, 12);
      const e = tough(sim, 13, 12, true);
      const marks: { at: number; steps: number }[] = [];
      const strikes: number[] = [];
      run(sim, actions(), 400, (i) => {
        invulnerable(sim, 10);
        if (cold) Object.assign(slot(sim, e, 'cryo'), { active: true, stacks: 1, remainingSteps: 240 });
        for (const ev of sim.events) if (ev.type === 'telegraph') marks.push({ at: i, steps: ev.steps });
        const E = must(e.get(Enemy));
        if (E.state === 'strike' && E.stateSteps === 0) strikes.push(i);
      });
      const [first, second] = marks as [{ at: number; steps: number }, { at: number }];
      expect(must(strikes[0]) - first.at).toBe(first.steps);
      return { gap: second.at - first.at, steps: first.steps };
    };
    const warm = attack(false);
    const cold = attack(true);
    expect(cold.steps).toBe(warm.steps * 2);
    expect(cold.gap / warm.gap).toBeGreaterThan(1.85);
    expect(cold.gap / warm.gap).toBeLessThan(2.1);
  });
});

describe('combinations', () => {
  test('burn on a poisoned enemy leaves a cloud that hurts and then goes away', () => {
    const sim = refSim();
    const e = tough(sim, 4, 4);
    const near = tough(sim, 6, 4);
    applyEnemyAilmentBuildup(sim, e, 'poison', 100);
    applyEnemyAilmentBuildup(sim, e, 'burn', 100);
    expect(getVolatileSlagClouds(sim)).toHaveLength(1);
    run(sim, actions(), 60);
    expect(hpOf(near)).toBeLessThan(1e6);
    run(sim, actions(), 180);
    expect(getVolatileSlagClouds(sim)).toHaveLength(0);
  });

  test('a fight with ailments is the same for the same seed', () => {
    const play = () => {
      const sim = refSim(11);
      equipWeapon(sim, 'baton');
      placePlayer(sim, 12, 12);
      const foes = [tough(sim, 13, 12, true), tough(sim, 13, 13, true)];
      run(sim, actions({ attack: true, aimX: 13, aimZ: 12.4 }), 600, () => invulnerable(sim, 10));
      return [foes.map(hpOf), playerPos(sim), foes.map((e) => ({ ...slot(sim, e, 'shock') }))];
    };
    expect(play()).toEqual(play());
  });
});
