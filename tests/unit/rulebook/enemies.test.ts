import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import { hexToWorld, worldToHex } from '../../../src/sim/core';
import type { SimInternal } from '../../../src/sim/create';
import { makeGem } from '../../../src/sim/items';
import { ELITE_SCRIP_MULT } from '../../../src/sim/items/tuning';
import type { Item } from '../../../src/sim/items/types';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import {
  damageEnemy,
  elitePromotionChance,
  enemyDamage,
  enemyMaxHp,
  type HitOpts,
  wakePack,
} from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { paintAt, paintGrid, splatBlob } from '../../../src/sim/systems/paint';
import { playerDies } from '../../../src/sim/systems/playerDeath';
import { BOSS_ATTACKS, ENEMY, ENEMY_STATS } from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { buildNav } from '../../../src/sim/world/nav';
import {
  Body,
  Corpse,
  Enemy,
  Health,
  Player,
  Position,
  Projectile,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  type Logged,
  makeSim,
  must,
  ofType,
  placePlayer,
  player,
  playerPos,
  refSim,
  run,
  spawn,
  tick,
} from '../sim/helpers';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const idle = () => actions();
const enemyOf = (e: Entity) => must(e.get(Enemy));
const posOf = (e: Entity) => must(e.get(Position));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone', 'understudy'] as const;

/** Base stats of the spec table (level 1, not elite). */
const BASE: Record<
  (typeof KINDS)[number],
  { hp: number; dmg: number; armor: number; speed: number; radius: number; stagger: number; flies: boolean }
> = {
  standin: { hp: 22, dmg: 8, armor: 0, speed: 3.2, radius: 0.4, stagger: 1.0, flies: false },
  runner: { hp: 14, dmg: 9, armor: 0, speed: 5.4, radius: 0.35, stagger: 0.8, flies: false },
  enforcer: { hp: 110, dmg: 26, armor: 4, speed: 2.2, radius: 0.6, stagger: 3.0, flies: false },
  heretic: { hp: 30, dmg: 10, armor: 0, speed: 3.0, radius: 0.4, stagger: 1.0, flies: false },
  drone: { hp: 10, dmg: 6, armor: 0, speed: 4.2, radius: 0.35, stagger: 0.6, flies: true },
  understudy: { hp: 1400, dmg: 30, armor: 6, speed: 2.6, radius: 1.1, stagger: 8.0, flies: false },
};

const LEVELS = [1, 3, 6, 12, 26] as const;

/** [normal health, normal damage, elite health, elite damage] per level in LEVELS. */
const SCALED: Record<(typeof KINDS)[number], [number, number, number, number][]> = {
  standin: [
    [22, 8.0, 57, 11.2],
    [27, 9.9, 71, 13.9],
    [35, 12.8, 92, 17.9],
    [51, 18.6, 133, 26.0],
    [88, 32.0, 229, 44.8],
  ],
  runner: [
    [14, 9.0, 36, 12.6],
    [17, 11.2, 45, 15.6],
    [22, 14.4, 58, 20.2],
    [32, 20.9, 84, 29.2],
    [56, 36.0, 146, 50.4],
  ],
  enforcer: [
    [110, 26.0, 286, 36.4],
    [136, 32.2, 355, 45.1],
    [176, 41.6, 458, 58.2],
    [255, 60.3, 664, 84.4],
    [440, 104.0, 1144, 145.6],
  ],
  heretic: [
    [30, 10.0, 78, 14.0],
    [37, 12.4, 97, 17.4],
    [48, 16.0, 125, 22.4],
    [70, 23.2, 181, 32.5],
    [120, 40.0, 312, 56.0],
  ],
  drone: [
    [10, 6.0, 26, 8.4],
    [12, 7.4, 32, 10.4],
    [16, 9.6, 42, 13.4],
    [23, 13.9, 60, 19.5],
    [40, 24.0, 104, 33.6],
  ],
  understudy: [
    [1400, 30.0, 3640, 42.0],
    [1736, 37.2, 4514, 52.1],
    [2240, 48.0, 5824, 67.2],
    [3248, 69.6, 8445, 97.4],
    [5600, 120.0, 14560, 168.0],
  ],
};

/** Steps between the start of one attack and the start of the next, shortest case (spec table). */
const SHORTEST_GAP: Partial<Record<EnemyKind, number>> = {
  standin: 80,
  runner: 111,
  enforcer: 128,
  heretic: 145,
  drone: 109,
};

const hit = (sim: SimInternal, e: Entity, raw: number, o: Partial<HitOpts> = {}) =>
  damageEnemy(sim, e, raw, { dirX: 0, dirZ: 0, knockback: 0, stagger: 0, ...o });

/** Removes all armour so the test subject takes the raw damage of the scenario. */
function clearArmor(sim: SimInternal): void {
  for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) {
    inv(sim).equipped[slot] = null;
  }
  refreshStats(sim);
}

/** Puts a Freeze Dodge Cue cue frame on the chest slot. */
function socketMissedMark(sim: SimInternal): void {
  const gem = makeGem(sim.rng.loot, inv(sim), 'cue', 1, 3, 'cue_missed_mark');
  const rig: Item = {
    id: inv(sim).nextId++,
    kind: 'chest',
    base: 'utility_coat',
    name: 'Rig Frame',
    tier: 1,
    level: 1,
    weaponClass: null,
    stats: {},
    affixes: [],
    effects: [],
    sockets: { lens: null, cue: gem },
    calibration: 0,
    flavor: '',
    value: 10,
  };
  inv(sim).equipped.chest = rig;
  refreshStats(sim);
}

/** Steps n times, recording after each step the enemy's state and the events of that step. */
function track(sim: SimInternal, e: Entity, n: number, a = idle()): { states: string[]; logs: Logged[] } {
  const states: string[] = [];
  const logs: Logged[] = [];
  for (let i = 0; i < n; i++) {
    step(sim, a);
    const t = tick(sim);
    for (const ev of sim.events) logs.push({ tick: t, ev });
    states.push(sim.world.has(e) ? enemyOf(e).state : 'gone');
  }
  return { states, logs };
}

/** Player damage events in a log. */
const playerHits = (logs: Logged[]) => ofType(logs, 'hit').filter((h) => h.ev.player);

/** Turns the wall of tiles on or off by a predicate on world position, then rebuilds the nav grid. */
function carveWall(sim: SimInternal, wall: (x: number, z: number) => boolean): number {
  const g = paintGrid(sim);
  let n = 0;
  for (let row = 0; row < g.h; row++) {
    for (let col = 0; col < g.w; col++) {
      const p = hexToWorld(col, row, { x: 0, z: 0 });
      if (wall(p.x, p.z)) {
        sim.level.tiles[row * g.w + col] = Tile.WALL;
        n++;
      }
    }
  }
  sim.nav = buildNav(sim.level, sim.brokenProps);
  return n;
}

/** Puts the enemy to sleep again and clears wake bookkeeping, for repeated wake trials. */
function resetSleepers(sim: SimInternal): void {
  for (const e of sim.world.query(Enemy)) {
    const E = enemyOf(e);
    e.set(Enemy, { ...E, awake: false, state: 'idle', stateSteps: 0 });
  }
  sim.events.length = 0;
}

