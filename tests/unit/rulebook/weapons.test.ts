import { describe, expect, test } from 'vitest';
import { createRng } from '../../../src/sim/core';
import { generateItem, makeGem } from '../../../src/sim/items';
import { BASE_BY_ID, GEM_BY_ID } from '../../../src/sim/items/bases';
import type { Item, WeaponClass } from '../../../src/sim/items/types';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import { damageEnemy, hurtPlayer, wakePack } from '../../../src/sim/systems/combat';
import { refreshStats, respawn } from '../../../src/sim/systems/flow';
import { paintAt, paintCell, splatBlob } from '../../../src/sim/systems/paint';
import { streakAttackSpeedPct } from '../../../src/sim/systems/player';
import { DODGE, ENEMY, PAINT_RULES, PLAYER, SHEARING, STATIC_DEBT, WEAPONS } from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { buildNav, cellAt } from '../../../src/sim/world/nav';
import {
  Body,
  Decoy,
  Enemy,
  Health,
  Player,
  Position,
  Projectile,
  PropEntity,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';
import {
  actions,
  inv,
  invulnerable,
  type Logged,
  must,
  ofType,
  placePlayer,
  player,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from '../sim/helpers';

const DEG = Math.PI / 180;

/** Aim straight along +z from the reference arena centre (12, 12). */
const pressUp = () => actions({ attack: true, aimX: 12, aimZ: 20 });
const idle = () => actions();

function customItem(partial: Partial<Item> & Pick<Item, 'id' | 'kind' | 'base' | 'name'>): Item {
  return {
    tier: 1,
    level: 1,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 10,
    ...partial,
  };
}

/** Equips a hand-made weapon (no random affixes) and refreshes the stat sheet. */
function equipCustomWeapon(
  sim: ReturnType<typeof refSim>,
  weaponClass: WeaponClass,
  stats: Item['stats'],
  extra: Partial<Item> = {},
): Item {
  const item = customItem({
    id: inv(sim).nextId++,
    kind: 'weapon',
    base: `test_${weaponClass}`,
    name: `Test ${weaponClass}`,
    weaponClass,
    stats,
    ...extra,
  });
  inv(sim).equipped.weapon = item;
  refreshStats(sim);
  return item;
}

function clearArmor(sim: ReturnType<typeof refSim>): void {
  for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
    inv(sim).equipped[slot] = null;
  }
  refreshStats(sim);
}

/** Puts a socketed rig frame on the chest slot and refreshes the stat sheet. */
function socketChest(sim: ReturnType<typeof refSim>, gemId: string, kind: 'lens' | 'cue'): void {
  const gem = makeGem(sim.rng.loot, inv(sim), kind, 1, 3, gemId);
  const rig = customItem({
    id: inv(sim).nextId++,
    kind: 'chest',
    base: 'utility_coat',
    name: 'Rig Frame',
    sockets: kind === 'lens' ? { lens: gem, cue: null } : { lens: null, cue: gem },
  });
  inv(sim).equipped.chest = rig;
  refreshStats(sim);
}

/** Damage of the first hit on `target` after a single rifle shot. */
function rifleDamage(stillBefore: number, walkWhileWinding = false): number {
  const sim = refSim();
  equipCustomWeapon(sim, 'rifle', { damage: 32 });
  sim.p.stats.critPct = -1000;
  placePlayer(sim, 3, 12);
  const target = spawn(sim, 'standin', 15, 12, { level: 99 });
  let log: Logged[];
  if (walkWhileWinding) {
    // Walks through the wind-up, so stillSteps stays 0 when the round leaves.
    log = run(sim, actions({ attack: true, moveZ: 1, aimX: 15, aimZ: 12 }), 9);
    log.push(...run(sim, actions({ aimX: 15, aimZ: 12 }), 11));
  } else {
    // The round leaves on the 9th attack step (wind-up 8), and that step counts as still too
    // (damage-model "Example E": the shot after 120 still steps reads 120).
    if (stillBefore > 9) run(sim, idle(), stillBefore - 9);
    log = run(sim, actions({ attack: true, aimX: 15, aimZ: 12 }), 20);
  }
  return must(ofType(log, 'hit').find((h) => h.ev.target === (target as number))).ev.amount;
}

describe('Attack phases and attack speed', () => {
  test('Class timings before attack speed', () => {
    expect([WEAPONS.halberd.windup[0], WEAPONS.halberd.active[0], WEAPONS.halberd.recover[0]]).toEqual([
      12, 4, 14,
    ]);
    expect([WEAPONS.halberd.windup[1], WEAPONS.halberd.active[1], WEAPONS.halberd.recover[1]]).toEqual([
      12, 4, 14,
    ]);
    expect([WEAPONS.halberd.windup[2], WEAPONS.halberd.active[2], WEAPONS.halberd.recover[2]]).toEqual([
      14, 6, 18,
    ]);

    expect([WEAPONS.baton.windup[0], WEAPONS.baton.active[0], WEAPONS.baton.recover[0]]).toEqual([5, 3, 6]);
    expect([WEAPONS.baton.windup[1], WEAPONS.baton.active[1], WEAPONS.baton.recover[1]]).toEqual([5, 3, 6]);
    expect([WEAPONS.baton.windup[2], WEAPONS.baton.active[2], WEAPONS.baton.recover[2]]).toEqual([6, 3, 9]);

    for (let k = 0; k < 3; k++) {
      expect([WEAPONS.shotgun.windup[k], WEAPONS.shotgun.active[k], WEAPONS.shotgun.recover[k]]).toEqual([
        4, 1, 26,
      ]);
      expect([WEAPONS.rifle.windup[k], WEAPONS.rifle.active[k], WEAPONS.rifle.recover[k]]).toEqual([
        8, 1, 18,
      ]);
    }
  });

  test('Starter weapon timings', () => {
    const firstAttack = (baseId: string, wc: WeaponClass) => {
      const sim = refSim();
      equipCustomWeapon(sim, wc, must(BASE_BY_ID.get(baseId)).stats);
      step(sim, pressUp());
      return [sim.p.windup, sim.p.active, sim.p.recover];
    };
    expect(firstAttack('rebar_halberd', 'halberd')).toEqual([16, 5, 19]);
    expect(firstAttack('shock_baton', 'baton')).toEqual([4, 3, 5]);
    expect(firstAttack('pneumatic_shotgun', 'shotgun')).toEqual([4, 1, 26]);
    expect(firstAttack('telephoto_rifle', 'rifle')).toEqual([12, 2, 28]);

    // Attack 3 of the halberd (19, 8, 24 = 51 steps): holding attack for 82 steps reaches combo index 2.
    const simH = refSim();
    equipCustomWeapon(simH, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    run(simH, pressUp(), 82);
    expect(playerRec(simH).combo).toBe(2);
    expect([simH.p.windup, simH.p.active, simH.p.recover]).toEqual([19, 8, 24]);

    // Attack 3 of the baton (5, 3, 8 = 16 steps).
    const simB = refSim();
    equipCustomWeapon(simB, 'baton', must(BASE_BY_ID.get('shock_baton')).stats);
    run(simB, pressUp(), 26);
    expect(playerRec(simB).combo).toBe(2);
    expect([simB.p.windup, simB.p.active, simB.p.recover]).toEqual([5, 3, 8]);
  });

  test('Streak speeds attacks up', () => {
    expect(streakAttackSpeedPct(4)).toBe(12);
    expect(streakAttackSpeedPct(12)).toBe(36);
    expect(streakAttackSpeedPct(20)).toBe(36);

    const sim = refSim();
    equipCustomWeapon(sim, 'baton', { damage: 9, attackSpeedPct: 0 });
    const r = runState(sim);
    r.streak = 4;
    sim.world.set(Run, r);
    step(sim, pressUp());
    expect([sim.p.windup, sim.p.active, sim.p.recover]).toEqual([4, 3, 5]);
  });

  test('Hammer timing', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    const log = run(sim, pressUp(), 1);
    const pressTick = tick(sim);
    log.push(...run(sim, idle(), 45));
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(1);
    expect(must(swings[0]).tick - pressTick).toBe(16);

    // Attack state lasts through step 40 after the press and is idle on step 41 (press = step 1).
    const sim2 = refSim();
    equipCustomWeapon(sim2, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    step(sim2, pressUp());
    run(sim2, idle(), 39);
    expect(playerRec(sim2).state).toBe('attack');
    step(sim2, idle());
    expect(playerRec(sim2).state).toBe('idle');
  });

  test('Baton timing', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'baton', must(BASE_BY_ID.get('shock_baton')).stats);
    const log = run(sim, pressUp(), 1);
    const pressTick = tick(sim);
    log.push(...run(sim, idle(), 11));
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(1);
    expect(must(swings[0]).tick - pressTick).toBe(4);
    expect(playerRec(sim).state).toBe('attack');
    step(sim, idle());
    expect(playerRec(sim).state).toBe('idle');
  });

  test('Attack speed affix shortens phases', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats, {
      affixes: [{ id: 'attack_speed', stat: 'attackSpeedPct', value: 10, paradox: false }],
    });
    step(sim, pressUp());
    expect([sim.p.windup, sim.p.active, sim.p.recover]).toEqual([14, 5, 16]);
    run(sim, idle(), 34);
    expect(playerRec(sim).state).toBe('attack');
    step(sim, idle());
    expect(playerRec(sim).state).toBe('idle');
  });

  test('Cannot start while rolling', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(playerRec(sim).state).toBe('dodge');

    // Attack held through the whole roll: no attack state and no swing while it lasts.
    const log: Logged[] = [];
    let rollEnd = -1;
    for (let i = 0; i < 40; i++) {
      log.push(...run(sim, pressUp(), 1));
      if (playerRec(sim).state === 'dodge') expect(playerRec(sim).state).not.toBe('attack');
      else if (rollEnd < 0) rollEnd = tick(sim);
    }
    expect(rollEnd).toBeGreaterThan(0);
    const swings = ofType(log, 'swing');
    expect(swings.length).toBeGreaterThan(0);
    expect(must(swings[0]).tick).toBeGreaterThan(rollEnd);
  });

  test('Aim direction is fixed at the start', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    step(sim, pressUp()); // aimed along +z
    const log = run(sim, actions({ aimX: 20, aimZ: 12 }), 15); // pointer moves to +x (90 degrees)
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(1);
    expect(must(swings[0]).ev.angle).toBeCloseTo(0, 5);
  });
});

