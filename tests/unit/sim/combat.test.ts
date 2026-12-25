import assert from 'node:assert/strict';
import { describe, expect, test } from 'vitest';
import { FEEDBACK, feedbackFor } from '../../../src/game/contracts/feedback';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { paintGrid } from '../../../src/sim/systems/paint';
import { DODGE, ENEMY_STATS, PLAYER, PROPS, RATING } from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { Corpse, Enemy, Player, Position } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  hpOf,
  invulnerable,
  must,
  ofType,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  run,
  spawn,
} from './helpers';

describe('Movement', () => {
  test('Walk east', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    const speed = PLAYER.speed * (1 + (sim.p.stats.moveSpeedPct ?? 0) / 100);
    run(sim, actions({ moveX: 1 }), 60);
    const gained = playerPos(sim).x - 4;
    // About one second of top speed, minus the few steps of acceleration.
    expect(gained).toBeGreaterThan(speed * 0.9);
    expect(gained).toBeLessThanOrEqual(speed + 1e-6);
    expect(playerRec(sim).state).toBe('move');
  });

  test('Walls stop the player', () => {
    const sim = refSim();
    const r = PLAYER.radius;
    const wallFree = () => {
      const p = playerPos(sim);
      for (let cz = Math.floor(p.z - r); cz <= Math.floor(p.z + r); cz++) {
        for (let cx = Math.floor(p.x - r); cx <= Math.floor(p.x + r); cx++) {
          if (sim.level.tiles[cz * sim.level.w + cx] !== Tile.WALL) continue;
          const qx = Math.min(Math.max(p.x, cx), cx + 1);
          const qz = Math.min(Math.max(p.z, cz), cz + 1);
          if ((p.x - qx) ** 2 + (p.z - qz) ** 2 < r * r - 1e-9) return false;
        }
      }
      return true;
    };
    for (const [mx, mz] of [
      [-1, 0],
      [0, 1],
      [1, 1],
      [-1, -1],
    ] as const) {
      placePlayer(sim, 12, 12);
      for (let i = 0; i < 120; i++) {
        step(sim, actions({ moveX: mx, moveZ: mz }));
        assert(wallFree(), 'the player must stay out of walls while walking into them');
        assert(
          circleFree(sim.nav, playerPos(sim).x, playerPos(sim).z, r),
          'the player circle must stay clear of walls while moving',
        );
      }
    }
    // Dodging into a wall does not tunnel either.
    placePlayer(sim, 3, 12);
    const a = actions({ moveX: -1 });
    for (let i = 0; i < 60; i++) {
      a.dodge = i % 20 === 0;
      step(sim, a);
      assert(wallFree(), 'the player must stay out of walls after pressing into them');
    }
  });

  test('Click to move', () => {
    const sim = refSim();
    placePlayer(sim, 6.5, 11);
    // Behind the two crates at (6, 7) and (7, 7): the path goes around them.
    const a = actions({ moveTo: { x: 6.6, z: 4.5 } });
    for (let i = 0; i < 400 && a.moveTo; i++) step(sim, a);
    expect(a.moveTo).toBeNull();
    const p = playerPos(sim);
    expect(Math.hypot(p.x - 6.6, p.z - 4.5)).toBeLessThan(0.5);
  });

  test('Click to move is cancelled by keys', () => {
    const sim = refSim();
    const a = actions({ moveTo: { x: 4, z: 4 }, moveX: 1 });
    step(sim, a);
    expect(a.moveTo).toBeNull();
  });

  test('footfalls emit step events while moving', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    const log = run(sim, actions({ moveX: 1 }), 60);
    const steps = ofType(log, 'step');
    expect(steps.length).toBeGreaterThanOrEqual(4);
    assert(steps[0]?.ev.wet, 'footsteps on asphalt must be flagged as wet'); // asphalt
  });
});