/** Walks one enemy for n steps and returns the average speed (m/s) over the window. */
function measureSpeed(sim: SimInternal, e: Entity, warm: number, n: number): number {
  run(sim, idle(), warm);
  const x0 = posOf(e).x;
  const z0 = posOf(e).z;
  run(sim, idle(), n);
  return Math.hypot(posOf(e).x - x0, posOf(e).z - z0) / (n / 60);
}

describe('Enemy stats and level scaling', () => {
  test('Reference values: base stats and scaled health and damage', () => {
    for (const kind of KINDS) {
      const b = BASE[kind];
      const S = ENEMY_STATS[kind];
      expect([S.hp, S.damage, S.armor, S.speed, S.radius, S.staggerResist, S.flying], kind).toEqual([
        b.hp,
        b.dmg,
        b.armor,
        b.speed,
        b.radius,
        b.stagger,
        b.flies,
      ]);
      SCALED[kind].forEach(([hp, dmg, ehp, edmg], i) => {
        const L = LEVELS[i] as number;
        expect(enemyMaxHp(kind, L, false), `${kind} level ${L}`).toBe(hp);
        expect(enemyDamage(kind, L, false), `${kind} level ${L}`).toBeCloseTo(dmg, 1);
        expect(enemyMaxHp(kind, L, true), `${kind} elite level ${L}`).toBe(ehp);
        expect(enemyDamage(kind, L, true), `${kind} elite level ${L}`).toBeCloseTo(edmg, 1);
      });
    }
  });

  test('Level three stand-in: 27 health and 9.9 damage', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 12, { level: 3 });
    expect(must(e.get(Health)).max).toBe(27);
    expect(enemyDamage('standin', 3, false)).toBeCloseTo(9.92, 2);
  });

  test('Elite enforcer at level 3: 355 health, 45.136 damage, 0.72 m radius', () => {
    const sim = refSim();
    const e = spawn(sim, 'enforcer', 12, 12, { level: 3, elite: true });
    expect(must(e.get(Health)).max).toBe(355);
    expect(enemyDamage('enforcer', 3, true)).toBeCloseTo(45.136, 3);
    expect(must(e.get(Body)).radius).toBeCloseTo(0.72, 5);
  });

  test('Player outruns most kinds: gap grows by 0.8 m per second against a 6.2 m/s walker', () => {
    // The runner chases a player who stands still in the open arena; the chase speed is measured
    // from the sim and the walker's 6.2 m/s is the scenario's input.
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 20, 12);
    const runner = spawn(sim, 'runner', 2, 12, { awake: true });
    const speed = measureSpeed(sim, runner, 40, 60);
    expect(6.2 - speed).toBeCloseTo(0.8, 1);
  });
});

describe('Shared behaviour states', () => {
  test('Reference values: attack timings and shortest gap between telegraphs', () => {
    for (const [kind, gap] of Object.entries(SHORTEST_GAP) as [EnemyKind, number][]) {
      const S = ENEMY_STATS[kind];
      expect(S.windup + Math.max(1, S.active - 1) + S.recover + S.cooldown, kind).toBe(gap);
    }
    expect([
      ENEMY_STATS.standin.windup,
      ENEMY_STATS.standin.active,
      ENEMY_STATS.standin.recover,
      ENEMY_STATS.standin.cooldown,
    ]).toEqual([20, 3, 18, 40]);
    expect([
      ENEMY_STATS.runner.windup,
      ENEMY_STATS.runner.active,
      ENEMY_STATS.runner.recover,
      ENEMY_STATS.runner.cooldown,
    ]).toEqual([30, 8, 24, 50]);
    expect([
      ENEMY_STATS.enforcer.windup,
      ENEMY_STATS.enforcer.active,
      ENEMY_STATS.enforcer.recover,
      ENEMY_STATS.enforcer.cooldown,
    ]).toEqual([36, 3, 30, 60]);
    expect([
      ENEMY_STATS.heretic.windup,
      ENEMY_STATS.heretic.active,
      ENEMY_STATS.heretic.recover,
      ENEMY_STATS.heretic.cooldown,
    ]).toEqual([24, 1, 30, 90]);
    expect(ENEMY.canisterSteps).toBe(40);
    expect([
      ENEMY_STATS.drone.windup,
      ENEMY_STATS.drone.active,
      ENEMY_STATS.drone.recover,
      ENEMY_STATS.drone.cooldown,
    ]).toEqual([18, 1, 20, 70]);
    expect(BOSS_ATTACKS.map((a) => [a.windup, a.active, a.recover])).toEqual([
      [40, 4, 40],
      [34, 21, 36],
      [50, 1, 30],
    ]);
  });

  test('Every strike is telegraphed: a telegraph precedes the strike by at least 18 steps', () => {
    const cases: [EnemyKind, number, number][] = [
      ['standin', 1.5, 20],
      ['runner', 1.5, 30],
      ['enforcer', 1.5, 36],
      ['drone', 5, 18],
      // Heretic: the telegraph covers the full time to impact (wind-up plus 40 flight steps).
      ['heretic', 6, 64],
    ];
    for (const [kind, d, steps] of cases) {
      const sim = refSim();
      invulnerable(sim);
      placePlayer(sim, 12, 12 + d);
      const e = spawn(sim, kind, 12, 12, { awake: true });
      const { states, logs } = track(sim, e, 80);
      const tele = ofType(logs, 'telegraph')[0];
      expect(tele, kind).toBeDefined();
      expect(tele?.ev.steps, kind).toBe(steps);
      const i0 = states.indexOf('windup');
      const i1 = states.findIndex((s, i) => i > i0 && s !== 'windup');
      expect(i1 - i0, kind).toBeGreaterThanOrEqual(18);
    }
  });

  test('Stagger cancels the strike: a staggered wind-up does not strike and returns to chase after 12 steps', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13.5);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    run(sim, idle(), 6);
    expect(enemyOf(e).state).toBe('windup');
    hit(sim, e, 1, { stagger: 100 });
    expect(enemyOf(e).state).toBe('stagger');
    const t0 = tick(sim);
    const { states, logs } = track(sim, e, 60);
    expect(states[10]).toBe('stagger');
    expect(states[11]).toBe('chase');
    // The next blow is a new strike with a marker of its own.
    const [again] = ofType(logs, 'telegraph');
    const hits = playerHits(logs);
    expect(must(again).tick).toBeGreaterThan(t0 + 11);
    for (const { tick: at } of hits)
      expect(at).toBeGreaterThanOrEqual(must(again).tick + must(again).ev.steps);
  });

  test('Cooldown spaces attacks: telegraphs of a stand-in come at least 80 steps apart', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 13);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    const { logs } = track(sim, e, 400);
    const ticks = ofType(logs, 'telegraph').map((t) => t.tick);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < ticks.length; i++) {
      expect((ticks[i] as number) - (ticks[i - 1] as number)).toBeGreaterThanOrEqual(80);
    }
  });

  test('Dead player calms the room: every awake enemy is idle within one step', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const es = [
      spawn(sim, 'standin', 4, 4, { awake: true }),
      spawn(sim, 'runner', 20, 4, { awake: true }),
      spawn(sim, 'heretic', 4, 20, { awake: true }),
    ];
    run(sim, idle(), 5);
    playerDies(sim);
    step(sim, idle());
    for (const e of es) expect(enemyOf(e).state).toBe('idle');
  });

  test('Frozen is not hit-stunned twice: a frozen enemy stays frozen for the rest of its 108 steps', () => {
    const sim = refSim();
    placePlayer(sim, 2, 22);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    e.set(Enemy, { ...enemyOf(e), state: 'frozen', stateSteps: 0 });
    run(sim, idle(), 50);
    hit(sim, e, 1, { stagger: 100 });
    expect(enemyOf(e).state).toBe('frozen');
    expect(enemyOf(e).stagger).toBe(0);
    run(sim, idle(), 57);
    expect(enemyOf(e).state).toBe('frozen');
    run(sim, idle(), 1);
    expect(enemyOf(e).state).toBe('chase');
  });
});