describe('Three-hit combo chain', () => {
  test('Arcs, ranges and multipliers', () => {
    const deg = (a: number) => Math.round(a / DEG);
    expect(WEAPONS.halberd.arc.map(deg)).toEqual([150, 150, 360]);
    expect(WEAPONS.halberd.range).toEqual([3.0, 3.0, 3.2]);
    expect(WEAPONS.halberd.mult).toEqual([1, 1.1, 1.5]);

    expect(WEAPONS.baton.arc.map(deg)).toEqual([100, 100, 120]);
    expect(WEAPONS.baton.range).toEqual([1.9, 1.9, 2.0]);
    expect(WEAPONS.baton.mult).toEqual([1, 1, 1.3]);

    expect(WEAPONS.shotgun.arc.map(deg)).toEqual([34, 34, 34]);
    expect(WEAPONS.shotgun.range).toEqual([8, 8, 8]);
    expect(WEAPONS.shotgun.mult).toEqual([1, 1, 1]);

    expect(WEAPONS.rifle.range).toEqual([30, 30, 30]);
    expect(WEAPONS.rifle.mult).toEqual([1, 1, 1]);
  });

  test('Holding attack chains', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    const log = run(sim, pressUp(), 130);
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(3);
    // Press is step 1, so the swing ticks relative to the press are 16, 56 and 99.
    expect(swings.map((s) => s.tick - 1)).toEqual([16, 56, 99]);
    expect(swings.map((s) => Math.round(s.ev.arc / DEG))).toEqual([150, 150, 360]);
  });

  test('Pause breaks the chain', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    step(sim, pressUp());
    run(sim, idle(), 40); // first attack ends on step 41
    expect(playerRec(sim).state).toBe('idle');
    run(sim, idle(), 24);
    step(sim, pressUp()); // 25 steps after the end
    expect(playerRec(sim).combo).toBe(0);
    expect(sim.p.windup).toBe(16);
  });

  test('Window keeps the chain', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', must(BASE_BY_ID.get('rebar_halberd')).stats);
    step(sim, pressUp());
    run(sim, idle(), 40);
    run(sim, idle(), 14);
    step(sim, pressUp()); // 15 steps after the end
    expect(playerRec(sim).combo).toBe(1);
  });

  test('Finisher is stronger', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000; // no crits
    invulnerable(sim);
    const target = spawn(sim, 'standin', 12, 13.5, { level: 50 }); // high HP so it survives all 3 hits
    const log = run(sim, pressUp(), 100);
    const hits = ofType(log, 'hit').filter((h) => h.ev.target === (target as number));
    expect(hits).toHaveLength(3);
    expect(hits.map((h) => h.ev.amount)).toEqual([24.0, 26.4, 36.0]);
  });
});