describe('Dodge roll', () => {
  test('Dodge grants invulnerability', () => {
    const sim = refSim();
    const before = playerRec(sim).energy;
    const log = run(sim, actions({ dodge: true, moveX: 1 }), 1);
    const P = playerRec(sim);
    expect(P.state).toBe('dodge');
    expect(P.iframes).toBeGreaterThan(0);
    expect(P.energy).toBeLessThan(before);
    expect(ofType(log, 'dodge')).toHaveLength(1);
    run(sim, actions(), DODGE.steps);
    expect(playerPos(sim).x - 12).toBeGreaterThan(DODGE.distance * 0.9);
  });

  test('No dodge without energy', () => {
    const sim = refSim();
    const pe = player(sim);
    pe.set(Player, { ...playerRec(sim), energy: DODGE.cost - 5 });
    run(sim, actions({ dodge: true }), 1);
    expect(playerRec(sim).state).not.toBe('dodge');
  });

  test('dodge cancels the wind-up at once, but not the active part', () => {
    const sim = refSim();
    equipWeapon(sim, 'halberd');
    step(sim, actions({ attack: true, aimX: 12, aimZ: 20 }));
    expect(playerRec(sim).state).toBe('attack');
    step(sim, actions({ dodge: true }));
    expect(playerRec(sim).state).toBe('dodge');

    const late = refSim();
    equipWeapon(late, 'halberd');
    step(late, actions({ attack: true, aimX: 12, aimZ: 20 }));
    run(late, actions(), late.p.windup);
    step(late, actions({ dodge: true }));
    expect(playerRec(late).state).toBe('attack');
    run(late, actions(), late.p.active);
    expect(playerRec(late).state).toBe('dodge');
  });
});

describe('Weapon attacks', () => {
  test('Halberd cleaves a group', () => {
    const sim = refSim();
    equipWeapon(sim, 'halberd');
    invulnerable(sim);
    const targets = [-0.5, 0, 0.5].map((a) =>
      spawn(sim, 'enforcer', 12 + Math.sin(a) * 2, 12 + Math.cos(a) * 2),
    );
    const a = actions({ attack: true, aimX: 12, aimZ: 20 });
    const log = run(sim, a, 1);
    log.push(...run(sim, a, sim.p.windup + 1));
    const hit = new Set(ofType(log, 'hit').map((h) => h.ev.target));
    for (const t of targets) assert(hit.has(t as number), 'every enemy in the halberd arc must be hit');
    expect(ofType(log, 'swing').length).toBeGreaterThan(0);
    expect(ofType(log, 'splat').length).toBeGreaterThan(0);
  });

  function rifleShot(still: boolean): number {
    const sim = refSim();
    equipWeapon(sim, 'rifle');
    placePlayer(sim, 3, 12);
    const target = spawn(sim, 'enforcer', 21, 12);
    const a = actions({ aimX: 21, aimZ: 12 });
    if (still) run(sim, a, 260);
    sim.p.stats.critPct = -1000; // no crits: compare plain damage
    a.attack = true;
    if (!still) a.moveZ = 1;
    const log = run(sim, a, 30);
    const hits = ofType(log, 'hit').filter((h) => h.ev.target === (target as number));
    expect(hits.length).toBeGreaterThan(0);
    return must(hits[0]).ev.amount;
  }

  test('Rifle rewards stillness', () => {
    const still = rifleShot(true);
    const moving = rifleShot(false);
    expect(still).toBeGreaterThan(moving * 1.5);
  });

  test('Shotgun knocks back', () => {
    const sim = refSim();
    equipWeapon(sim, 'shotgun');
    invulnerable(sim);
    const target = spawn(sim, 'enforcer', 12, 14.5);
    const before = must(target.get(Position)).z - playerPos(sim).z;
    const a = actions({ attack: true, aimX: 12, aimZ: 20 });
    const log = run(sim, a, 1);
    log.push(...run(sim, a, sim.p.windup + 5));
    expect(ofType(log, 'shot')).toHaveLength(1);
    assert(
      ofType(log, 'hit').some((h) => h.ev.target === (target as number)),
      'the shotgun blast must hit the target enemy',
    );
    const after = must(target.get(Position)).z - playerPos(sim).z;
    expect(after).toBeGreaterThan(before + 0.5);
  });

  test('baton hits build Static Debt that detonates', () => {
    const sim = refSim();
    equipWeapon(sim, 'baton');
    invulnerable(sim);
    const p = playerPos(sim);
    spawn(sim, 'understudy', p.x, p.z + 1.5);
    const log = run(sim, actions({ attack: true, aimX: p.x, aimZ: p.z + 8 }), 300);
    expect(ofType(log, 'static').length).toBeGreaterThan(0);
  });
});