describe('Stand-in', () => {
  test('Reference values: telegraph arc, reach and timeline of the swing', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 13.2);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    const { states, logs } = track(sim, e, 50);
    const tele = ofType(logs, 'telegraph')[0];
    expect(tele?.ev.arc).toBeCloseTo(90 * DEG, 6);
    expect(tele?.ev.range).toBeCloseTo(1.6, 6);
    expect(tele?.ev.steps).toBe(20);
    const k0 = states.indexOf('windup');
    const k1 = states.indexOf('strike');
    const k2 = states.indexOf('recover');
    const k3 = states.findIndex((s, i) => i > k2 && s === 'chase');
    expect(k1 - k0).toBe(20);
    expect(k2 - k0).toBe(22);
    expect(k3 - k0).toBe(40);
  });

  test('Swing hits inside the arc: the player takes 8.0 at armour 0 and is pushed 0.3 m', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13.5);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    let before = { hp: hpOf(player(sim)), pos: { ...playerPos(sim) } };
    let found = false;
    for (let i = 0; i < 40 && !found; i++) {
      before = { hp: hpOf(player(sim)), pos: { ...playerPos(sim) } };
      step(sim, idle());
      if (hpOf(player(sim)) < before.hp) {
        found = true;
        expect(before.hp - hpOf(player(sim))).toBeCloseTo(8.0, 5);
        const pushed = dist(playerPos(sim), before.pos);
        expect(pushed).toBeCloseTo(0.3, 2);
        expect(dist(playerPos(sim), posOf(e))).toBeGreaterThan(dist(before.pos, posOf(e)));
      }
    }
    expect(found).toBe(true);
  });

  test('Swing misses behind: no damage when the player leaves the arc during the wind-up', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13);
    spawn(sim, 'standin', 12, 12, { awake: true });
    run(sim, idle(), 1);
    placePlayer(sim, 14, 12);
    const during = run(sim, idle(), 25);
    expect(playerHits(during)).toHaveLength(0);
  });

  test('Wind-up length: the strike happens at telegraph tick plus 20', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 13.2);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    const { states, logs } = track(sim, e, 30);
    const T = ofType(logs, 'telegraph')[0]?.tick as number;
    const strikeIdx = states.indexOf('strike');
    const strikeTick = tick(sim) - (states.length - 1 - strikeIdx);
    expect(strikeTick - T).toBe(20);
  });

  test('Crowd at a door: after 300 steps no two of eight stand-ins overlap by more than 20 percent of the smaller radius', () => {
    const sim = refSim();
    invulnerable(sim);
    // A wall across x = 12 with a 2 m door centred on z = 12.
    expect(carveWall(sim, (x, z) => Math.abs(x - 12) < 0.6 && Math.abs(z - 12) > 1.0)).toBeGreaterThan(0);
    placePlayer(sim, 6, 12);
    const es: Entity[] = [];
    for (let i = 0; i < 8; i++)
      es.push(spawn(sim, 'standin', 17 + (i % 2) * 0.9, 9 + i * 0.9, { awake: true }));
    run(sim, idle(), 300);
    for (let i = 0; i < es.length; i++) {
      for (let j = i + 1; j < es.length; j++) {
        const a = posOf(es[i] as Entity);
        const b = posOf(es[j] as Entity);
        const overlap = ENEMY_STATS.standin.radius * 2 - dist(a, b);
        expect(overlap).toBeLessThanOrEqual(0.2 * ENEMY_STATS.standin.radius + 1e-9);
      }
    }
  });
});

describe('Runner', () => {
  test('Reference values: speed, lunge speed, damage and recovery', () => {
    const S = ENEMY_STATS.runner;
    expect(S.speed).toBe(5.4);
    expect(S.speed / 60).toBeCloseTo(0.09, 5);
    expect((ENEMY.lungeDistance / S.active) * 60).toBeCloseTo(25.5, 5);
    expect(enemyDamage('runner', 1, false)).toBeCloseTo(9.0, 5);
    expect(S.knockback).toBe(0.5);
    expect(S.active).toBe(8);
    expect([S.recover, S.cooldown]).toEqual([24, 50]);
  });

  test('Lunge hits once: a runner lunging through the player damages it exactly once', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13);
    spawn(sim, 'runner', 12, 12, { awake: true });
    const logs = run(sim, idle(), 40);
    expect(playerHits(logs)).toHaveLength(1);
    expect(ofType(logs, 'hit').filter((h) => h.ev.player)[0]?.ev.amount).toBeCloseTo(9.0, 5);
  });

  test('Dodging the lunge: no damage, and the runner ends its lunge up to 3.4 m beyond its start', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 13);
    const e = spawn(sim, 'runner', 12, 12, { awake: true });
    const { states, logs } = track(sim, e, 40);
    expect(playerHits(logs)).toHaveLength(0);
    const k1 = states.indexOf('strike');
    expect(k1).toBeGreaterThanOrEqual(0);
    // Runner displacement after the lunge: from its position at the strike start to recovery.
    const k2 = states.indexOf('recover');
    expect(k2).toBeGreaterThan(k1);
    expect(Math.hypot(posOf(e).x - 12, posOf(e).z - 12)).toBeLessThanOrEqual(3.4 + 0.05);
  });

  test('Runner flanks: at 8 m the heading differs from the straight line by about 0.5 rad', () => {
    // Spec: a runner farther than 4 m offsets its approach by 0.5 rad to one fixed side.
    const sim = refSim();
    placePlayer(sim, 12, 20);
    const e = spawn(sim, 'runner', 12, 12, { awake: true });
    run(sim, idle(), 30);
    const v = must(e.get(Velocity));
    const heading = Math.atan2(v.x, v.z);
    const straight = Math.atan2(0, 8);
    expect(Math.abs(heading - straight)).toBeGreaterThanOrEqual(0.4);
    expect(Math.abs(heading - straight)).toBeLessThanOrEqual(0.6);
  });

  test('Backs away: in recovery the runner moves away from the player at up to 3.2 m/s', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 15);
    const e = spawn(sim, 'runner', 12, 12, { awake: true });
    e.set(Enemy, { ...enemyOf(e), state: 'recover', stateSteps: 0 });
    run(sim, idle(), 3);
    const d0 = dist(posOf(e), playerPos(sim));
    run(sim, idle(), 10);
    expect(dist(posOf(e), playerPos(sim))).toBeGreaterThan(d0);
    expect(enemyOf(e).state).toBe('recover');
    expect(enemyOf(e).speed).toBeLessThanOrEqual(3.25);
    expect(enemyOf(e).speed).toBeGreaterThan(3.0);
  });
});