describe('Rebar-Hammer cleaves and paints', () => {
  test('Hit test', () => {
    const checkHit = (x: number, z: number, comboIdx: 0 | 2) => {
      const sim = refSim();
      placePlayer(sim, 12, 12);
      equipCustomWeapon(sim, 'halberd', { damage: 24 });
      sim.p.stats.critPct = -1000;
      invulnerable(sim);
      if (comboIdx === 2) {
        // Two empty attacks first, so the next one is attack 3 (full circle).
        step(sim, pressUp());
        run(sim, idle(), 35);
        step(sim, pressUp());
        run(sim, idle(), 35);
      }
      const target = spawn(sim, 'standin', x, z);
      // Frozen so the target stays on the tested coordinates through the wind-up.
      target.set(Enemy, { ...must(target.get(Enemy)), state: 'frozen', awake: true });
      const log = run(sim, pressUp(), 20);
      return ofType(log, 'hit').some((h) => h.ev.target === (target as number));
    };

    expect(checkHit(12, 12 + 3.3, 0)).toBe(true); // 3.3 m dead ahead: range 3.0 + radius 0.4
    expect(checkHit(12, 12 + 3.5, 0)).toBe(false);
    expect(checkHit(12 + Math.sin(80 * DEG) * 2.0, 12 + Math.cos(80 * DEG) * 2.0, 0)).toBe(true);
    expect(checkHit(12 + Math.sin(100 * DEG) * 2.0, 12 + Math.cos(100 * DEG) * 2.0, 0)).toBe(false);
    expect(checkHit(12 + Math.sin(100 * DEG) * 2.0, 12 + Math.cos(100 * DEG) * 2.0, 2)).toBe(true);
  });

  test('Push by resistance', () => {
    const sim = refSim();
    const normal = spawn(sim, 'enforcer', 12, 14, { elite: false });
    const elite = spawn(sim, 'enforcer', 14, 14, { elite: true });
    const k = { dirX: 0, dirZ: 1, knockback: WEAPONS.halberd.knockback, stagger: 0 };
    damageEnemy(sim, normal, 10, k);
    damageEnemy(sim, elite, 10, k);
    const pushNormal = must(normal.get(Position)).z - 14;
    const pushElite = must(elite.get(Position)).z - 14;
    expect(pushNormal).toBeCloseTo(0.64, 2);
    expect(pushElite).toBeCloseTo(0.49, 2);
  });

  test('Hammer cleaves a group', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const e1 = spawn(sim, 'standin', 11.2, 14, { level: 50 });
    const e2 = spawn(sim, 'standin', 12, 14, { level: 50 });
    const e3 = spawn(sim, 'standin', 12.8, 14, { level: 50 });
    const log = run(sim, pressUp(), 20);
    const swings = ofType(log, 'swing');
    expect(swings).toHaveLength(1);
    const hits = ofType(log, 'hit').filter((h) => !h.ev.player);
    expect(hits).toHaveLength(3);
    expect(hits.every((h) => h.tick === must(swings[0]).tick)).toBe(true);
    expect(new Set(hits.map((h) => h.ev.target))).toEqual(
      new Set([e1 as number, e2 as number, e3 as number]),
    );
    expect(ofType(log, 'splat').length).toBeGreaterThan(0);
  });

  test('Streak needs a hit', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    const log = run(sim, pressUp(), 20);
    expect(ofType(log, 'swing')).toHaveLength(1);
    expect(ofType(log, 'splat').filter((s) => s.ev.streak > 0)).toHaveLength(0);
  });

  test('Streak colour follows the chain', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    spawn(sim, 'standin', 11.2, 14, { level: 50 });
    spawn(sim, 'standin', 12, 14, { level: 50 });
    spawn(sim, 'standin', 12.8, 14, { level: 50 });
    const log = run(sim, pressUp(), 100);
    const streaks = ofType(log, 'splat').filter((s) => s.ev.streak > 0);
    expect(streaks.map((s) => s.ev.paint)).toEqual([Paint.CYAN, Paint.CRIMSON, Paint.OCHRE]);
  });

  test('Third attack is a full circle', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    step(sim, pressUp());
    run(sim, idle(), 35);
    step(sim, pressUp());
    run(sim, idle(), 35);
    const sides = [
      spawn(sim, 'standin', 14, 12),
      spawn(sim, 'standin', 10, 12),
      spawn(sim, 'standin', 12, 14),
      spawn(sim, 'standin', 12, 10),
    ];
    const log = run(sim, pressUp(), 20);
    const hitIds = new Set(ofType(log, 'hit').map((h) => h.ev.target));
    for (const e of sides) expect(hitIds.has(e as number)).toBe(true);
  });

  test('Props break', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    // Reference arena has a crate at (6, 7). Player at (6, 9) aiming at it.
    placePlayer(sim, 6, 9);
    const propsBefore = sim.world.query(PropEntity).length;
    const log = run(sim, actions({ attack: true, aimX: 6, aimZ: 7 }), 20);
    const breaks = ofType(log, 'propBreak');
    expect(breaks.length).toBeGreaterThanOrEqual(1);
    expect(breaks[0]?.ev.kind).toContain('crate');
    expect(sim.world.query(PropEntity).length).toBeLessThan(propsBefore);
  });
});