describe('Enemy behaviour', () => {
  test('Pack wakes together', () => {
    const sim = refSim();
    placePlayer(sim, 3, 3);
    const pack = [spawn(sim, 'standin', 20, 20, { pack: 1 }), spawn(sim, 'standin', 21, 3, { pack: 1 })];
    const other = spawn(sim, 'standin', 3, 21, { pack: 2 });
    run(sim, actions(), 5);
    for (const e of [...pack, other])
      assert(!must(e.get(Enemy)).awake, 'should not hold: must(e.get(Enemy)).awake');
    placePlayer(sim, 15, 17);
    const log = run(sim, actions(), 1);
    for (const e of pack)
      assert(must(e.get(Enemy)).awake, 'every enemy in the pack must be awake once the pack wakes');
    assert(!must(other.get(Enemy)).awake, 'should not hold: must(other.get(Enemy)).awake');
    const wake = ofType(log, 'wake');
    expect(wake).toHaveLength(1);
    expect(wake[0]?.ev.count).toBe(2);
  });

  test.each(['standin', 'runner', 'enforcer', 'drone', 'heretic'] as const)(
    'Telegraph before strike (%s)',
    (kind) => {
      const sim = refSim();
      const far = kind === 'drone' ? 6 : kind === 'heretic' ? 8 : kind === 'runner' ? 3 : 2;
      const e = spawn(sim, kind, 12 + far, 12, { awake: true });
      const log = run(sim, actions(), 240);
      const tele = ofType(log, 'telegraph').filter((t) => t.ev.entity === (e as number));
      const hits = ofType(log, 'hit').filter((h) => h.ev.player);
      expect(tele.length).toBeGreaterThan(0);
      expect(hits.length).toBeGreaterThan(0);
      const first = must(tele[0]);
      const firstHit = must(hits[0]);
      expect(firstHit.tick - first.tick).toBeGreaterThanOrEqual(18);
      expect(first.ev.steps).toBeGreaterThanOrEqual(18);
    },
  );

  test('Dodging through a strike', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 13.5, 12, { awake: true });
    const hp0 = hpOf(player(sim));
    let struck = false;
    for (let i = 0; i < 200; i++) {
      step(sim, actions());
      if (sim.events.some((ev) => ev.type === 'telegraph')) invulnerable(sim, 40);
      if (must(e.get(Enemy)).state === 'strike') struck = true;
    }
    assert(struck, 'the enemy must reach its strike state so the dodge is tested');
    expect(hpOf(player(sim))).toBe(hp0);
  });

  test('Death leaves a corpse that turns to foam', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 16);
    step(sim, actions());
    damageEnemy(sim, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    assert(
      sim.events.some((ev) => ev.type === 'death' && ev.entity === (e as number)),
      'a killed enemy must emit a death event',
    );
    assert(e.has(Corpse), 'a dead enemy must leave a corpse');
    assert(!e.has(Enemy), 'should not hold: e.has(Enemy)');
    const log = run(sim, actions(), 300);
    expect(ofType(log, 'foam')).toHaveLength(1);
    assert(!sim.world.has(e), 'should not hold: sim.world.has(e)');
  });

  test('understudy pauses when the player leaves its leash', () => {
    const sim = refSim();
    placePlayer(sim, 2, 2);
    const boss = spawn(sim, 'understudy', 20, 20, { awake: true });
    const log = run(sim, actions(), 3);
    expect(ofType(log, 'bark').map((b) => b.ev.line)).toContain('Lost him. Going back to my spot.');
    expect(must(boss.get(Enemy)).state).toBe('idle');
  });

  test('a big awake crowd stays stable (300 steps, 120 enemies)', () => {
    const sim = refSim();
    invulnerable(sim);
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const d = 4 + (i % 7);
      spawn(
        sim,
        i % 5 === 0 ? 'drone' : 'standin',
        12 + Math.sin(a) * d * 0.95,
        12 + Math.cos(a) * d * 0.95,
        {
          awake: true,
          level: 50,
        },
      );
    }
    run(sim, actions({ moveX: 0.3 }), 300);
    expect(must(sim.world.query(Enemy).length)).toBeGreaterThan(100);
  });
});