describe('Enforcer', () => {
  test('Reference values: wind-up, slam offset and radius, damage, recover and cooldown', () => {
    expect(ENEMY_STATS.enforcer.windup).toBe(36);
    expect(ENEMY.slamOffset).toBe(1.6);
    expect(ENEMY_STATS.enforcer.reach + 0.4).toBeCloseTo(3.0, 6);
    expect(enemyDamage('enforcer', 1, false)).toBeCloseTo(26, 6);
    expect(enemyDamage('enforcer', 3, true)).toBeCloseTo(45.136, 3);
    expect([ENEMY_STATS.enforcer.recover, ENEMY_STATS.enforcer.cooldown]).toEqual([30, 60]);
  });

  test('Time to kill with a level 1 halberd finisher: four hits without crit', () => {
    // Four hits of 32 raw damage: 28 each after the enforcer's armour 4, so three hits leave it alive.
    const sim = refSim();
    const e = spawn(sim, 'enforcer', 12, 12, { awake: true });
    hit(sim, e, 32);
    hit(sim, e, 32);
    hit(sim, e, 32);
    expect(hpOf(e)).toBeGreaterThan(0);
    hit(sim, e, 32);
    expect(e.has(Enemy)).toBe(false);
  });

  /** Player at `dist` from the slam centre when the slam lands. Returns the player hits. */
  function slamHits(dist: number): number {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13.2);
    spawn(sim, 'enforcer', 12, 12, { awake: true });
    run(sim, idle(), 1);
    placePlayer(sim, 12, 13.6 + dist);
    return playerHits(run(sim, idle(), 40)).length;
  }

  test('Slam is a circle: the player takes damage at 2.9 m from the slam centre and none at 3.1 m', () => {
    expect(slamHits(2.9)).toBe(1);
    expect(slamHits(3.1)).toBe(0);
  });

  test('Slam throws far: the player is moved 3.0 m directly away from the slam centre', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 14.6);
    spawn(sim, 'enforcer', 12, 12, { awake: true });
    let found = false;
    for (let i = 0; i < 60 && !found; i++) {
      const hp0 = hpOf(player(sim));
      const p0 = { ...playerPos(sim) };
      step(sim, idle());
      if (hpOf(player(sim)) < hp0) {
        found = true;
        const p1 = playerPos(sim);
        expect(dist(p1, { x: 12, z: 13.6 })).toBeCloseTo(4.0, 1);
        expect(p1.z - p0.z).toBeCloseTo(3.0, 1);
      }
    }
    expect(found).toBe(true);
  });

  test('Slam centre is fixed: the player who runs behind the enforcer during the wind-up is missed', () => {
    const sim = refSim();
    clearArmor(sim);
    placePlayer(sim, 12, 13.2);
    spawn(sim, 'enforcer', 12, 12, { awake: true });
    run(sim, idle(), 1);
    placePlayer(sim, 12, 10.0);
    expect(playerHits(run(sim, idle(), 40))).toHaveLength(0);
  });

  test('Slow body is outrun: the enforcer at 2.2 m/s falls 4 m behind per second of a 6.2 m/s walker', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 20, 12);
    const e = spawn(sim, 'enforcer', 2, 12, { awake: true });
    const speed = measureSpeed(sim, e, 60, 60);
    expect(speed).toBeCloseTo(2.2, 1);
    expect(6.2 - speed).toBeCloseTo(4.0, 1);
  });
});

describe('Heretic', () => {
  test('Reference values: wind-up, flight, pool, damage, keep band and cooldown', () => {
    const S = ENEMY_STATS.heretic;
    expect([S.windup, ENEMY.canisterSteps]).toEqual([24, 40]);
    expect(ENEMY.canisterPool).toBe(2);
    expect(enemyDamage('heretic', 1, false)).toBeCloseTo(10, 6);
    expect([S.keepMin, S.keepMax]).toEqual([7, 10]);
    expect(S.cooldown).toBe(90);
    // The telegraph covers the full time to impact.
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 18);
    const e = spawn(sim, 'heretic', 12, 12, { awake: true });
    const { logs } = track(sim, e, 2);
    const tele = ofType(logs, 'telegraph')[0];
    expect(tele?.ev.steps).toBe(64);
    expect(tele?.ev.range).toBeCloseTo(2.0, 6);
  });

  test('Throw is dodgeable by walking: the canister lands without damage and the pool stays', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 18);
    spawn(sim, 'heretic', 12, 12, { awake: true });
    run(sim, idle(), 1);
    placePlayer(sim, 12, 21);
    const logs = run(sim, idle(), 70);
    expect(playerHits(logs)).toHaveLength(0);
    expect(paintAt(sim, 12, 18)).toBe(Paint.OCHRE);
  });

  test('Pool slows: an enemy or the player in the ochre pool moves at 0.6 times normal speed', () => {
    // Enemy: a stand-in in the pool against one on open floor.
    const inPool = refSim();
    invulnerable(inPool);
    placePlayer(inPool, 12, 22);
    splatBlob(inPool, 12, 12, 3, Paint.OCHRE);
    const slowE = spawn(inPool, 'standin', 12, 12, { awake: true });
    const fast = refSim();
    invulnerable(fast);
    placePlayer(fast, 12, 22);
    const freeE = spawn(fast, 'standin', 12, 12, { awake: true });
    const slowSpeed = measureSpeed(inPool, slowE, 15, 30);
    const freeSpeed = measureSpeed(fast, freeE, 15, 30);
    expect(slowSpeed / freeSpeed).toBeCloseTo(0.6, 1);
    // Player: walks +z inside a pool against the same walk on open floor.
    const pa = refSim();
    splatBlob(pa, 12, 12, 6, Paint.OCHRE);
    placePlayer(pa, 12, 12);
    const pb = refSim();
    placePlayer(pb, 12, 12);
    const walk = actions({ moveZ: 1 });
    run(pa, walk, 10);
    run(pb, walk, 10);
    const za = playerPos(pa).z;
    const zb = playerPos(pb).z;
    run(pa, walk, 20);
    run(pb, walk, 20);
    expect((playerPos(pa).z - za) / (playerPos(pb).z - zb)).toBeCloseTo(0.6, 1);
  });

  test('Keeps distance: the heretic backs away until it is at least 7 m away', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 17);
    const e = spawn(sim, 'heretic', 12, 12, { awake: true });
    let reached = false;
    for (let i = 0; i < 200 && !reached; i++) {
      step(sim, idle());
      if (dist(posOf(e), playerPos(sim)) >= 6.95) reached = true;
    }
    expect(reached).toBe(true);
  });

  test('Aim is fixed at the start: the canister lands where the player stood when the wind-up began', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 18);
    spawn(sim, 'heretic', 12, 12, { awake: true });
    run(sim, idle(), 1);
    placePlayer(sim, 18, 18);
    const logs = run(sim, idle(), 70);
    const splat = ofType(logs, 'splat').find((s) => s.ev.paint === Paint.OCHRE);
    expect(splat).toBeDefined();
    expect(dist({ x: splat?.ev.x ?? 0, z: splat?.ev.z ?? 0 }, { x: 12, z: 18 })).toBeLessThan(0.5);
    expect(paintAt(sim, 18, 18)).not.toBe(Paint.OCHRE);
  });
});