describe('Shock-Baton builds Static Charge', () => {
  /** Three sleeping understudies inside the baton arc, player at the reference centre. */
  function batonTrio(): ReturnType<typeof refSim> {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    spawn(sim, 'understudy', 11.4, 13.4, { awake: false });
    spawn(sim, 'understudy', 12.0, 13.5, { awake: false });
    spawn(sim, 'understudy', 12.6, 13.4, { awake: false });
    return sim;
  }

  test('Debt per swing', () => {
    const sim = batonTrio();
    run(sim, pressUp(), 14); // swing 1 (14 steps per baton swing at 0% speed)
    expect(playerRec(sim).staticDebt).toBe(36);
    run(sim, pressUp(), 14); // swing 2
    expect(playerRec(sim).staticDebt).toBe(72);
    const log3 = run(sim, pressUp(), 14); // swing 3 reaches 108 and detonates
    expect(ofType(log3, 'static')).toHaveLength(1);
    expect(playerRec(sim).staticDebt).toBe(0);
  });

  test('Detonation on the ninth hit', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const boss = spawn(sim, 'understudy', 12, 13.0, { awake: false });
    // Stand-in 2.5 m behind the player: within the 3.5 m detonation radius, outside the baton arc.
    const bystander = spawn(sim, 'standin', 12, 9.5, { level: 50, awake: true });

    // Eight single-target hits leave 96 debt and no detonation.
    const log8 = run(sim, pressUp(), 113);
    const hits8 = ofType(log8, 'hit').filter((h) => !h.ev.player);
    expect(hits8.filter((h) => h.ev.target === (boss as number))).toHaveLength(8);
    // The sixth hit is a finisher on an enemy the baton has shocked: it arcs once, and adds no debt.
    expect(hits8.filter((h) => h.ev.target === (bystander as number))).toHaveLength(1);
    expect(ofType(log8, 'heroEffect').filter((e) => e.ev.effect === 'arc')).toHaveLength(1);
    expect(ofType(log8, 'static')).toHaveLength(0);
    expect(playerRec(sim).staticDebt).toBe(96);

    const log9: Logged[] = [];
    for (let i = 0; i < 20 && ofType(log9, 'static').length === 0; i++) {
      log9.push(...run(sim, pressUp(), 1));
    }
    const statics = ofType(log9, 'static');
    expect(statics).toHaveLength(1);
    expect(statics[0]?.ev.radius).toBe(3.5);
    expect(playerRec(sim).staticDebt).toBe(0);
    expect(must(bystander.get(Enemy)).state).toBe('stagger');
  });

  test('Debt scales with crowd size', () => {
    const sim = batonTrio();
    const log = run(sim, pressUp(), 42);
    const swings = ofType(log, 'swing');
    const statics = ofType(log, 'static');
    expect(swings).toHaveLength(3);
    expect(statics).toHaveLength(1);
    expect(statics[0]?.tick).toBe(must(swings[2]).tick);
  });

  test('Detonation damage', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const inArc = spawn(sim, 'standin', 12, 13.5, { level: 50 });
    const near = spawn(sim, 'standin', 12, 9.2, { level: 50 }); // 2.8 m behind, armour 0
    const outside = spawn(sim, 'standin', 12, 8.0, { level: 50 }); // 4.0 m: beyond 3.5 m
    const P = playerRec(sim);
    P.staticDebt = STATIC_DEBT.max - WEAPONS.baton.staticPerHit; // the next hit detonates
    player(sim).set(Player, P);

    const log = run(sim, pressUp(), 6);
    expect(ofType(log, 'static')).toHaveLength(1);
    const nearHit = ofType(log, 'hit').find((h) => h.ev.target === (near as number));
    expect(nearHit?.ev.amount).toBe(27.0);
    expect(ofType(log, 'hit').some((h) => h.ev.target === (outside as number))).toBe(false);
    expect(ofType(log, 'hit').some((h) => h.ev.target === (inArc as number))).toBe(true);
  });

  test('Detonation staggers', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'baton', { damage: 9 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const near = spawn(sim, 'standin', 12, 9.2, { level: 50, awake: true });
    const inArc = spawn(sim, 'standin', 12, 13.5, { level: 50 });
    void inArc;
    const P = playerRec(sim);
    P.staticDebt = STATIC_DEBT.max - WEAPONS.baton.staticPerHit;
    player(sim).set(Player, P);

    const log = run(sim, pressUp(), 6);
    const stagStart = must(ofType(log, 'static')[0]).tick;
    expect(must(near.get(Enemy)).state).toBe('stagger');

    let unStaggeredAt = -1;
    for (let i = 0; i < 60; i++) {
      step(sim, idle());
      if (must(near.get(Enemy)).state !== 'stagger') {
        unStaggeredAt = tick(sim);
        break;
      }
    }
    // A lesser enemy flinches 12 steps: the detonation step counts as the first and the 12th ends it.
    expect(unStaggeredAt - stagStart).toBe(11);
  });

  test('Respawn clears the debt', () => {
    const sim = refSim();
    const P = playerRec(sim);
    P.staticDebt = 60;
    player(sim).set(Player, P);
    clearArmor(sim);
    hurtPlayer(sim, 999, 10, 12, 0, null);
    expect(runState(sim).flow).toBe('dead');
    expect(respawn(sim)).toBe(true);
    expect(playerRec(sim).staticDebt).toBe(0);
  });
});

