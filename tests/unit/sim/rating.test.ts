import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { rollDrops } from '../../../src/sim/items';
import { damageEnemy, wakePack } from '../../../src/sim/systems/combat';
import { RATING } from '../../../src/sim/tuning';
import { Drop, Enemy, Position, PropEntity, Run } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  inv,
  invulnerable,
  must,
  ofType,
  placePlayer,
  refSim,
  run,
  runState,
  spawn,
} from './helpers';

describe('Compliance', () => {
  test('Streak raises Compliance', () => {
    const sim = refSim();
    const enemies = [0, 1, 2, 3, 4].map((i) => spawn(sim, 'standin', 4 + i * 3, 20));
    const before = runState(sim).compliance;
    const events: string[] = [];
    for (const e of enemies) {
      run(sim, actions(), 30);
      damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      for (const ev of sim.events) if (ev.type === 'compliance') events.push(ev.reason);
    }
    expect(runState(sim).kills).toBe(5);
    expect(runState(sim).streak).toBe(5);
    expect(runState(sim).compliance).toBeGreaterThan(before + 5);
    expect(events).toContain('streak');
  });

  test('Compliance decays without kills', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 20);
    damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    const c = runState(sim).compliance;
    run(sim, actions(), RATING.decaySteps * 2 + 1);
    expect(runState(sim).compliance).toBeLessThan(c);
  });
});

describe('Friction', () => {
  test('Shooting a camera', () => {
    const sim = refSim();
    equipWeapon(sim, 'rifle');
    const cam = sim.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'camera_post');
    const cp = must(must(cam).get(Position));
    placePlayer(sim, cp.x - 7, cp.z);
    const log = run(sim, actions({ attack: true, aimX: cp.x, aimZ: cp.z }), 60);
    assert(!sim.world.has(must(cam)), 'should not hold: sim.world.has(must(cam))');
    expect(runState(sim).friction).toBe(8);
    expect(ofType(log, 'friction')[0]?.ev.reason).toBe('camera');
    expect(ofType(log, 'propBreak')[0]?.ev.kind).toMatch(/^camera_post#\d+$/);
    expect(
      sim.world.query(Drop).some((d) => must(d.get(Drop)).what === 'redaction') ||
        inv(sim).currencies.redactions > 0,
    ).toBe(true);
  });

  test('Stillness under attack', () => {
    const sim = refSim();
    invulnerable(sim);
    spawn(sim, 'enforcer', 18, 12, { awake: true });
    const log = run(sim, actions(), RATING.stillSteps + 5);
    expect(runState(sim).friction).toBe(RATING.stillFriction);
    expect(ofType(log, 'friction')[0]?.ev.reason).toBe('stillness');
  });

  test('standing still with nobody around is not Friction', () => {
    const sim = refSim();
    run(sim, actions(), RATING.stillSteps + 5);
    expect(runState(sim).friction).toBe(0);
  });

  test('red barrels explode and chain', () => {
    const sim = refSim();
    equipWeapon(sim, 'rifle');
    const barrel = sim.world.query(PropEntity).find((e) => must(e.get(PropEntity)).kind === 'barrel_red');
    const bp = must(must(barrel).get(Position));
    const victim = spawn(sim, 'standin', bp.x + 1, bp.z + 1.5);
    placePlayer(sim, bp.x, bp.z + 8);
    const log = run(sim, actions({ attack: true, aimX: bp.x, aimZ: bp.z }), 40);
    expect(ofType(log, 'explosion').length).toBeGreaterThan(0);
    assert(
      ofType(log, 'death').some((d) => d.ev.entity === (victim as number)),
      'a red barrel explosion must kill an enemy standing next to it',
    );
  });
});

describe('Consequences', () => {
  test('Friction boosts tier 6 at Lv 25+ while Lv 1 remains strictly Common-gated', () => {
    const sim = refSim();
    const rng = createRng(99);
    let sixAtLv1 = 0;
    for (let i = 0; i < 400; i++) {
      for (const d of rollDrops(rng, inv(sim), {
        enemyKind: 'enforcer',
        elite: true,
        level: 1,
        characterLevel: 1,
        friction: 100,
        compliance: 0,
        scripPct: 0,
      })) {
        if (d.tier === 6) sixAtLv1++;
      }
    }
    expect(sixAtLv1).toBe(0);

    let sixAtLv35 = 0;
    for (let i = 0; i < 400; i++) {
      for (const d of rollDrops(rng, inv(sim), {
        enemyKind: 'enforcer',
        elite: true,
        level: 35,
        characterLevel: 35,
        friction: 100,
        compliance: 0,
        scripPct: 0,
      })) {
        if (d.tier === 6) sixAtLv35++;
      }
    }
    expect(sixAtLv35).toBeGreaterThan(0);
  });

  test('Friction promotes pack members to elites on wake', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 100 });
    placePlayer(sim, 3, 3);
    const pack = Array.from({ length: 20 }, (_, i) =>
      spawn(sim, 'standin', 14 + (i % 5) * 1.5, 14 + Math.floor(i / 5) * 1.5, { pack: 3 }),
    );
    wakePack(sim, 3);
    const elites = pack.filter((e) => must(e.get(Enemy)).elite).length;
    expect(elites).toBeGreaterThan(0);
    expect(elites).toBeLessThan(20);
  });
});

test('stillness reads live enemy positions and includes exactly the range boundary', () => {
  const sim = refSim();
  placePlayer(sim, 12, 12);
  const far = spawn(sim, 'standin', 12 + RATING.stillRange + 0.1, 12, { awake: true });
  run(sim, actions(), 1);
  expect(sim.p.stillFriction).toBe(0);
  far.set(Position, { x: 12 + RATING.stillRange, z: 12 });
  run(sim, actions(), 1);
  expect(sim.p.stillFriction).toBe(1);
  far.destroy();
  run(sim, actions(), 1);
  expect(sim.p.stillFriction).toBe(0);
});