describe('Drone', () => {
  test('Reference values: health, damage, zap speed, range, radius and cooldown', () => {
    expect(ENEMY_STATS.drone.hp).toBe(10);
    expect(enemyDamage('drone', 1, false)).toBeCloseTo(6, 6);
    expect(ENEMY_STATS.drone.knockback).toBe(0.2);
    expect(ENEMY.zapSpeed).toBe(14);
    expect(ENEMY_STATS.drone.reach).toBe(9);
    expect(ENEMY_STATS.drone.cooldown).toBe(70);
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 20);
    spawn(sim, 'drone', 12, 12, { awake: true });
    let zapRadius = Number.NaN;
    let zapSpeed = Number.NaN;
    for (let i = 0; i < 60 && Number.isNaN(zapRadius); i++) {
      step(sim, idle());
      for (const p of sim.world.query(Projectile, Velocity)) {
        const v = must(p.get(Velocity));
        zapRadius = must(p.get(Projectile)).radius;
        zapSpeed = Math.hypot(v.x, v.z);
      }
    }
    expect(zapRadius).toBeCloseTo(0.25, 6);
    expect(zapSpeed).toBeCloseTo(14, 6);
  });

  test('One hit kills: a level 1 drone hit by a starter halberd attack dies (24 is more than 10)', () => {
    const sim = refSim();
    const e = spawn(sim, 'drone', 12, 12, { awake: true });
    hit(sim, e, 24);
    expect(sim.events.some((ev) => ev.type === 'death' && ev.kind === 'drone')).toBe(true);
    expect(e.has(Corpse)).toBe(true);
  });

  test('Zap passes through iframes: no damage and the zap continues past the player', () => {
    const run1 = (iframes: boolean) => {
      const sim = refSim();
      clearArmor(sim);
      placePlayer(sim, 12, 20);
      if (iframes) invulnerable(sim);
      spawn(sim, 'drone', 12, 12, { awake: true });
      let maxZ = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < 120; i++) {
        step(sim, idle());
        for (const p of sim.world.query(Projectile, Position)) {
          if (must(p.get(Projectile)).fromPlayer) continue;
          maxZ = Math.max(maxZ, must(p.get(Position)).z);
        }
      }
      return { damage: 100 - hpOf(player(sim)), maxZ };
    };
    const shielded = run1(true);
    expect(shielded.damage).toBe(0);
    expect(shielded.maxZ).toBeGreaterThan(20.5);
    // Control: without iframes the same zap hits and stops at the player.
    const open = run1(false);
    expect(open.damage).toBeCloseTo(6, 5);
  });

  // Scenario: Flyer
  test('Ignores ochre: a drone flying over ochre paint keeps its speed', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 22, 12);
    splatBlob(sim, 2, 2, 3, Paint.OCHRE);
    const over = spawn(sim, 'drone', 2, 2, { awake: true });
    const clear = spawn(sim, 'drone', 2, 20, { awake: true });
    run(sim, idle(), 30);
    const vOver = measureSpeed(sim, over, 0, 20);
    const vClear = measureSpeed(sim, clear, 0, 20);
    expect(Math.abs(vOver - vClear)).toBeLessThan(0.05);
    expect(vOver).toBeCloseTo(ENEMY_STATS.drone.speed, 1);
  });

  test('Range check: the drone closes in before it telegraphs when the player is 9.5 m away', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 20.5);
    const e = spawn(sim, 'drone', 12, 11, { awake: true });
    expect(dist(posOf(e), playerPos(sim))).toBeCloseTo(9.5, 6);
    let telegraphDist = Number.NaN;
    for (let i = 0; i < 200 && Number.isNaN(telegraphDist); i++) {
      step(sim, idle());
      if (sim.events.some((ev) => ev.type === 'telegraph')) telegraphDist = dist(posOf(e), playerPos(sim));
    }
    expect(Number.isNaN(telegraphDist)).toBe(false);
    expect(telegraphDist).toBeLessThanOrEqual(9.0);
  });
});