describe('Pneumatic Shotgun burst and knockback', () => {
  test('Pellet spread', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'shotgun', must(BASE_BY_ID.get('pneumatic_shotgun')).stats);
    run(sim, pressUp(), 5);
    const pellets = [...sim.world.query(Projectile, Velocity)];
    expect(pellets).toHaveLength(9);
    // Aim is +z (angle 0). Pellet i points at (i/8 - 0.5) * 34 degrees, with up to 0.03 rad of jitter.
    const angles = pellets
      .map((e) => {
        const v = must(e.get(Velocity));
        return Math.atan2(v.x, v.z);
      })
      .sort((a, b) => a - b);
    for (let i = 0; i < 9; i++) {
      const expected = (i / 8 - 0.5) * 34 * DEG;
      expect(Math.abs((angles[i] as number) - expected)).toBeLessThanOrEqual(0.03 + 1e-9);
    }
  });

  test('Point blank damage', () => {
    const hitsOn = (kind: 'standin' | 'enforcer') => {
      const s = refSim();
      const w = s.level.w;
      // One-hex cul-de-sac so all nine pellets reach the target.
      for (const [col, row] of [
        [10, 14],
        [12, 14],
        [11, 15],
        [12, 15],
      ] as const) {
        s.level.tiles[row * w + col] = Tile.WALL;
      }
      s.nav = buildNav(s.level);
      placePlayer(s, 12.35, 12.3);
      equipCustomWeapon(s, 'shotgun', { damage: 14 });
      s.p.stats.critPct = -1000;
      invulnerable(s);
      const target = spawn(s, kind, 12.35, 13.48, { level: 50 });
      const l = run(s, pressUp(), 10);
      return ofType(l, 'hit').filter((h) => h.ev.target === (target as number));
    };
    const standin = hitsOn('standin');
    expect(standin).toHaveLength(9);
    for (const h of standin) expect(h.ev.amount).toBe(4.9);
    expect(standin.reduce((a, b) => a + b.ev.amount, 0)).toBeCloseTo(44.1, 5);

    const enforcer = hitsOn('enforcer');
    expect(enforcer).toHaveLength(9);
    for (const h of enforcer) expect(h.ev.amount).toBe(3.5);
    expect(enforcer.reduce((a, b) => a + b.ev.amount, 0)).toBeCloseTo(31.5, 5);
  });

  test('Nine pellets per shot', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'shotgun', { damage: 14 });
    const log = run(sim, pressUp(), 5);
    expect(ofType(log, 'shot')).toHaveLength(1);
    expect(sim.world.query(Projectile, Position)).toHaveLength(9);
  });

  test('Short range', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'shotgun', { damage: 14 });
    placePlayer(sim, 4, 12);
    const far = spawn(sim, 'standin', 13.5, 12); // 9.5 m from the muzzle
    const log = run(sim, actions({ attack: true, aimX: 15, aimZ: 12 }), 30);
    expect(ofType(log, 'hit').filter((h) => h.ev.target === (far as number))).toHaveLength(0);
  });

  test('Knockback into a wall', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'shotgun', { damage: 1 });
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    // First blocked cell east of the centre along row z = 12.
    let wallX = -1;
    for (let x = 14; x < 30; x += 0.05) {
      const c = cellAt(sim.nav, x, 12);
      if (c < 0 || sim.nav.walk[c] !== 1) {
        wallX = x;
        break;
      }
    }
    expect(wallX).toBeGreaterThan(14);
    placePlayer(sim, wallX - 3, 12);
    const target = spawn(sim, 'standin', wallX - 1, 12, { level: 50 }); // 1 m in front of the wall
    const start = must(target.get(Position)).x;
    run(sim, actions({ attack: true, aimX: wallX + 5, aimZ: 12 }), 15);
    const end = must(target.get(Position));
    const r = must(target.get(Body)).radius;
    expect(end.x).toBeGreaterThan(start + 0.3);
    expect(end.x).toBeLessThan(wallX);
    expect(circleFree(sim.nav, end.x, end.z, r)).toBe(true);
  });

  test('Armour counts once per shot', () => {
    const sim = refSim();
    const enforcer = spawn(sim, 'enforcer', 12, 14, { level: 1 });
    const dealt = Array.from({ length: 9 }, () =>
      damageEnemy(sim, enforcer, 4.9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, armorShare: 0.35 }),
    );
    expect(dealt).toEqual(new Array(9).fill(3.5));
  });

  test('Pellets crit alone', () => {
    let totalCrits = 0;
    let totalHits = 0;
    const sim = refSim(99);
    placePlayer(sim, 12, 12);
    equipCustomWeapon(sim, 'shotgun', { damage: 1 });
    sim.p.stats.critPct = 5 - PLAYER.baseCritPct; // exact 5% crit chance
    invulnerable(sim);
    const target = spawn(sim, 'understudy', 12, 13.5, { level: 99, awake: false });
    for (let s = 0; s < 1000; s++) {
      target.set(Health, { hp: 100000, max: 100000 });
      target.set(Position, { x: 12, z: 13.5 });
      const log = run(sim, pressUp(), 31);
      for (const h of ofType(log, 'hit')) {
        if (h.ev.target === (target as number)) {
          totalHits++;
          if (h.ev.crit) totalCrits++;
        }
      }
    }
    expect(totalHits).toBe(9000);
    // Binomial(9000, 0.05): mean 450, sd ~20.7. 5-sigma window.
    expect(totalCrits).toBeGreaterThan(346);
    expect(totalCrits).toBeLessThan(554);
  });
});

describe('Scoped Rifle rewards stillness', () => {
  test('Ramp values', () => {
    expect(rifleDamage(0, true)).toBe(32);
    expect(rifleDamage(60)).toBe(44);
    expect(rifleDamage(120)).toBe(56);
    expect(rifleDamage(180)).toBe(68);
    expect(rifleDamage(240)).toBe(80);
  });

  test('Stillness raises damage', () => {
    const still = rifleDamage(120);
    const moving = rifleDamage(0, true);
    expect(still / moving).toBeCloseTo(1.75, 5);
  });

  test('Cap at 240 steps', () => {
    expect(rifleDamage(600)).toBe(80);
    expect(rifleDamage(600)).toBe(rifleDamage(240));
  });

  test('Moving resets', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'rifle', { damage: 32 });
    sim.p.stats.critPct = -1000;
    placePlayer(sim, 3, 12);
    const target = spawn(sim, 'standin', 15, 12, { level: 99 });
    run(sim, idle(), 240);
    step(sim, actions({ moveZ: 1 }));
    expect(playerRec(sim).stillSteps).toBe(0);
    // Walks through the wind-up, so the round leaves with stillSteps at 0.
    const log = run(sim, actions({ attack: true, moveZ: 1, aimX: 15, aimZ: 12 }), 9);
    log.push(...run(sim, actions({ aimX: 15, aimZ: 12 }), 11));
    const hit = must(ofType(log, 'hit').find((h) => h.ev.target === (target as number)));
    expect(hit.ev.amount).toBe(32);
  });

  test('Pierce hits two', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'rifle', { damage: 32 });
    sim.p.stats.critPct = -1000;
    placePlayer(sim, 2, 12);
    const e1 = spawn(sim, 'standin', 8, 12, { level: 50 });
    const e2 = spawn(sim, 'standin', 12, 12, { level: 50 });
    const e3 = spawn(sim, 'standin', 16, 12, { level: 50 });
    const log = run(sim, actions({ attack: true, aimX: 18, aimZ: 12 }), 25);
    const hitTargets = new Set(ofType(log, 'hit').map((h) => h.ev.target));
    expect(hitTargets.has(e1 as number)).toBe(true);
    expect(hitTargets.has(e2 as number)).toBe(true);
    expect(hitTargets.has(e3 as number)).toBe(false);
  });

  test('Range', () => {
    // 40 x 10 corridor. Muzzle spawns at x = 2.5 and the round lives 30 steps at 1 m per step.
    const sim = refSim();
    sim.level.w = 40;
    sim.level.h = 10;
    sim.level.tiles = new Array<number>(40 * 10).fill(Tile.FLOOR);
    sim.level.surface = new Array<number>(40 * 10).fill(0);
    for (let x = 0; x < 40; x++) {
      sim.level.tiles[x] = Tile.WALL;
      sim.level.tiles[9 * 40 + x] = Tile.WALL;
    }
    for (let z = 0; z < 10; z++) {
      sim.level.tiles[z * 40] = Tile.WALL;
      sim.level.tiles[z * 40 + 39] = Tile.WALL;
    }
    sim.nav = buildNav(sim.level);
    equipCustomWeapon(sim, 'rifle', { damage: 32 });
    sim.p.stats.critPct = -1000;
    placePlayer(sim, 2, 5);
    const far = spawn(sim, 'standin', 33.5, 5, { level: 50 }); // 31 m from the muzzle
    const log = run(sim, actions({ attack: true, aimX: 35, aimZ: 5 }), 45);
    expect(ofType(log, 'hit').some((h) => h.ev.target === (far as number))).toBe(false);
  });
});