describe('Persistent paint', () => {
  test('Paint stays', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 16);
    step(sim, actions());
    damageEnemy(sim, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    const cells = paintGrid(sim).cells;
    const written = [...cells.keys()].filter((i) => cells[i] !== Paint.NONE);
    expect(written.length).toBeGreaterThan(3);
    run(sim, actions(), 600);
    for (const i of written) expect(paintGrid(sim).cells[i]).not.toBe(Paint.NONE);
  });

  test('Ochre slows', () => {
    const measure = (ochre: boolean) => {
      const sim = refSim();
      placePlayer(sim, 21, 12);
      invulnerable(sim);
      const e = spawn(sim, 'standin', 3, 12, { awake: true });
      if (ochre) {
        const g = paintGrid(sim);
        for (let z = 8; z < 17; z++) for (let x = 6; x < 14; x++) g.cells[z * g.w + x] = Paint.OCHRE;
      }
      let speed = 0;
      for (let i = 0; i < 200; i++) {
        step(sim, actions());
        const x = must(e.get(Position)).x;
        if (x > 10 && x < 12) speed = must(e.get(Enemy)).speed;
      }
      return speed;
    };
    const clean = measure(false);
    const slowed = measure(true);
    expect(clean).toBeGreaterThan(1);
    expect(slowed).toBeLessThan(clean * 0.8);
  });

  // Scenario: Void is permanent
  test('VOID paint is never overwritten', () => {
    const sim = refSim();
    const g = paintGrid(sim);
    const i = 16 * g.w + 12;
    g.cells[i] = Paint.VOID;
    const e = spawn(sim, 'standin', 12.5, 16.5);
    damageEnemy(sim, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(g.cells[i]).toBe(Paint.VOID);
  });
});

describe('Enemy armour and feedback table parity', () => {
  test('enemy armour subtracts flat from explosion-sized hits; fragile bypasses armour', () => {
    const sim = refSim();
    const standin = spawn(sim, 'standin', 12, 16, { level: 5 });
    const enforcer = spawn(sim, 'enforcer', 14, 16, { level: 5 });
    const fragile = spawn(sim, 'enforcer', 16, 16, { level: 5 });
    fragile.set(Enemy, { ...must(fragile.get(Enemy)), fragile: true });

    const hitStandin = damageEnemy(sim, standin, PROPS.explosionDamage, {
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    const hitEnforcer = damageEnemy(sim, enforcer, PROPS.explosionDamage, {
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    const hitFragile = damageEnemy(sim, fragile, PROPS.explosionDamage, {
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });

    expect(hitStandin).toBe(PROPS.explosionDamage);
    expect(hitEnforcer).toBe(PROPS.explosionDamage - ENEMY_STATS.enforcer.armor);
    expect(hitFragile).toBe(Math.round(PROPS.explosionDamage * RATING.fragileMult * 10) / 10);
  });

  test('feedbackFor matches killTrash hit-stop 0 and key table rows', () => {
    expect(FEEDBACK.killTrash.hitStop).toBe(0);
    const kill = feedbackFor(
      [{ type: 'hit', target: 1, x: 0, z: 0, amount: 12, crit: false, player: false, killed: true }],
      false,
    );
    expect(kill.hitStop).toBe(0);
    expect(kill.shake).toBe(0.16);

    const boss = feedbackFor(
      [{ type: 'death', entity: 2, kind: 'understudy', x: 0, z: 0, elite: true }],
      false,
    );
    expect(boss).toEqual({ pulse: 0, hitStop: 4, shake: 0.85, flash: { amount: 0.3, color: 0xffffff } });

    const staticHit = feedbackFor([{ type: 'static', x: 0, z: 0, radius: 4 }], false);
    expect(staticHit).toEqual({ pulse: 0, hitStop: 2, shake: 0.4, flash: { amount: 0.18, color: 0x3d8bff } });

    const calm = feedbackFor([{ type: 'static', x: 0, z: 0, radius: 4 }], true);
    expect(calm).toEqual({ pulse: 0, hitStop: 0, shake: 0, flash: { amount: 0.15, color: 0x3d8bff } });
  });
});

test('active dodge preserves a real hit and uses the movement direction on recovery', () => {
  const sim = refSim();
  equipWeapon(sim, 'halberd');
  invulnerable(sim);
  const target = spawn(sim, 'enforcer', 12, 14);
  const aim = { aimX: 12, aimZ: 20 };
  step(sim, actions({ ...aim, attack: true }));
  run(sim, actions(aim), sim.p.windup - 1);
  const active = run(sim, actions({ ...aim, dodge: true, moveX: -1 }), 1);
  active.push(...run(sim, actions(aim), sim.p.active - 1));
  expect(ofType(active, 'hit').some((h) => h.ev.target === (target as number))).toBe(true);
  expect(playerRec(sim).state).toBe('attack');
  step(sim, actions({ ...aim, moveX: 1 }));
  expect(playerRec(sim).state).toBe('dodge');
  expect(sim.p.dodgeX).toBeCloseTo(1);
});