describe('Understudy', () => {
  test('Reference values: boss stats, attack table, summon and leash values', () => {
    const S = ENEMY_STATS.understudy;
    expect([S.hp, S.damage, S.armor, S.knockback, S.radius]).toEqual([1400, 30, 6, 2.5, 1.1]);
    expect(S.arc).toBeCloseTo(200 * DEG, 6);
    expect(S.reach).toBe(4);
    expect(ENEMY.leash).toBe(14);
    expect(ENEMY.leashPause).toBe(90);
    expect(ENEMY.bossSummonAt).toEqual([0.6, 0.3]);
    expect(ENEMY.bossSummonCount).toBe(4);
    expect(ENEMY.bossSummonRadius).toBe(3);
    expect(ENEMY.bossSlamStart + ENEMY.bossSlamSpacing).toBeCloseTo(4.4, 6);
    expect(enemyMaxHp('understudy', 3, true)).toBe(4514);
    expect(enemyDamage('understudy', 3, true)).toBeCloseTo(52.1, 1);
  });

  test('First attack is the slam: three telegraphs with steps 34, 44 and 54', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 15);
    spawn(sim, 'understudy', 12, 12, { awake: true });
    const logs = run(sim, idle(), 5);
    const tele = ofType(logs, 'telegraph');
    expect(tele.map((t) => t.ev.steps)).toEqual([34, 44, 54]);
  });

  test('Summons at sixty percent: the next attack is a summon of four awake stand-ins with a bark', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 17);
    const boss = spawn(sim, 'understudy', 12, 12, { awake: true });
    const h = must(boss.get(Health));
    boss.set(Health, { hp: 0.6 * h.max, max: h.max });
    const logs = run(sim, idle(), 400);
    const bark = ofType(logs, 'bark').find((b) => b.ev.line === 'Over here, all of you.');
    expect(bark).toBeDefined();
    expect(ofType(logs, 'telegraph').find((t) => t.ev.steps === 50)).toBeDefined();
    const standins = [...sim.world.query(Enemy)].filter((x) => enemyOf(x).kind === 'standin');
    expect(standins).toHaveLength(4);
    expect(standins.every((x) => enemyOf(x).awake)).toBe(true);
  });

  test('Second summon: a second summon follows at 30 percent and no third summon happens', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 17);
    const boss = spawn(sim, 'understudy', 12, 12, { awake: true });
    const setHp = (r: number) => {
      const h = must(boss.get(Health));
      boss.set(Health, { hp: r * h.max, max: h.max });
    };
    const summonBarks = (logs: Logged[]) =>
      ofType(logs, 'bark').filter((b) => b.ev.line === 'Over here, all of you.');
    setHp(0.6);
    const first = run(sim, idle(), 400);
    expect(summonBarks(first)).toHaveLength(1);
    setHp(0.3);
    const second = run(sim, idle(), 400);
    expect(summonBarks(second)).toHaveLength(1);
    const later = run(sim, idle(), 400);
    expect(summonBarks(later)).toHaveLength(0);
    const standins = [...sim.world.query(Enemy)].filter((x) => enemyOf(x).kind === 'standin');
    expect(standins).toHaveLength(8);
  });

  test('Leash pause: beyond 14 m after being closer the boss idles for 90 steps with the bark', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 8, 12);
    const boss = spawn(sim, 'understudy', 3, 12, { awake: true });
    run(sim, idle(), 3);
    placePlayer(sim, 20, 12);
    const { states, logs } = track(sim, boss, 95);
    expect(ofType(logs, 'bark').some((b) => b.ev.line === 'Lost him. Going back to my spot.')).toBe(true);
    expect(states.slice(0, 90).every((s) => s === 'idle')).toBe(true);
    expect(states[90]).toBe('chase');
  });

  test('Freeze Dodge Cue does nothing: the boss striking into iframes is not frozen', () => {
    const sim = refSim();
    socketMissedMark(sim);
    expect(sim.p.effects.has('missed_mark')).toBe(true);
    invulnerable(sim);
    placePlayer(sim, 12, 15);
    const boss = spawn(sim, 'understudy', 12, 12, { awake: true });
    const { states, logs } = track(sim, boss, 300);
    expect(states).toContain('windup');
    expect(states).toContain('strike');
    expect(states).not.toContain('frozen');
    expect(ofType(logs, 'bark').some((b) => b.ev.line === 'Sorry. Sorry. Restarting the cycle.')).toBe(false);
  });

  // Control for the boss test above.
  test('Freeze Dodge Cue does nothing: control, a stand-in struck into iframes is frozen', () => {
    const control = refSim();
    socketMissedMark(control);
    invulnerable(control);
    placePlayer(control, 12, 13);
    const standin = spawn(control, 'standin', 12, 12, { awake: true });
    const c = track(control, standin, 60);
    expect(c.states).toContain('frozen');
  });
});

describe('Packs sleep and wake together', () => {
  test('Pack wakes together: one wake event with the pack count and every member awake', () => {
    const sim = refSim();
    placePlayer(sim, 9, 12);
    const members = [
      spawn(sim, 'standin', 16, 12, { pack: 1 }),
      spawn(sim, 'standin', 16.5, 12, { pack: 1 }),
      spawn(sim, 'standin', 16, 12.5, { pack: 1 }),
    ];
    const logs = run(sim, idle(), 1);
    expect(members.every((m) => enemyOf(m).awake)).toBe(true);
    const wakes = ofType(logs, 'wake');
    expect(wakes).toHaveLength(1);
    expect(wakes[0]?.ev.count).toBe(3);
    expect(wakes[0]?.ev.pack).toBe(1);
  });

  test('Walls hide the pack: a pack 5 m away behind a solid wall stays asleep', () => {
    const sim = refSim();
    expect(carveWall(sim, (x) => x > 9 && x < 11)).toBeGreaterThan(0);
    placePlayer(sim, 7, 12);
    const members = [
      spawn(sim, 'standin', 12, 12, { pack: 2 }),
      spawn(sim, 'standin', 12.5, 12, { pack: 2 }),
    ];
    run(sim, idle(), 20);
    expect(members.some((m) => enemyOf(m).awake)).toBe(false);
  });

  test('Damage wakes: a pellet hitting a sleeping enemy beyond 9 m wakes the whole pack', () => {
    const sim = refSim();
    placePlayer(sim, 2, 2);
    const members = [spawn(sim, 'standin', 20, 12, { pack: 3 }), spawn(sim, 'standin', 20, 13, { pack: 3 })];
    run(sim, idle(), 1);
    expect(members.every((m) => !enemyOf(m).awake)).toBe(true);
    expect(dist(posOf(members[0] as Entity), playerPos(sim))).toBeGreaterThan(9);
    hit(sim, members[0] as Entity, 1);
    expect(members.every((m) => enemyOf(m).awake)).toBe(true);
  });

  /** Share of trials in which a neighbouring pack wakes with the waking pack. */
  function followRate(scout: boolean, gap: number, trials: number): { rate: number; maxPacks: number } {
    const sim = refSim();
    placePlayer(sim, 1, 1);
    spawn(sim, 'standin', 6, 12, { pack: 1 });
    if (scout) spawn(sim, 'runner', 6.5, 12, { pack: 1 });
    spawn(sim, 'standin', 6 + gap, 12, { pack: 2 });
    let woke = 0;
    let maxPacks = 0;
    for (let t = 0; t < trials; t++) {
      resetSleepers(sim);
      wakePack(sim, 1);
      const packsAwake = new Set<number>();
      for (const e of sim.world.query(Enemy)) if (enemyOf(e).awake) packsAwake.add(enemyOf(e).pack);
      packsAwake.delete(1);
      if (packsAwake.has(2)) woke++;
      maxPacks = Math.max(maxPacks, packsAwake.size);
    }
    return { rate: woke / trials, maxPacks };
  }

  test('Neighbouring packs may follow: 0.42 probability within 10.5 m and at most two packs per wake', () => {
    const r = followRate(false, 10, 2000);
    expect(r.rate).toBeGreaterThan(0.38);
    expect(r.rate).toBeLessThan(0.46);
    const sim = refSim();
    placePlayer(sim, 1, 1);
    spawn(sim, 'standin', 6, 12, { pack: 1 });
    for (let p = 2; p <= 6; p++) spawn(sim, 'standin', 12 + (p - 2) * 0.5, 12 + (p - 2) * 0.5, { pack: p });
    let maxPacks = 0;
    for (let t = 0; t < 500; t++) {
      resetSleepers(sim);
      wakePack(sim, 1);
      const awakePacks = new Set<number>();
      for (const e of sim.world.query(Enemy)) if (enemyOf(e).awake) awakePacks.add(enemyOf(e).pack);
      awakePacks.delete(1);
      maxPacks = Math.max(maxPacks, awakePacks.size);
    }
    expect(maxPacks).toBeLessThanOrEqual(2);
    expect(maxPacks).toBe(2);
    expect(r.maxPacks).toBeLessThanOrEqual(2);
  });

  test('Neighbouring packs may follow: 0.58 with a scout (runner or drone) at 13.5 m, and no cascade', () => {
    const r = followRate(true, 12.5, 2000);
    expect(r.rate).toBeGreaterThan(0.54);
    expect(r.rate).toBeLessThan(0.62);
    // Cascade: pack 3 is within 10.5 m of pack 2 but beyond 10.5 m of pack 1, so only a cascade wakes it.
    const sim = refSim();
    placePlayer(sim, 1, 1);
    spawn(sim, 'standin', 2, 12, { pack: 1 });
    spawn(sim, 'standin', 12, 12, { pack: 2 });
    spawn(sim, 'standin', 21, 12, { pack: 3 });
    let cascaded = false;
    for (let t = 0; t < 500; t++) {
      resetSleepers(sim);
      wakePack(sim, 1);
      if (sim.world.query(Enemy).some((e) => enemyOf(e).pack === 3 && enemyOf(e).awake)) cascaded = true;
    }
    expect(cascaded).toBe(false);
  });

  test('Start is clear: no spawn lies within 8 m of the start point', () => {
    const scenes = [
      ['tenement', 0],
      ['stacks', 1],
    ] as const;
    let spawns = 0;
    for (const [scene, depth] of scenes) {
      for (const seed of [1, 2, 3, 4]) {
        const sim = makeSim({ seed, scene, depth });
        const p = playerPos(sim);
        for (const e of sim.world.query(Enemy, Position)) {
          spawns++;
          expect(dist(posOf(e), p), `${scene} seed ${seed}`).toBeGreaterThanOrEqual(8);
        }
      }
    }
    expect(spawns).toBeGreaterThan(0);
  });
});