describe('Prop-Tool is an exotic baton', () => {
  test('Prop-Tool swings like a baton', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'proptool', must(BASE_BY_ID.get('leaky_floodlight')).stats);
    const log = run(sim, pressUp(), 10);
    const swing = must(ofType(log, 'swing')[0]);
    expect(swing.tick - 1).toBe(5); // wind-up of 5 steps after the press on step 1
    expect(Math.round(swing.ev.arc / DEG)).toBe(100);
    expect(swing.ev.range).toBe(1.9);
  });

  test('No exotic from plain tier 1 drops', () => {
    const sim = refSim();
    const rng = createRng(101);
    let exotics = 0;
    for (let i = 0; i < 1000; i++) {
      if (generateItem(rng, inv(sim), { tier: 1, level: 1, kind: 'weapon' }).weaponClass === 'proptool')
        exotics++;
    }
    expect(exotics).toBe(0);
  });

  test('Exotic weight', () => {
    const sim = refSim();
    const rng = createRng(202);
    const N = 10000;
    let exotics = 0;
    for (let i = 0; i < N; i++) {
      if (generateItem(rng, inv(sim), { tier: 5, level: 1, kind: 'weapon' }).weaponClass === 'proptool')
        exotics++;
    }
    // 0.5 weight against 1 for each of the four normal classes: 0.5 / 4.5 = 11.1 percent.
    const share = exotics / N;
    expect(share).toBeGreaterThan(0.5 / 4.5 - 0.02);
    expect(share).toBeLessThan(0.5 / 4.5 + 0.02);
  });

  test('Splatter stat shows in paint', () => {
    const killRadius = (splatterPct: number) => {
      const s = refSim(77);
      equipCustomWeapon(s, 'proptool', { damage: 20, splatterPct });
      const e = spawn(s, 'standin', 12, 13.5);
      damageEnemy(s, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      return must(s.events.find((ev) => ev.type === 'splat')).radius;
    };
    const base = killRadius(0);
    expect(base).toBeGreaterThanOrEqual(PAINT_RULES.killRadiusMin);
    expect(base).toBeLessThanOrEqual(PAINT_RULES.killRadiusMax);
    // A roll of 2.0 m becomes 2.6 m with splatter 30: the same roll scaled by 1.3.
    expect(killRadius(30)).toBeCloseTo(base * 1.3, 5);
  });
});

describe('Unarmed fallback and weapon swap', () => {
  test('Unarmed damage', () => {
    const sim = refSim();
    inv(sim).equipped.weapon = null;
    refreshStats(sim);
    placePlayer(sim, 12, 12);
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const target = spawn(sim, 'standin', 12, 13.5, { level: 50 });
    const log = run(sim, pressUp(), 6);
    const hit = must(ofType(log, 'hit').find((h) => h.ev.target === (target as number)));
    expect(hit.ev.amount).toBe(3.5);
  });

  test('Class changes with the weapon', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    const halberd = must(inv(sim).equipped.weapon);
    const shotgun = must(inv(sim).items.find((i) => i.weaponClass === 'shotgun'));
    expect(playerRec(sim).weaponClass).toBe('halberd');
    step(sim, actions({ commands: [{ type: 'equip', itemId: shotgun.id }] }));
    expect(playerRec(sim).weaponClass).toBe('shotgun');
    expect(inv(sim).items.some((i) => i.id === halberd.id)).toBe(true);
  });

  /** Starts a swing with `from`, equips `to` after `at` steps, and logs until both would be over. */
  function swapDuringSwing(from: WeaponClass, to: WeaponClass, at: number) {
    const sim = refSim();
    clearArmor(sim);
    const next = customItem({
      id: 9001,
      kind: 'weapon',
      base: `test_${to}`,
      name: 'Next weapon',
      weaponClass: to,
      stats: { damage: 500, critPct: 1000 },
    });
    equipCustomWeapon(sim, from, { damage: 24, critPct: -1000 });
    inv(sim).items.push(next);
    placePlayer(sim, 12, 12);
    invulnerable(sim);
    const target = spawn(sim, 'standin', 12, 13.5, { level: 50 });
    const log = run(sim, pressUp(), at);
    log.push(...run(sim, actions({ commands: [{ type: 'equip', itemId: 9001 }] }), 1));
    const swapped = playerRec(sim).weaponClass;
    log.push(...run(sim, idle(), 60));
    return { sim, log, target, swapped };
  }

  test('A swap in the wind-up leaves the swing alone', () => {
    const { sim, log, target, swapped } = swapDuringSwing('halberd', 'shotgun', 5);
    expect(swapped).toBe('shotgun');
    expect(ofType(log, 'shot')).toEqual([]);
    const [swing] = ofType(log, 'swing');
    expect(must(swing).ev).toMatchObject({ weapon: 'halberd', range: WEAPONS.halberd.range[0] });
    const hits = ofType(log, 'hit').filter((h) => h.ev.target === (target as number));
    expect(hits.map((h) => [h.ev.amount, h.ev.crit])).toEqual([[24, false]]);
    // The next attack uses the new weapon and its sheet.
    expect(sim.p.stats.damage).toBe(500);
    const after = run(sim, pressUp(), 10);
    expect(ofType(after, 'swing')).toEqual([]);
    expect(must(ofType(after, 'shot')[0]).ev.weapon).toBe('shotgun');
  });

  test('A shot that has begun is fired after a swap to a melee weapon', () => {
    const { log } = swapDuringSwing('rifle', 'baton', 3);
    expect(ofType(log, 'swing')).toEqual([]);
    expect(ofType(log, 'shot').map((s) => s.ev.weapon)).toEqual(['rifle']);
  });

  test('Unarmed floor', () => {
    const sim = refSim();
    inv(sim).equipped.weapon = null;
    refreshStats(sim);
    placePlayer(sim, 12, 12);
    sim.p.stats.critPct = -1000;
    invulnerable(sim);
    const boss = spawn(sim, 'understudy', 12, 14, { level: 1 }); // armour 6
    const log = run(sim, pressUp(), 6);
    const hit = must(ofType(log, 'hit').find((h) => h.ev.target === (boss as number)));
    expect(hit.ev.amount).toBe(1.0);
  });

  test('Swap needs the item', () => {
    const sim = refSim();
    addBagKit(sim.rng.loot, inv(sim));
    const shotgun = must(inv(sim).items.find((i) => i.weaponClass === 'shotgun'));
    const before = must(inv(sim).equipped.weapon).id;
    step(sim, actions({ commands: [{ type: 'equip', itemId: 999999 }] }));
    expect(must(inv(sim).equipped.weapon).id).toBe(before);
    expect(playerRec(sim).weaponClass).toBe('halberd');
    expect(inv(sim).items.some((i) => i.id === shotgun.id)).toBe(true);
  });
});