describe('Elites', () => {
  test('Reference values: promotion chance by Friction, a pack of six, and elite multipliers', () => {
    expect(elitePromotionChance(0)).toBeCloseTo(0, 6);
    expect(elitePromotionChance(20)).toBeCloseTo(0.05, 6);
    expect(elitePromotionChance(50)).toBeCloseTo(0.125, 6);
    expect(elitePromotionChance(100)).toBeCloseTo(0.25, 6);
    expect(6 * elitePromotionChance(100)).toBeCloseTo(1.5, 6);
    expect(ENEMY.eliteHp).toBe(2.6);
    expect(ENEMY.eliteDamage).toBe(1.4);
    expect(ENEMY.eliteRadius).toBe(1.2);
    expect(ELITE_SCRIP_MULT).toBe(2.5);
  });

  test('No Friction no promotion: 1000 packs of 5 waking at Friction 0 produce no elite', () => {
    const sim = refSim();
    placePlayer(sim, 1, 1);
    const r = must(sim.world.get(Run));
    sim.world.set(Run, { ...r, friction: 0 });
    for (let p = 1; p <= 1000; p++) {
      const x = 0.5 + ((p - 1) % 32) * 0.7;
      const z = 0.5 + Math.floor((p - 1) / 32) * 0.7;
      for (let k = 0; k < 5; k++) spawn(sim, 'standin', x, z, { pack: p });
    }
    for (let p = 1; p <= 1000; p++) wakePack(sim, p);
    const enemies = [...sim.world.query(Enemy)];
    expect(enemies.filter((e) => enemyOf(e).elite)).toHaveLength(0);
    expect(enemies.filter((e) => enemyOf(e).awake).length).toBeGreaterThan(4900);
  }, 120_000);

  test('Promotion at Friction 100: about 1000 of 4000 waking non-elite enemies become elite', () => {
    const sim = refSim();
    placePlayer(sim, 1, 1);
    const r = must(sim.world.get(Run));
    sim.world.set(Run, { ...r, friction: 100 });
    for (let p = 1; p <= 1000; p++) {
      const x = 1 + ((p * 7) % 22);
      const z = 1 + ((p * 13) % 22);
      for (let k = 0; k < 4; k++) spawn(sim, 'standin', x + k * 0.01, z, { pack: p });
    }
    for (let p = 1; p <= 1000; p++) wakePack(sim, p);
    const elites = [...sim.world.query(Enemy)].filter((e) => enemyOf(e).elite).length;
    expect(elites).toBeGreaterThan(900);
    expect(elites).toBeLessThan(1100);
  }, 120_000);

  test('Promotion keeps the health share: a damaged enforcer at 55 of 110 becomes 143 of 286', () => {
    const sim = refSim();
    placePlayer(sim, 1, 1);
    const r = must(sim.world.get(Run));
    sim.world.set(Run, { ...r, friction: 100 });
    let checked = false;
    for (let p = 1; p <= 200 && !checked; p++) {
      const e = spawn(sim, 'enforcer', 1 + (p % 20), 1 + Math.floor(p / 20), { pack: 5000 + p });
      e.set(Health, { hp: 55, max: 110 });
      wakePack(sim, 5000 + p);
      const h = must(e.get(Health));
      if (enemyOf(e).elite) {
        expect(h.hp).toBe(143);
        expect(h.max).toBe(286);
        checked = true;
      }
    }
    expect(checked).toBe(true);
  });

  test('Elite drops: an elite that dies emits at least one item drop', () => {
    const sim = refSim();
    const e = spawn(sim, 'standin', 12, 12, { elite: true, awake: true });
    sim.events.length = 0;
    kill(sim, e);
    const drops = sim.events.filter((ev) => ev.type === 'drop');
    expect(drops.length).toBeGreaterThanOrEqual(1);
    expect(sim.events.some((ev) => ev.type === 'death' && ev.elite)).toBe(true);
  });

  test('Guards gate the exit: the exit opens when the last guard of the room dies', () => {
    const sim = refSim();
    const r0 = must(sim.world.get(Run));
    sim.world.set(Run, { ...r0, exitOpen: false });
    const a = spawn(sim, 'standin', 6, 6, { guard: true });
    const b = spawn(sim, 'standin', 18, 18, { guard: true });
    sim.events.length = 0;
    kill(sim, a);
    expect(sim.events.some((ev) => ev.type === 'exitOpen')).toBe(false);
    kill(sim, b);
    expect(sim.events.some((ev) => ev.type === 'exitOpen')).toBe(true);
    expect(must(sim.world.get(Run)).exitOpen).toBe(true);
  });
});

function kill(sim: SimInternal, e: Entity): number {
  return hit(sim, e, 1000);
}

describe('Crowding and separation', () => {
  test('No stacking: after 300 steps no two of 120 chasing enemies overlap by more than 20 percent', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 22);
    const es: Entity[] = [];
    for (let i = 0; i < 120; i++) {
      const col = i % 12;
      const rowN = Math.floor(i / 12);
      es.push(spawn(sim, 'standin', 2 + col * 1.8, 2 + rowN * 1.6, { awake: true }));
    }
    run(sim, idle(), 300);
    const pos = es.map((e) => posOf(e));
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        const overlap = 0.8 - dist(pos[i] as { x: number; z: number }, pos[j] as { x: number; z: number });
        expect(overlap).toBeLessThanOrEqual(0.2 * 0.4 + 1e-9);
      }
    }
  }, 60_000);

  test('No stacking keeps the crowd fighting: after 10 s at least a full ring of 120 chasers is within attack reach', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const es: Entity[] = [];
    for (let i = 0; i < 120; i++) {
      es.push(spawn(sim, 'standin', 2 + (i % 12) * 1.8, 2 + Math.floor(i / 12) * 1.6, { awake: true }));
    }
    const pr = must(player(sim).get(Body)).radius;
    const r = BASE.standin.radius;
    const reach = ENEMY_STATS.standin.engage + pr + r * 0.5;
    // Bodies that fit side by side on the ring where a striking stand-in holds (0.8 of its reach).
    const fit = Math.floor(Math.PI / Math.asin(r / (reach * 0.8)));
    const attacked = new Set<Entity>();
    for (let t = 0; t < 600; t++) {
      step(sim, idle());
      for (const e of es) if (enemyOf(e).state === 'windup') attacked.add(e);
    }
    const p = playerPos(sim);
    const inReach = es.filter((e) => dist(posOf(e), p) <= reach).length;
    expect(fit).toBe(12);
    expect(inReach).toBeGreaterThanOrEqual(fit);
    expect(attacked.size).toBeGreaterThanOrEqual(fit);
  }, 60_000);

  test('Big pushes small: an enforcer overlapping a stand-in by 0.3 m pushes the stand-in farther', () => {
    const sim = refSim();
    placePlayer(sim, 2, 22);
    const big = spawn(sim, 'enforcer', 12, 12, {});
    const small = spawn(sim, 'standin', 12.7, 12, {});
    const b0 = { ...posOf(big) };
    const s0 = { ...posOf(small) };
    run(sim, idle(), 1);
    expect(dist(posOf(small), s0)).toBeGreaterThan(dist(posOf(big), b0));
  });

  test('Player body blocks: a stand-in walking into the standing player stops at 0.8 m between centres', () => {
    const sim = refSim();
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const e = spawn(sim, 'standin', 12, 16, { awake: true });
    let minD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 150; i++) {
      step(sim, idle());
      minD = Math.min(minD, dist(posOf(e), playerPos(sim)));
    }
    expect(minD).toBeGreaterThanOrEqual(0.8 - 1e-6);
    expect(minD).toBeCloseTo(0.8, 1);
  });

  test('Dodge ghosts through: no enemy is pushed by the player body during the roll', () => {
    const rolling = refSim();
    const pr = must(player(rolling).get(Player));
    placePlayer(rolling, 12, 12);
    spawn(rolling, 'standin', 12.5, 12, {});
    const e1 = [...rolling.world.query(Enemy, Position)][0] as Entity;
    player(rolling).set(Player, { ...pr, state: 'dodge', stateSteps: 0, iframes: 12 });
    const before = { ...posOf(e1) };
    step(rolling, idle());
    expect(dist(posOf(e1), before)).toBeLessThan(1e-9);
    // Control: standing still, the same overlap pushes the stand-in away.
    const standing = refSim();
    placePlayer(standing, 12, 12);
    spawn(standing, 'standin', 12.5, 12, {});
    const e2 = [...standing.world.query(Enemy, Position)][0] as Entity;
    const b2 = { ...posOf(e2) };
    step(standing, idle());
    expect(dist(posOf(e2), b2)).toBeGreaterThan(0.01);
  });
});

describe('Death, corpse and foam', () => {
  test('Reference values: kill paint radius by splatter stat and cells of a 2.0 m blob', () => {
    const sim = refSim();
    const radii = (splatter: number) => {
      sim.p.stats.splatterPct = splatter;
      const out: number[] = [];
      for (let i = 0; i < 40; i++) {
        sim.events.length = 0;
        const e = spawn(sim, 'standin', 1 + (i % 8) * 2.8, 1 + Math.floor(i / 8) * 4.5, {});
        kill(sim, e);
        const ev = sim.events.find((x) => x.type === 'splat' && x.paint === Paint.CRIMSON);
        if (ev && ev.type === 'splat') out.push(ev.radius);
      }
      return out;
    };
    const r0 = radii(0);
    expect(r0.length).toBe(40);
    expect(Math.min(...r0)).toBeGreaterThanOrEqual(1.5);
    expect(Math.max(...r0)).toBeLessThanOrEqual(2.5);
    const r10 = radii(10);
    expect(Math.min(...r10)).toBeGreaterThanOrEqual(1.65);
    expect(Math.max(...r10)).toBeLessThanOrEqual(2.75);
    const r60 = radii(60);
    expect(Math.min(...r60)).toBeGreaterThanOrEqual(2.4);
    expect(Math.max(...r60)).toBeLessThanOrEqual(4.0);
    sim.p.stats.splatterPct = 0;
    const fresh = refSim();
    const cells = splatBlob(fresh, 12, 12, 2.0, Paint.CRIMSON);
    expect(cells).toBeGreaterThanOrEqual(12);
    expect(cells).toBeLessThanOrEqual(13);
  });

  // Scenario: Corpse timer
  test('Corpse lasts five seconds: the foam event comes 300 steps after the death', () => {
    const sim = refSim();
    placePlayer(sim, 2, 22);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    const T = tick(sim);
    sim.events.length = 0;
    kill(sim, e);
    const logs = run(sim, idle(), 300);
    const foam = ofType(logs, 'foam');
    expect(foam).toHaveLength(1);
    expect((foam[0] as { tick: number }).tick - T).toBe(300);
    expect(sim.world.has(e)).toBe(false);
    expect(paintAt(sim, 12, 12)).toBe(Paint.FOAM);
  }, 60_000);

  // Scenario: Foam over paint
  test('Foam marks the cell: the corpse cell is foam once the corpse dissolves', () => {
    const sim = refSim();
    placePlayer(sim, 2, 22);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    kill(sim, e);
    expect(paintAt(sim, 12, 12)).toBe(Paint.CRIMSON);
    run(sim, idle(), 300);
    expect(paintAt(sim, 12, 12)).toBe(Paint.FOAM);
  });

  test('Paint stays: the cells painted at the kill are still set 600 steps later', () => {
    const sim = refSim();
    placePlayer(sim, 2, 22);
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    kill(sim, e);
    const corpseCell = worldToHex(12, 12, { col: 0, row: 0 });
    const ring: { x: number; z: number }[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      ring.push({ x: 12 + Math.sin(a) * 1.2, z: 12 + Math.cos(a) * 1.2 });
    }
    const painted = ring.filter((p) => {
      const c = worldToHex(p.x, p.z, { col: 0, row: 0 });
      return (
        (c.col !== corpseCell.col || c.row !== corpseCell.row) && paintAt(sim, p.x, p.z) === Paint.CRIMSON
      );
    });
    expect(painted.length).toBeGreaterThan(0);
    run(sim, idle(), 600);
    for (const p of painted) expect(paintAt(sim, p.x, p.z)).toBe(Paint.CRIMSON);
  });

  test('Death rolls loot and rating: a scrip drop, one more kill, and 10 energy', () => {
    const sim = refSim();
    const kills0 = must(sim.world.get(Run)).kills;
    const energy0 = sim.p.energyGain;
    const e = spawn(sim, 'standin', 12, 12, { awake: true });
    sim.events.length = 0;
    kill(sim, e);
    expect(sim.events.some((ev) => ev.type === 'drop' && ev.what === 'scrip')).toBe(true);
    expect(must(sim.world.get(Run)).kills - kills0).toBe(1);
    expect(sim.p.energyGain - energy0).toBe(10);
  });
});