describe('Lens gems', () => {
  test('Lens effects', () => {
    const lenses = [
      { id: 'lens_sodium_overdrive', key: 'damagePct', value: 5, effect: 'sodium_overdrive' },
      { id: 'lens_chromatic_shearing', key: 'critPct', value: 3, effect: 'chromatic_shearing' },
      { id: 'lens_industrial_cyan', key: 'damagePct', value: 4, effect: 'industrial_cyan' },
      { id: 'lens_monochrome_bleach', key: 'damagePct', value: 4, effect: 'monochrome_bleach' },
    ] as const;
    for (const lens of lenses) {
      const sim = refSim();
      socketChest(sim, lens.id, 'lens');
      expect(GEM_BY_ID.get(lens.id)?.stat.base).toBe(lens.value);
      expect((sim.p.stats as Record<string, number | undefined>)[lens.key]).toBe(lens.value);
      expect(sim.p.effects.has(lens.effect)).toBe(true);
    }

    // Speed Paint Lens paint: the player walks faster on it than on plain floor.
    const topSpeed = (cyan: boolean) => {
      const sim = refSim();
      placePlayer(sim, 12, 12);
      if (cyan) splatBlob(sim, 12, 12, 4, Paint.CYAN); // wide enough that the walk stays on paint
      run(sim, actions({ moveX: 1 }), 12);
      return must(player(sim).get(Velocity)).x;
    };
    expect(topSpeed(true) / topSpeed(false)).toBeCloseTo(PAINT_RULES.cyanPlayerBoost, 2);
  });

  test('Sodium paints amber on a crit kill', () => {
    const sim = refSim();
    socketChest(sim, 'lens_sodium_overdrive', 'lens');
    sim.p.stats.critPct = 1000;
    const e = spawn(sim, 'standin', 12, 14);
    damageEnemy(sim, e, 100, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(must(sim.events.find((ev) => ev.type === 'splat')).paint).toBe(Paint.AMBER);
  });

  test('Non-crit kill stays crimson', () => {
    const sim = refSim();
    socketChest(sim, 'lens_sodium_overdrive', 'lens');
    sim.p.stats.critPct = -1000;
    const e = spawn(sim, 'standin', 12, 14);
    damageEnemy(sim, e, 100, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(must(sim.events.find((ev) => ev.type === 'splat')).paint).toBe(Paint.CRIMSON);
  });

  test('Shearing triple hit', () => {
    const sim = refSim();
    equipCustomWeapon(sim, 'halberd', { damage: 24 });
    socketChest(sim, 'lens_chromatic_shearing', 'lens');
    sim.p.stats.critPct = -1000; // no crits, so every hit is the plain 9.6
    invulnerable(sim);
    const target = spawn(sim, 'standin', 12, 13.5, { level: 50 });
    const log = run(sim, pressUp(), 1);
    log.push(...run(sim, idle(), 44));
    const hits = ofType(log, 'hit').filter((h) => h.ev.target === (target as number));
    expect(hits.map((h) => h.ev.amount)).toEqual([9.6, 9.6, 9.6]);
    expect(hits.map((h) => h.tick - must(hits[0]).tick)).toEqual([0, SHEARING.gap, SHEARING.gap * 2]);
  });

  test('Cyan beats bleach', () => {
    const sim = refSim();
    const cyan = makeGem(sim.rng.loot, inv(sim), 'lens', 1, 3, 'lens_industrial_cyan');
    const bleach = makeGem(sim.rng.loot, inv(sim), 'lens', 1, 3, 'lens_monochrome_bleach');
    inv(sim).equipped.chest = customItem({
      id: inv(sim).nextId++,
      kind: 'chest',
      base: 'utility_coat',
      name: 'Rig A',
      sockets: { lens: cyan, cue: null },
    });
    inv(sim).equipped.head = customItem({
      id: inv(sim).nextId++,
      kind: 'head',
      base: 'plastic_visor',
      name: 'Rig B',
      sockets: { lens: bleach, cue: null },
    });
    refreshStats(sim);
    const e = spawn(sim, 'standin', 12, 14);
    damageEnemy(sim, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(must(sim.events.find((ev) => ev.type === 'splat')).paint).toBe(Paint.CYAN);
    // Bleach still multiplies Compliance: (1 + 1/3) * 1.5 = 2.0 on a streak-1 kill.
    expect(runState(sim).compliance).toBeCloseTo(2.0, 5);
  });

  test('Bleach raises Compliance', () => {
    const sim = refSim();
    socketChest(sim, 'lens_monochrome_bleach', 'lens');
    const e = spawn(sim, 'standin', 12, 14);
    damageEnemy(sim, e, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(must(sim.events.find((ev) => ev.type === 'splat')).paint).toBe(Paint.WHITE);
    expect(runState(sim).compliance).toBeCloseTo(2.0, 5);
  });
});

describe('Cue cores', () => {
  test('Cue effects', () => {
    const cues = [
      { id: 'cue_missed_mark', key: 'cooldownPct', value: 4, effect: 'missed_mark' },
      { id: 'cue_budget_cut', key: 'cooldownPct', value: 3, effect: 'budget_cut' },
      { id: 'cue_second_take', key: 'cooldownPct', value: 3, effect: 'second_take' },
      { id: 'cue_cut_to_black', key: 'critPct', value: 3, effect: 'cut_to_black' },
    ] as const;
    for (const cue of cues) {
      const sim = refSim();
      socketChest(sim, cue.id, 'cue');
      expect(GEM_BY_ID.get(cue.id)?.stat.base).toBe(cue.value);
      expect((sim.p.stats as Record<string, number | undefined>)[cue.key]).toBe(cue.value);
      expect(sim.p.effects.has(cue.effect)).toBe(true);
    }
  });

  test('Freeze Dodge Cue freezes', () => {
    const sim = refSim();
    socketChest(sim, 'cue_missed_mark', 'cue');
    const standin = spawn(sim, 'standin', 12, 13.5, { awake: true });
    invulnerable(sim);
    expect(hurtPlayer(sim, 8, 12, 13.5, 0, standin)).toBe(false); // lands during iframes
    expect(must(standin.get(Enemy)).state).toBe('frozen');
    expect(sim.events.some((ev) => ev.type === 'bark' && ev.speaker === 'intercom')).toBe(true);

    run(sim, idle(), ENEMY.frozenSteps - 1);
    expect(must(standin.get(Enemy)).state).toBe('frozen');
    step(sim, idle());
    expect(must(standin.get(Enemy)).state).toBe('chase');
  });

  test('Boss is immune to Freeze Dodge Cue', () => {
    const sim = refSim();
    socketChest(sim, 'cue_missed_mark', 'cue');
    const boss = spawn(sim, 'understudy', 14, 14, { awake: true });
    invulnerable(sim);
    expect(hurtPlayer(sim, 30, 14, 14, 0, boss)).toBe(false);
    expect(must(boss.get(Enemy)).state).not.toBe('frozen');
  });

  test('Cardboard Pack Cue arms after five fast kills', () => {
    const sim = refSim();
    socketChest(sim, 'cue_budget_cut', 'cue');
    for (let k = 0; k < 5; k++) {
      const f = spawn(sim, 'standin', 12, 14, { pack: 200 + k });
      damageEnemy(sim, f, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      run(sim, idle(), 10);
    }
    expect(sim.fragileNext).toBe(true);

    const pack = [
      spawn(sim, 'enforcer', 21, 21, { pack: 50 }),
      spawn(sim, 'enforcer', 21.5, 21, { pack: 50 }),
    ];
    wakePack(sim, 50);
    for (const m of pack) expect(must(m.get(Enemy)).fragile).toBe(true);
    expect(sim.fragileNext).toBe(false);
  });

  test('Six kills do not arm twice', () => {
    const sim = refSim();
    socketChest(sim, 'cue_budget_cut', 'cue');
    const kill = (k: number) => {
      const f = spawn(sim, 'standin', 12, 14, { pack: 300 + k });
      damageEnemy(sim, f, 999, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
      run(sim, idle(), 36);
    };
    for (let k = 0; k < 5; k++) kill(k);
    expect(sim.fragileNext).toBe(true); // armed after the fifth kill
    const spend = [spawn(sim, 'enforcer', 21, 21, { pack: 50 })];
    wakePack(sim, 50); // the next pack that wakes spends the arming
    expect(sim.fragileNext).toBe(false);
    expect(must(spend[0]).get(Enemy)).toBeDefined();

    kill(5); // sixth kill: not armed again
    expect(sim.fragileNext).toBe(false);
    for (let k = 6; k < 10; k++) kill(k); // tenth kill arms again
    expect(sim.fragileNext).toBe(true);
  });

  test('Void Tile Cue leaves a void', () => {
    const sim = refSim();
    socketChest(sim, 'cue_cut_to_black', 'cue');
    sim.p.stats.critPct = 1000;
    const e = spawn(sim, 'standin', 12.5, 14.5);
    damageEnemy(sim, e, 999, { crit: true, dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    expect(paintAt(sim, 12.5, 14.5)).toBe(Paint.VOID);
    paintCell(sim, 12.5, 14.5, Paint.CRIMSON);
    expect(paintAt(sim, 12.5, 14.5)).toBe(Paint.VOID);
  });
});

describe('Relic effects', () => {
  /** Cardboard Decoy relic on the boots slot. */
  function withDecoyRelic(): ReturnType<typeof refSim> {
    const sim = refSim();
    inv(sim).equipped.boots = generateItem(sim.rng.loot, inv(sim), {
      tier: 4,
      level: 1,
      kind: 'boots',
      base: 'rubber_treads',
    });
    refreshStats(sim);
    return sim;
  }

  test('Decoy lifetime', () => {
    // A decoy dropped at tick T exists until T + 120 and is gone at T + 121.
    const sim = withDecoyRelic();
    placePlayer(sim, 12, 12);
    step(sim, actions({ dodge: true, moveX: 1 }));
    const T = tick(sim);
    expect(sim.world.query(Decoy)).toHaveLength(1);
    while (tick(sim) < T + 120) step(sim, idle());
    expect(sim.world.query(Decoy)).toHaveLength(1);
    step(sim, idle());
    expect(sim.world.query(Decoy)).toHaveLength(0);
  });

  test('Decoy draws aggro', () => {
    const sim = withDecoyRelic();
    placePlayer(sim, 19, 18);
    step(sim, actions({ dodge: true, moveX: 0 })); // the decoy is left at (19, 18)
    run(sim, idle(), DODGE.steps + 2);
    placePlayer(sim, 12, 12); // player is 7 m from the enemy below

    // Enemy 6 m from the decoy and 7 m from the player, chasing.
    const enemy = spawn(sim, 'standin', 19, 12, { awake: true });
    const decoy = { x: 19, z: 18 };
    const d0 = Math.hypot(must(enemy.get(Position)).x - decoy.x, must(enemy.get(Position)).z - decoy.z);
    run(sim, idle(), 60);
    const pos = must(enemy.get(Position));
    expect(Math.hypot(pos.x - decoy.x, pos.z - decoy.z)).toBeLessThan(d0 - 1);
    expect(Math.hypot(pos.x - 12, pos.z - 12)).toBeGreaterThan(7);
  });

  test('Out of range ignores the decoy', () => {
    const sim = withDecoyRelic();
    placePlayer(sim, 19, 18);
    step(sim, actions({ dodge: true, moveX: 0 }));
    run(sim, idle(), DODGE.steps + 2);
    placePlayer(sim, 12, 12);

    // Enemy 9 m from the decoy (beyond 8 m aggro) and about 6.3 m from the player.
    const enemy = spawn(sim, 'standin', 10, 18, { awake: true });
    const p0 = must(enemy.get(Position));
    const toPlayer0 = Math.hypot(p0.x - 12, p0.z - 12);
    run(sim, idle(), 60);
    const p1 = must(enemy.get(Position));
    expect(Math.hypot(p1.x - 12, p1.z - 12)).toBeLessThan(toPlayer0 - 1);
  });

  test('Two dodges, two decoys', () => {
    const sim = withDecoyRelic();
    placePlayer(sim, 12, 12);
    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(sim.world.query(Decoy)).toHaveLength(1);
    run(sim, idle(), DODGE.cooldown + DODGE.steps);
    step(sim, actions({ dodge: true, moveX: -1 }));
    expect(sim.world.query(Decoy)).toHaveLength(2);
  });
});
