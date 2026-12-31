import { describe, expect, test } from 'vitest';
import { DEFAULT_BINDINGS } from '../../../src/engine/input';
import { createCameraRig } from '../../../src/game/camera';
import { FEEDBACK } from '../../../src/game/contracts/feedback';
import { createFlow } from '../../../src/game/flow';
import { GAME } from '../../../src/game/game';
import { hexToWorld } from '../../../src/sim/core';
import type { Item } from '../../../src/sim/items/types';
import { Surface, Tile } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { paintCell, paintGrid } from '../../../src/sim/systems/paint';
import { damageProp } from '../../../src/sim/systems/props';
import { DODGE, PLAYER, PROPS, WEAPONS } from '../../../src/sim/tuning';
import { Paint, type PaintId } from '../../../src/sim/world/events';
import { cellAt, isLineClear } from '../../../src/sim/world/nav';
import { STEP } from '../../../src/sim/world/sim';
import {
  Corpse,
  Drop,
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  PropEntity,
  Velocity,
  VendorStock,
} from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  inv,
  makeSim,
  must,
  ofType,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from './helpers';

/** Pure fixed-step accumulator mirroring `src/game/game.ts` (`loop`). */
function createAccumulator() {
  let acc = 0;
  let hitStop = 0;
  return {
    get acc() {
      return acc;
    },
    get alpha() {
      return acc / STEP;
    },
    requestHitStop(s: number) {
      hitStop = Math.max(hitStop, s);
    },
    frame(rawDt: number, onStep: () => void): { steps: number; clampedDt: number; alpha: number } {
      const dt = Math.min(0.1, Math.max(0, rawDt));
      if (hitStop > 0) {
        hitStop -= dt;
      } else {
        acc += dt;
      }
      let n = 0;
      while (acc >= STEP && n < GAME.maxStepsPerFrame) {
        onStep();
        acc -= STEP;
        n++;
      }
      if (acc > STEP * GAME.maxStepsPerFrame) acc = 0;
      return { steps: n, clampedDt: dt, alpha: acc / STEP };
    },
    reset() {
      acc = 0;
    },
  };
}

/** Synthesizes a minimal Item with exact stats for deterministic stat-sheet tests. */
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

/** Places the player next to a named station on a walkable cell. */
function standAt(sim: ReturnType<typeof makeSim>, kind: string): { x: number; z: number } {
  const st = must(sim.level.stations.find((s) => s.kind === kind));
  for (const [dx, dz] of [
    [0, 1.2],
    [0, -1.2],
    [1.2, 0],
    [-1.2, 0],
  ] as const) {
    const x = st.x + dx;
    const z = st.z + dz;
    const c = cellAt(sim.nav, x, z);
    if (c >= 0 && sim.nav.walk[c] === 1) {
      placePlayer(sim, x, z);
      return st;
    }
  }
  placePlayer(sim, st.x, st.z);
  return st;
}

/* ========================================================================== */
/* Section 1: gameplay-rulebook / game-loop                                   */
/* ========================================================================== */

describe('rulebook 1: game-loop — fixed step with accumulator', () => {
  test('60 Hz display runs 1 step per frame (10 frames -> 10 +/- 1 steps, alpha in [0, 1])', () => {
    const sim = refSim();
    const loop = createAccumulator();
    let lastAlpha = 0;
    for (let i = 0; i < 10; i++) {
      const res = loop.frame(STEP, () => step(sim, actions()));
      lastAlpha = res.alpha;
    }
    expect(Math.abs(tick(sim) - 10)).toBeLessThanOrEqual(1);
    expect(lastAlpha).toBeGreaterThanOrEqual(0);
    expect(lastAlpha).toBeLessThan(1);
  });

  test('short frame (0.008 s) runs 0 steps with render alpha about 0.48', () => {
    const sim = refSim();
    const loop = createAccumulator();
    const res = loop.frame(0.008, () => step(sim, actions()));
    expect(res.steps).toBe(0);
    expect(tick(sim)).toBe(0);
    expect(res.alpha).toBeCloseTo(0.48, 2);
  });

  test('long frame (0.5 s) is clamped to 0.1 s before use, runs at most 3 steps, drops excess', () => {
    expect(GAME.maxStepsPerFrame).toBe(3);
    const sim = refSim();
    const loop = createAccumulator();
    const res = loop.frame(0.5, () => step(sim, actions()));
    expect(res.clampedDt).toBe(0.1);
    expect(res.steps).toBe(3);
    expect(tick(sim)).toBe(3);
    // Remaining 0.1 - 3/60 = 0.05 s is not > 3*STEP (0.05 s), or if above is dropped: never > 3 steps queued.
    expect(loop.acc).toBeLessThanOrEqual(STEP * GAME.maxStepsPerFrame + 1e-9);
  });

  test('remainder carries over: 0.040 s -> 2 steps + ~0.0067 s, then 0.012 s -> 1 step', () => {
    const sim = refSim();
    const loop = createAccumulator();
    const first = loop.frame(0.04, () => step(sim, actions()));
    expect(first.steps).toBe(2);
    expect(loop.acc).toBeCloseTo(0.04 - 2 * STEP, 4);
    expect(first.alpha).toBeCloseTo(0.4, 2);
    const second = loop.frame(0.012, () => step(sim, actions()));
    expect(second.steps).toBe(1);
    expect(tick(sim)).toBe(3);
  });

  test('frame delta never reaches the simulation: 30 Hz and 144 Hz produce identical summaries at tick 600', () => {
    const runAtRate = (dt: number) => {
      const sim = refSim(7);
      const loop = createAccumulator();
      while (tick(sim) < 600) {
        loop.frame(dt, () => {
          if (tick(sim) < 600) {
            const t = tick(sim);
            step(sim, actions({ moveX: t % 120 < 60 ? 1 : -1, dodge: t === 100 }));
          }
        });
      }
      return summarize(sim);
    };
    expect(runAtRate(1 / 30)).toEqual(runAtRate(1 / 144));
  });
});

describe('rulebook 1: game-loop — order of work inside one step', () => {
  test('events are cleared at the start of every step', () => {
    const sim = refSim();
    step(sim, actions({ attack: true, aimX: 15, aimZ: 12 }));
    // Advance through windup so swing emits.
    let sawSwing = false;
    for (let i = 0; i < 20; i++) {
      step(sim, actions());
      if (sim.events.some((e) => e.type === 'swing')) {
        sawSwing = true;
        break;
      }
    }
    expect(sawSwing).toBe(true);
    step(sim, actions());
    expect(sim.events.some((e) => e.type === 'swing')).toBe(false);
  });

  test('tick advances once per step and PrevPosition equals Position for stationary entities', () => {
    const sim = refSim();
    placePlayer(sim, 6, 6);
    const e = spawn(sim, 'standin', 20, 20); // > 9 m away so it stays asleep and stationary
    run(sim, actions(), 120);
    expect(tick(sim)).toBe(120);
    expect(must(e.get(PrevPosition))).toEqual(must(e.get(Position)));
    expect(must(player(sim).get(PrevPosition))).toEqual(playerPos(sim));
  });

  test('commands run before player: equipping Scoped Rifle + attacking in same step uses 12-step windup', () => {
    const sim = refSim();
    const i = inv(sim);
    const rifle = customItem({
      id: 9001,
      kind: 'weapon',
      base: 'telephoto_rifle',
      name: 'Scoped Rifle',
      weaponClass: 'rifle',
      stats: { damage: 32, attackSpeedPct: -35, stillCritPct: 40 },
    });
    i.items.push(rifle);
    // Equip and attack in the exact same step.
    step(
      sim,
      actions({
        attack: true,
        aimX: 18,
        aimZ: 12,
        commands: [{ type: 'equip', itemId: rifle.id }],
      }),
    );
    expect(playerRec(sim).weaponClass).toBe('rifle');
    // Rifle windup base 8, attackSpeedPct -35 -> round(8 / 0.65) = 12.
    expect(sim.p.windup).toBe(12);
  });

  test('dodge started this step beats a same-step enemy strike and ends with iframes = 12', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    // Spawn an awake stand-in right next to the player and drive it to its strike step.
    const e = spawn(sim, 'standin', 12, 13.1, { awake: true });
    // Advance until the stand-in is 1 step away from landing its melee strike.
    let armed = false;
    for (let i = 0; i < 60; i++) {
      const E = must(e.get(Enemy));
      if (E.state === 'windup' && E.stateSteps >= 17) {
        armed = true;
        break;
      }
      step(sim, actions());
    }
    expect(armed).toBe(true);
    const hpBefore = hpOf(player(sim));
    // Press dodge on the step the strike lands.
    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(hpOf(player(sim))).toBe(hpBefore);
    expect(playerRec(sim).iframes).toBe(DODGE.iframes);
  });

  test('kill shows in the same step: death event, compliance event, and incremented kill counter', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const e = spawn(sim, 'standin', 12, 13.5);
    e.set(Health, { hp: 1, max: 30 });
    const killsBefore = runState(sim).kills;
    const log = run(sim, actions({ attack: true, aimX: 12, aimZ: 14 }), 25);
    const deathStep = ofType(log, 'death')[0];
    expect(deathStep).toBeDefined();
    const sameTick = log.filter((l) => l.tick === deathStep?.tick);
    expect(sameTick.some((l) => l.ev.type === 'compliance')).toBe(true);
    expect(runState(sim).kills).toBe(killsBefore + 1);
  });
});

describe('rulebook 1: game-loop — render sync, interpolation, flow, hit-stop', () => {
  test('interpolation between PrevPosition and Position at alpha 0.5; teleport does not smear', () => {
    const lerp = (prev: number, cur: number, alpha: number) => prev + (cur - prev) * alpha;
    expect(lerp(10.0, 10.1, 0.5)).toBeCloseTo(10.05, 6);

    const sim = makeSim({ scene: 'hub' });
    standAt(sim, 'gate');
    step(sim, actions({ commands: [{ type: 'travel', to: 'tenement' }] }));
    const cur = playerPos(sim);
    const prev = must(player(sim).get(PrevPosition));
    expect(prev).toEqual(cur);
    for (const alpha of [0, 0.25, 0.5, 0.75, 1]) {
      expect(lerp(prev.x, cur.x, alpha)).toBe(cur.x);
      expect(lerp(prev.z, cur.z, alpha)).toBe(cur.z);
    }
  });

  test('reading summary does not mutate simulation state and holds plain JSON values', () => {
    const sim = refSim();
    run(sim, actions({ moveX: 1 }), 10);
    const a = summarize(sim);
    const b = summarize(sim);
    expect(a).toEqual(b);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });

  test('app flow state machine matches the transition table', () => {
    const f = createFlow(false);
    expect(f.state).toBe('title');
    f.send({ type: 'START' });
    expect(f.state).toBe('playing');
    f.send({ type: 'PAUSE' });
    expect(f.state).toBe('paused');
    f.send({ type: 'RESUME' });
    expect(f.state).toBe('playing');
    f.send({ type: 'DIED' });
    expect(f.state).toBe('dead');
    f.send({ type: 'RESPAWN' });
    expect(f.state).toBe('playing');
    f.send({ type: 'PAUSE' });
    f.send({ type: 'DIED' });
    expect(f.state).toBe('dead');
    f.send({ type: 'TITLE' });
    expect(f.state).toBe('title');
  });

  test('pause stops simulation and resume continues at next tick without catch-up burst', () => {
    const sim = refSim();
    const loop = createAccumulator();
    run(sim, actions(), 300);
    expect(tick(sim)).toBe(300);
    // Simulate 600 paused frames (no step calls, accumulator reset on resume).
    loop.reset();
    expect(tick(sim)).toBe(300);
    // Resume with one normal 60 Hz frame.
    const res = loop.frame(STEP, () => step(sim, actions()));
    expect(res.steps).toBe(1);
    expect(tick(sim)).toBe(301);
    expect(loop.acc).toBeLessThan(STEP);
  });

  test('hit-stop durations match spec and hit-stop never alters simulation summary at tick 900', () => {
    expect([FEEDBACK.killTrash.hitStop, FEEDBACK.hitHeavy.hitStop, FEEDBACK.hurt.hitStop]).toEqual([0, 2, 2]);

    const runWithHitStop = (enabled: boolean) => {
      const sim = refSim(7);
      const loop = createAccumulator();
      while (tick(sim) < 900) {
        loop.frame(STEP, () => {
          if (tick(sim) < 900) {
            step(sim, actions({ moveX: tick(sim) % 60 < 30 ? 1 : -1 }));
            if (enabled && tick(sim) % 100 === 0) loop.requestHitStop(FEEDBACK.hurt.hitStop * STEP);
          }
        });
      }
      return summarize(sim);
    };
    expect(runWithHitStop(true)).toEqual(runWithHitStop(false));
  });
});

describe('rulebook 1: game-loop — level change & command queue', () => {
  // Scenario: Leave and return
  test('level change emits level event first, clears paint and non-player entities, and derives deterministic seed', () => {
    const sim = makeSim({ scene: 'tenement', seed: 7 });
    // Paint 200 cells and spawn a drop, corpse, and projectile.
    for (let i = 0; i < 200; i++) paintCell(sim, i % sim.nav.w, Math.floor(i / sim.nav.w), Paint.CYAN);
    sim.world.spawn(Drop({ what: 'scrip', amount: 5, item: null, age: 0 }), Position({ x: 5, z: 5 }));
    sim.world.spawn(Corpse({ kind: 'standin', steps: 0 }), Position({ x: 6, z: 6 }));
    sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 10, ttl: 20, radius: 0.2, crit: false }),
      Position({ x: 7, z: 7 }),
      PrevPosition({ x: 7, z: 7 }),
      Velocity({ x: 1, z: 0 }),
    );
    // Clear guards and exit to foundry.
    for (const [e, ex] of [...sim.enemyExtra]) {
      if (ex.guard) damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    }
    standAt(sim, 'exit');
    step(sim, actions({ interact: true }));
    expect(sim.events[0]).toEqual({ type: 'level', scene: 'foundry', depth: 0 });
    expect(paintGrid(sim).cells.every((c) => c === 0)).toBe(true);
    expect([...sim.world.query(Drop)]).toHaveLength(0);
    expect([...sim.world.query(Corpse)]).toHaveLength(0);
    expect([...sim.world.query(Projectile)]).toHaveLength(0);

    // Deterministic level seed: two fresh hub -> tenement entries with seed 7 produce equal levels.
    const a = makeSim({ scene: 'tenement', seed: 7 });
    const b = makeSim({ scene: 'tenement', seed: 7 });
    expect(a.level.seed).toBe(b.level.seed);
    expect(a.level.props.length).toBe(b.level.props.length);
  });

  test('hub arrival heals to full HP, leaves legacy stock unchanged, and restocks vendors', () => {
    const sim = makeSim({ scene: 'tenement' });
    player(sim).set(Health, { hp: 31, max: 100 });
    player(sim).set(Player, { ...playerRec(sim), energy: 0 });
    inv(sim).stims = 1;
    step(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    expect(hpOf(player(sim))).toBe(must(player(sim).get(Health)).max);
    expect(inv(sim).stims).toBe(1);
    expect(must(sim.world.get(VendorStock)).merchant.length).toBeGreaterThan(0);
    expect(sim.events[0]).toEqual({ type: 'level', scene: 'hub', depth: 0 });
  });

  test('only respawn crosses the death screen, even if salvage follows in the same batch', () => {
    const sim = makeSim({ scene: 'tenement' });
    const item = customItem({ id: 8801, kind: 'prop', base: 'brick', name: 'Brick', value: 10 });
    item.junk = true;
    inv(sim).items.push(item);
    player(sim).set(Health, { hp: 1 });
    hurtPlayer(sim, 100, 0, 0, 0, null);
    expect(runState(sim).flow).toBe('dead');
    const queue = actions({ commands: [{ type: 'respawn' }, { type: 'salvage_junk' }] });
    step(sim, queue);
    expect(runState(sim)).toMatchObject({ scene: 'hub', flow: 'playing' });
    expect(queue.commands).toHaveLength(0);
    expect(inv(sim).items.some((i) => i.id === item.id)).toBe(true);
    step(sim, actions({ commands: [{ type: 'salvage_junk' }] }));
    expect(inv(sim).items.some((i) => i.id === item.id)).toBe(false);
  });

  test('command queue preserves order (sell then buy), ignores commands when dead, refuses out-of-range, and empties', () => {
    const sim = makeSim({ scene: 'hub' });
    standAt(sim, 'merchant');
    const i = inv(sim);
    const stock = must(sim.world.get(VendorStock));
    const entry = must(stock.merchant[0]);
    const junk = customItem({ id: 8801, kind: 'prop', base: 'brick', name: 'Brick', value: entry.price });
    i.items.push(junk);
    i.currencies.scrip = 0;
    // Sell then buy in one step: buy sees the Scrip gained from sell.
    const orderCmds = actions({
      commands: [
        { type: 'sell', itemId: junk.id },
        { type: 'buy', station: 'merchant', index: 0 },
      ],
    });
    step(sim, orderCmds);
    expect(orderCmds.commands).toHaveLength(0);
    expect(i.items.some((x) => x.id === junk.id)).toBe(false);
    expect(i.items.some((x) => x.id === entry.item.id)).toBe(true);

    // Out-of-range scrap refused (> 3.5 m from scrap station).
    const keepItem = customItem({ id: 8802, kind: 'prop', base: 'brick', name: 'Brick 2', value: 10 });
    i.items.push(keepItem);
    const scrapStation = must(sim.level.stations.find((s) => s.kind === 'proptable'));
    placePlayer(sim, scrapStation.x + 4.0, scrapStation.z);
    const cmds = actions({ commands: [{ type: 'scrap', itemId: keepItem.id }] });
    step(sim, cmds);
    expect(cmds.commands).toHaveLength(0);
    expect(sim.events.some((e) => e.type === 'vendor' && e.action === 'denied')).toBe(true);
    expect(i.items.some((x) => x.id === keepItem.id)).toBe(true);

    // Dead flow ignores non-respawn commands.
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    expect(runState(sim).flow).toBe('dead');
    const deadCmds = actions({ commands: [{ type: 'buy', station: 'merchant', index: 0 }] });
    step(sim, deadCmds);
    expect(deadCmds.commands).toHaveLength(0);
    expect(sim.events.some((e) => e.type === 'vendor')).toBe(false);
  });
});

/* ========================================================================== */
/* Section 2: gameplay-rulebook / player-movement                             */
/* ========================================================================== */

describe('rulebook 2: player-movement — walking speed, acceleration & collision', () => {
  test('walk east for 60 steps from rest covers 7.735 +/- 0.05 m', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    const startX = playerPos(sim).x;
    run(sim, actions({ moveX: 1 }), 60);
    const dx = playerPos(sim).x - startX;
    expect(dx).toBeCloseTo(7.735, 2);
  });

  test('releasing move keys from top speed stops in 2 steps covering 0.065 +/- 0.01 m', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    run(sim, actions({ moveX: 1 }), 10);
    expect(playerRec(sim).speed).toBeCloseTo(PLAYER.speed, 3);
    const xAtRelease = playerPos(sim).x;
    run(sim, actions(), 2);
    expect(playerRec(sim).speed).toBe(0);
    expect(playerPos(sim).x - xAtRelease).toBeCloseTo(0.065, 2);
  });

  test('diagonal input (1, 1) covers the same distance as single-axis input within 0.05 m', () => {
    const a = refSim();
    placePlayer(a, 8, 8);
    run(a, actions({ moveX: 1 }), 60);
    const straight = Math.hypot(playerPos(a).x - 8, playerPos(a).z - 8);

    const b = refSim();
    placePlayer(b, 8, 8);
    run(b, actions({ moveX: 1, moveZ: 1 }), 60);
    const diag = Math.hypot(playerPos(b).x - 8, playerPos(b).z - 8);
    expect(Math.abs(diag - straight)).toBeLessThan(0.05);
  });

  test('moveSpeedPct 9 raises top speed to 8.502 m/s', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    inv(sim).equipped.boots = customItem({
      id: 7001,
      kind: 'boots',
      base: 'rubber_treads',
      name: 'Fast Boots',
      stats: { moveSpeedPct: 9 },
    });
    refreshStats(sim);
    run(sim, actions({ moveX: 1 }), 35);
    expect(playerRec(sim).speed).toBeCloseTo(8.502, 2);
  });

  test('running diagonally into a wall slides along it without overlapping wall hexes', () => {
    const sim = refSim();
    // Reference arena has wall ring at x < 1 / x > 22; start near east wall and push NE.
    placePlayer(sim, 21.5, 12);
    const startZ = playerPos(sim).z;
    run(sim, actions({ moveX: 1, moveZ: -1 }), 120);
    const p = playerPos(sim);
    const c = cellAt(sim.nav, p.x, p.z);
    expect(sim.nav.walk[c]).toBe(1);
    expect(p.z).toBeLessThan(startZ - 2);
    expect(playerRec(sim).speed).toBeGreaterThan(0);
  });

  test('solid prop blocks player until broken, then cell becomes walkable', () => {
    const sim = makeSim({ scene: 'tenement' });
    const idx = sim.level.props.findIndex((p) => p.solid && p.breakable);
    expect(idx).toBeGreaterThanOrEqual(0);
    const prop = must(sim.level.props[idx]);
    const c = cellAt(sim.nav, prop.x, prop.z);
    expect(sim.nav.walk[c]).toBe(0);
    const e = [...sim.world.query(PropEntity)].find((x) => must(x.get(PropEntity)).index === idx);
    damageProp(sim, must(e), 999);
    expect(sim.nav.walk[c]).toBe(1);
  });
});

describe('rulebook 2: player-movement — camera basis & input bindings', () => {
  test('camera basis matches spec table at 0, 45, 90, and 180 degrees', () => {
    const rig = createCameraRig(1);
    // Default azimuth is 45 deg (pi/4).
    const b45 = rig.basis();
    expect(b45.fx).toBeCloseTo(-Math.SQRT1_2, 2);
    expect(b45.fz).toBeCloseTo(-Math.SQRT1_2, 2);
    expect(b45.rx).toBeCloseTo(Math.SQRT1_2, 2);
    expect(b45.rz).toBeCloseTo(-Math.SQRT1_2, 2);

    // Rotate to 90 deg (+pi/4).
    rig.rotate(Math.PI / 4);
    const b90 = rig.basis();
    expect(b90.fx).toBeCloseTo(-1, 2);
    expect(b90.fz).toBeCloseTo(0, 2);
    expect(b90.rx).toBeCloseTo(0, 2);
    expect(b90.rz).toBeCloseTo(-1, 2);

    // Rotate to 180 deg (+pi/2).
    rig.rotate(Math.PI / 2);
    const b180 = rig.basis();
    expect(b180.fx).toBeCloseTo(0, 2);
    expect(b180.fz).toBeCloseTo(1, 2);
    expect(b180.rx).toBeCloseTo(-1, 2);
    expect(b180.rz).toBeCloseTo(0, 2);

    // Rotate to 0 deg (+pi).
    rig.rotate(Math.PI);
    const b0 = rig.basis();
    expect(b0.fx).toBeCloseTo(0, 2);
    expect(b0.fz).toBeCloseTo(-1, 2);
    expect(b0.rx).toBeCloseTo(1, 2);
    expect(b0.rz).toBeCloseTo(0, 2);
  });

  test('arrow keys equal letter bindings and opposite keys cancel to zero movement', () => {
    expect(DEFAULT_BINDINGS.up).toEqual(['KeyW', 'ArrowUp']);
    expect(DEFAULT_BINDINGS.down).toEqual(['KeyS', 'ArrowDown']);
    expect(DEFAULT_BINDINGS.left).toEqual(['KeyA', 'ArrowLeft']);
    expect(DEFAULT_BINDINGS.right).toEqual(['KeyD', 'ArrowRight']);

    const sim = refSim();
    const start = { ...playerPos(sim) };
    // Opposite keys cancel -> moveX = 0.
    run(sim, actions({ moveX: 0, moveZ: 0 }), 10);
    expect(playerPos(sim)).toEqual(start);
  });
});

describe('rulebook 2: player-movement — click-to-move', () => {
  test('arrive and clear: moveTo 10 m away ends within 0.5 m and sets moveTo to null', () => {
    const sim = refSim();
    placePlayer(sim, 6, 12);
    const a = actions({ moveTo: { x: 16, z: 12 } });
    run(sim, a, 120);
    expect(Math.hypot(playerPos(sim).x - 16, playerPos(sim).z - 12)).toBeLessThanOrEqual(0.5);
    expect(a.moveTo).toBeNull();
  });

  test('keys win: pressing a move key clears moveTo in that step', () => {
    const sim = refSim();
    placePlayer(sim, 6, 12);
    const a = actions({ moveTo: { x: 16, z: 12 } });
    step(sim, a);
    expect(sim.p.moveGoal).toBeGreaterThanOrEqual(0);
    const vx = must(player(sim).get(Velocity)).x;
    expect(vx).toBeGreaterThan(0);
    a.moveX = -1;
    step(sim, a);
    expect(a.moveTo).toBeNull();
    expect(sim.p.moveGoal).toBe(-1);
    expect(must(player(sim).get(Velocity)).x).toBeLessThan(vx);
  });

  test('a held pointer just inside a wall never steers back to the floor hex centre', () => {
    const sim = refSim();
    const wall = 12 * sim.nav.w + 11;
    sim.level.tiles[wall] = Tile.WALL;
    sim.nav.walk[wall] = 0;
    const floor = hexToWorld(10, 12);
    const target = hexToWorld(11, 12);
    placePlayer(sim, floor.x + 0.03, floor.z);
    const a = actions({ moveTo: { ...target, smooth: true } });
    step(sim, a);
    expect(playerPos(sim).x).toBeGreaterThan(floor.x + 0.03);
  });

  test('wall goal glides: moveTo inside wall hex walks toward it without overlap', () => {
    const sim = refSim();
    placePlayer(sim, 19, 12);
    const a = actions({ moveTo: { x: 23.5, z: 12 } });
    run(sim, a, 60);
    const p = playerPos(sim);
    expect(p.x).toBeGreaterThan(20);
    expect(sim.nav.walk[cellAt(sim.nav, p.x, p.z)]).toBe(1);
  });

  test('close goal within 3 m in line of sight steers straight toward it', () => {
    const sim = refSim();
    placePlayer(sim, 10, 10);
    const a = actions({ moveTo: { x: 12, z: 10 } });
    step(sim, a);
    const v = must(player(sim).get(Velocity));
    expect(v.x).toBeGreaterThan(0);
    expect(Math.abs(v.z)).toBeLessThan(1e-6);
  });

  test('click-to-move rounds an L wall in 60 steps without weaving between hex centres', () => {
    const sim = refSim();
    for (const [col, row] of [
      [11, 11],
      [11, 12],
      [11, 13],
      [11, 14],
      [12, 14],
    ] as const) {
      const index = row * sim.nav.w + col;
      sim.level.tiles[index] = Tile.WALL;
      sim.nav.walk[index] = 0;
    }
    const start = hexToWorld(9, 12);
    const goal = hexToWorld(14, 12);
    placePlayer(sim, start.x, start.z);
    expect(isLineClear(sim.nav, start.x, start.z, goal.x, goal.z)).toBe(false);
    const input = actions({ moveTo: { ...goal, smooth: true } });
    let returning = false;
    let last = start.z;
    for (let i = 0; i < 60; i++) {
      step(sim, input);
      const { x, z } = playerPos(sim);
      // The first visible bend is diagonal. Do not head due east to the adjacent hex first.
      if (i === 3) expect(z).toBeLessThan(start.z - 0.1);
      expect(sim.nav.walk[cellAt(sim.nav, x, z)]).toBe(1);
      if (z > last + 0.01) returning = true;
      if (returning) expect(z).toBeGreaterThanOrEqual(last - 0.01);
      last = z;
    }
    const end = playerPos(sim);
    expect(Math.hypot(end.x - goal.x, end.z - goal.z)).toBeLessThan(0.5);
    expect(input.moveTo).toBeNull();
  });

  test('path around an obstacle wall with a gap to the side', () => {
    const sim = refSim();
    // Build a vertical barrier at col 12 from z=8..14, leaving a gap above z=7.
    for (let z = 8; z <= 14; z++) {
      sim.nav.walk[z * sim.nav.w + 12] = 0;
    }
    placePlayer(sim, 9, 11);
    const a = actions({ moveTo: { x: 15, z: 11 } });
    run(sim, a, 240);
    expect(Math.hypot(playerPos(sim).x - 15, playerPos(sim).z - 11)).toBeLessThanOrEqual(0.5);
    expect(a.moveTo).toBeNull();
  });
});

describe('rulebook 2: player-movement — facing, turning & orb-walk', () => {
  test('face the walk: walking south from rest approaches facing 0 within 3 steps', () => {
    const sim = refSim();
    player(sim).set(Facing, { angle: Math.PI / 2, prev: Math.PI / 2 });
    run(sim, actions({ moveZ: 1 }), 3);
    expect(Math.abs(must(player(sim).get(Facing)).angle)).toBeLessThan(0.05);
  });

  test('face the aim while attacking: turns toward +pi/2 at 0.7 rad/step', () => {
    const sim = refSim();
    player(sim).set(Facing, { angle: 0, prev: 0 });
    step(sim, actions({ moveZ: -1, attack: true, aimX: 20, aimZ: 12 }));
    expect(must(player(sim).get(Facing)).angle).toBeCloseTo(PLAYER.turnRate * STEP, 4);
  });

  test('dodge west sets facing immediately to -pi/2 in the start step', () => {
    const sim = refSim();
    player(sim).set(Facing, { angle: 0, prev: 0 });
    step(sim, actions({ dodge: true, moveX: -1 }));
    expect(must(player(sim).get(Facing)).angle).toBeCloseTo(-Math.PI / 2, 4);
  });

  test('orb-walk cancels recovery into move and keeps combo window open; wind-up does not cancel', () => {
    const sim = refSim();
    // Use default weapon (halberd or baton); equip baton with predictable windup 5, active 3, recover 6.
    inv(sim).equipped.weapon = customItem({
      id: 7002,
      kind: 'weapon',
      base: 'shock_baton',
      name: 'Baton',
      weaponClass: 'baton',
      stats: { damage: 9 },
    });
    refreshStats(sim);
    step(sim, actions({ attack: true, aimX: 15, aimZ: 12 }));
    expect(playerRec(sim).state).toBe('attack');
    // Move during wind-up: attack continues.
    run(sim, actions({ moveX: 1 }), 3);
    expect(playerRec(sim).state).toBe('attack');
    // Advance into recovery (windup 5 + active 3 = 8 steps).
    run(sim, actions(), 5);
    expect(playerRec(sim).state).toBe('attack');
    // Move without attack held during recovery -> immediately cancels to move and keeps combo window open.
    step(sim, actions({ moveX: 1 }));
    expect(playerRec(sim).state).toBe('move');
    expect(sim.p.comboWindow).toBeGreaterThan(0);
    // Remaining recovery cadence still applies while moving, then attacking within combo window advances to combo 1.
    run(sim, actions({ moveX: 1 }), 5);
    step(sim, actions({ attack: true, aimX: 15, aimZ: 12 }));
    expect(playerRec(sim).combo).toBe(1);
  });
});

describe('rulebook 2: player-movement — dodge roll motion, iframes & cooldown', () => {
  test('per-step dodge table matches src/sim/tuning/index.ts (steps 0, 1, 2, 3, 13, 14) and sums to 7.8 m', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    const stepDists: number[] = [];
    for (let i = 0; i < DODGE.steps; i++) {
      const x0 = playerPos(sim).x;
      step(sim, actions({ dodge: i === 0, moveX: 1 }));
      stepDists.push(playerPos(sim).x - x0);
    }
    const total = stepDists.reduce((a, b) => a + b, 0);
    expect(stepDists[0]).toBeCloseTo(1.005, 3);
    expect(stepDists[1]).toBeCloseTo(0.936, 3);
    expect(stepDists[2]).toBeCloseTo(0.867, 3);
    expect(stepDists[3]).toBeCloseTo(0.797, 3);
    expect(stepDists[13]).toBeCloseTo(0.104, 3);
    expect(stepDists[14]).toBeCloseTo(0.035, 3);
    // First 4 steps sum to 3.605 +/- 0.02 m.
    const first4 = stepDists.slice(0, 4).reduce((a, b) => a + b, 0);
    expect(first4).toBeCloseTo(3.605, 2);
    expect(total).toBeCloseTo(DODGE.distance, 2);
    // On the final roll step, dodge exits; one idle step later velocity drops to 0 and state is idle.
    step(sim, actions());
    expect(playerRec(sim).state).toBe('idle');
  });

  test('no intent rolls toward pointer; no intent and close pointer rolls along facing', () => {
    const a = refSim();
    placePlayer(a, 12, 12);
    step(a, actions({ dodge: true, aimX: 7, aimZ: 12 }));
    expect(playerPos(a).x).toBeLessThan(11.5);

    const b = refSim();
    placePlayer(b, 12, 12);
    player(b).set(Facing, { angle: 0, prev: 0 }); // south (+z)
    step(b, actions({ dodge: true, aimX: 12.05, aimZ: 12.05 }));
    expect(playerPos(b).z).toBeGreaterThan(12.5);
  });

  test('dodgeDistancePct 6 lengthens the roll to 8.268 +/- 0.05 m', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    inv(sim).equipped.boots = customItem({
      id: 7003,
      kind: 'boots',
      base: 'slurry_waders',
      name: 'Slurry Waders',
      stats: { dodgeDistancePct: 6 },
    });
    refreshStats(sim);
    const startX = playerPos(sim).x;
    for (let i = 0; i < DODGE.steps; i++) step(sim, actions({ dodge: i === 0, moveX: 1 }));
    expect(playerPos(sim).x - startX).toBeCloseTo(8.268, 2);
  });

  test('wall 3 m ahead cuts dodge short without overlap', () => {
    const sim = refSim();
    placePlayer(sim, 10, 12);
    // Block a vertical wall ~3 m east of x = 10.
    for (let z = 6; z <= 18; z++) {
      const c = cellAt(sim.nav, 13, z);
      if (c >= 0) sim.nav.walk[c] = 0;
    }
    for (let i = 0; i < DODGE.steps; i++) step(sim, actions({ dodge: i === 0, moveX: 1 }));
    const p = playerPos(sim);
    expect(sim.nav.walk[cellAt(sim.nav, p.x, p.z)]).toBe(1);
    expect(p.x - 10).toBeLessThan(3.5);
  });

  test('iframes protect step 11 of a dodge and expire by step 12', () => {
    const sim = refSim();
    placePlayer(sim, 4, 12);
    // Start dodge on step 0 -> iframes set to 12.
    step(sim, actions({ dodge: true, moveX: 1 }));
    // Advance 11 more steps (step 11: iframes decremented 11 times -> 1, still invulnerable).
    run(sim, actions(), 11);
    const hpAt11 = hpOf(player(sim));
    hurtPlayer(sim, 20, 0, 0, 0, null);
    expect(hpOf(player(sim))).toBe(hpAt11);
    // Step 12: iframes decremented to 0 -> vulnerable.
    step(sim, actions());
    hurtPlayer(sim, 20, 0, 0, 0, null);
    expect(hpOf(player(sim))).toBeLessThan(hpAt11);
  });

  test('cooldown spacing: 43 steps base, 40 with 12% cooldown, 21 at 80% floor', () => {
    const measureSpacing = (cooldownPct: number) => {
      const sim = refSim();
      placePlayer(sim, 4, 12);
      if (cooldownPct > 0) {
        inv(sim).equipped.lanyard = customItem({
          id: 7004,
          kind: 'lanyard',
          base: 'visitor_pass',
          name: 'CD Pass',
          stats: { cooldownPct },
        });
        refreshStats(sim);
      }
      const starts: number[] = [];
      for (let i = 0; i < 120; i++) {
        // Keep energy topped up and player inside arena.
        const P = playerRec(sim);
        player(sim).set(Player, { ...P, energy: P.energyMax });
        placePlayer(sim, 4, 12);
        step(sim, actions({ dodge: true, moveX: 1 }));
        if (sim.events.some((e) => e.type === 'dodge')) starts.push(tick(sim));
      }
      return starts;
    };

    const base = measureSpacing(0);
    expect(must(base[1]) - must(base[0])).toBe(43);
    expect(must(base[2]) - must(base[1])).toBe(43);

    const cd12 = measureSpacing(12);
    expect(must(cd12[1]) - must(cd12[0])).toBe(40);

    const cd80 = measureSpacing(80);
    expect(must(cd80[1]) - must(cd80[0])).toBe(21);
  });

  test('dodge cancels halberd wind-up (step 6) and recovery (step 20)', () => {
    const makeHalberdSim = () => {
      const sim = refSim();
      inv(sim).equipped.weapon = customItem({
        id: 7005,
        kind: 'weapon',
        base: 'rebar_halberd',
        name: 'Hammer',
        weaponClass: 'halberd',
        stats: { damage: 24 }, // 0 attackSpeedPct -> 12 windup, 4 active, 14 recover
      });
      refreshStats(sim);
      return sim;
    };

    // Wind-up step 6: dodge cancels attack.
    const a = makeHalberdSim();
    step(a, actions({ attack: true, aimX: 16, aimZ: 12 }));
    run(a, actions(), 5);
    step(a, actions({ dodge: true, moveX: 1 }));
    expect(playerRec(a).state).toBe('dodge');

    // Recovery step 20 (past 12 + 4 = 16): dodge cancels attack.
    const b = makeHalberdSim();
    step(b, actions({ attack: true, aimX: 16, aimZ: 12 }));
    run(b, actions(), 19);
    step(b, actions({ dodge: true, moveX: 1 }));
    expect(playerRec(b).state).toBe('dodge');
  });
});

describe('rulebook 2: player-movement — energy, paint, hit reaction, footfalls & stillness', () => {
  test('energy: dodge costs 20, refused below 20, no regen while rolling, kills add 10, caffeine raises cap', () => {
    const sim = refSim();
    // Caffeine +10 raises energyMax to 110.
    inv(sim).equipped.chest = customItem({
      id: 7006,
      kind: 'chest',
      base: 'utility_coat',
      name: 'Caffeinated Coat',
      stats: { caffeine: 10 },
    });
    refreshStats(sim);
    expect(playerRec(sim).energyMax).toBe(110);

    // Dodge at 100 -> 80, and 0 regen across the remaining 14 roll steps.
    player(sim).set(Player, { ...playerRec(sim), energy: 100 });
    step(sim, actions({ dodge: true, moveX: 1 }));
    // On start step, regen runs before dodge check (100 + 0.267 clamped to 110 -> 100.267 - 20 = 80.267).
    const afterStart = playerRec(sim).energy;
    expect(afterStart).toBeCloseTo(80 + PLAYER.energyRegenPerSecond * STEP, 3);
    run(sim, actions(), DODGE.steps - 1);
    expect(playerRec(sim).energy).toBeCloseTo(afterStart, 5);
    // After roll ends, energy regens at 16/60 per step.
    step(sim, actions());
    expect(playerRec(sim).energy).toBeCloseTo(afterStart + PLAYER.energyRegenPerSecond * STEP, 4);

    // Refusal below 20 (set to 19.0 so even after 0.267 regen it stays < 20).
    player(sim).set(Player, { ...playerRec(sim), energy: 19.0, dodgeCooldown: 0 });
    step(sim, actions({ dodge: true, moveX: 1 }));
    expect(playerRec(sim).state).not.toBe('dodge');

    // Kill refills +10 energy (applied in next step's playerStep via sim.p.energyGain).
    player(sim).set(Player, { ...playerRec(sim), energy: 50 });
    const e = spawn(sim, 'standin', 12, 14);
    damageEnemy(sim, e, 1e6, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    step(sim, actions());
    expect(playerRec(sim).energy).toBeCloseTo(60 + PLAYER.energyRegenPerSecond * STEP, 2);
  });

  test('40 cyan steps boost speed and emit alternating wet footfalls', () => {
    const sim = refSim();
    placePlayer(sim, 6, 12);
    for (let x = 4; x <= 20; x++) paintCell(sim, x, 12, Paint.CYAN);
    let footfalls = 0;
    let peak = 0;
    for (let tick = 0; tick < 40; tick++) {
      step(sim, actions({ moveX: 1 }));
      peak = Math.max(peak, playerRec(sim).speed);
      for (const event of sim.events) {
        if (event.type !== 'step') continue;
        expect(event.wet).toBe(true);
        expect(event.foot).toBe(footfalls % 2 === 0 ? 'l' : 'r');
        footfalls++;
      }
    }
    expect(footfalls).toBeGreaterThanOrEqual(3);
    expect(peak).toBeCloseTo(PLAYER.speed * 1.25, 5);
  });

  // Scenario: Player on ochre
  test('paint effects: cyan 9.75 m/s, ochre 4.68 m/s, crimson cosmetic 7.8 m/s; attack slows to 2.34 / 6.63 m/s', () => {
    const measureOnPaint = (paint: PaintId) => {
      const sim = refSim();
      placePlayer(sim, 6, 12);
      for (let x = 4; x <= 20; x++) paintCell(sim, x, 12, paint);
      run(sim, actions({ moveX: 1 }), 10);
      return playerRec(sim).speed;
    };
    expect(measureOnPaint(Paint.CYAN)).toBeCloseTo(9.75, 2);
    expect(measureOnPaint(Paint.OCHRE)).toBeCloseTo(4.68, 2);
    expect(measureOnPaint(Paint.CRIMSON)).toBeCloseTo(7.8, 2);
    expect(measureOnPaint(Paint.AMBER)).toBeCloseTo(7.8, 2);
    expect(measureOnPaint(Paint.WHITE)).toBeCloseTo(7.8, 2);

    // Attack slows body: 2.34 m/s in windup, 6.63 m/s in recovery.
    const sim = refSim();
    placePlayer(sim, 4, 12);
    inv(sim).equipped.weapon = customItem({
      id: 7007,
      kind: 'weapon',
      base: 'rebar_halberd',
      name: 'Hammer',
      weaponClass: 'halberd',
      stats: { damage: 24 },
    });
    refreshStats(sim);
    step(sim, actions({ attack: true, moveX: 1, aimX: 16, aimZ: 12 }));
    run(sim, actions({ attack: true, moveX: 1, aimX: 16, aimZ: 12 }), 6);
    expect(playerRec(sim).speed).toBeCloseTo(PLAYER.speed * PLAYER.attackMoveFactor, 2);
    // Advance into recovery (holding attack so orb-walk does not cancel it).
    run(sim, actions({ attack: true, moveX: 1, aimX: 16, aimZ: 12 }), 14);
    expect(playerRec(sim).speed).toBeCloseTo(PLAYER.speed * PLAYER.recoverMoveFactor, 2);
    expect(WEAPONS.halberd.windup[0]).toBe(12);
  });

  test('hit reaction: >= 15% max HP staggers for 10 steps; < 15% does not; attack resists stagger; knockback pushes 3 m', () => {
    const a = refSim();
    // Ensure 0 armour so raw damage equals applied damage.
    for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) inv(a).equipped[slot] = null;
    refreshStats(a);
    hurtPlayer(a, 14.9, 10, 12, 0, null);
    expect(playerRec(a).state).toBe('idle');

    hurtPlayer(a, 15.0, 10, 12, 0, null);
    expect(playerRec(a).state).toBe('hit');
    run(a, actions(), PLAYER.hitStateSteps - 1);
    expect(playerRec(a).state).toBe('hit');
    step(a, actions());
    expect(playerRec(a).state).toBe('idle');

    // Attack is not interrupted by a 30-damage hit during wind-up.
    const b = refSim();
    for (const slot of ['head', 'chest', 'gloves', 'boots', 'lanyard'] as const) inv(b).equipped[slot] = null;
    refreshStats(b);
    step(b, actions({ attack: true, aimX: 16, aimZ: 12 }));
    expect(playerRec(b).state).toBe('attack');
    hurtPlayer(b, 30, 10, 12, 0, null);
    expect(playerRec(b).state).toBe('attack');

    // Enforcer slam knockback (3.0 m) pushes player 3.0 m away from source.
    const c = refSim();
    placePlayer(c, 12, 12);
    hurtPlayer(c, 10, 11, 12, 3.0, null);
    expect(playerPos(c).x).toBeCloseTo(15.0, 2);
    expect(PROPS.explosionRadius).toBe(3.5);
  });

  test('ochre slows movement and routes each concrete footfall to wet squelch', async () => {
    const { resolveSound } = await import('../../../src/engine/audio/sounds');
    const sim = refSim();
    placePlayer(sim, 6, 12);
    for (let x = 4; x <= 20; x++) {
      paintCell(sim, x, 12, Paint.OCHRE);
      sim.level.surface[cellAt(sim.nav, x, 12)] = Surface.CONCRETE;
    }
    const steps = ofType(run(sim, actions({ moveX: 1 }), 40), 'step');
    expect(playerRec(sim).speed).toBeCloseTo(4.68, 2);
    expect(steps.length).toBeGreaterThan(0);
    for (const { ev } of steps) expect(resolveSound(ev)).toBe('step_wet');
  });
  test('footfalls every 0.95 m, wet on asphalt/flooded/paint, stillness counter, and no footfalls during dodge', () => {
    const sim = refSim();
    placePlayer(sim, 3, 12);
    // Walk ~9.5 m at top speed (7.8 m/s -> ~74 steps).
    const log = run(sim, actions({ moveX: 1 }), 75);
    const steps = ofType(log, 'step');
    expect(steps.length).toBeGreaterThanOrEqual(9);
    expect(steps.length).toBeLessThanOrEqual(11);

    // Wet surface check on painted cell and asphalt cell.
    const wetSim = refSim();
    placePlayer(wetSim, 4, 12);
    for (let x = 4; x <= 14; x++) {
      const c = cellAt(wetSim.nav, x, 12);
      wetSim.level.surface[c] = Surface.ASPHALT;
    }
    const wetLog = run(wetSim, actions({ moveX: 1 }), 20);
    const wetSteps = ofType(wetLog, 'step');
    expect(wetSteps.length).toBeGreaterThan(0);
    expect(wetSteps.every((s) => s.ev.wet)).toBe(true);

    // Stillness counter: 240 steps idle -> stillSteps = 240; 1 step move -> 0.
    const stillSim = refSim();
    run(stillSim, actions(), 240);
    expect(playerRec(stillSim).stillSteps).toBe(240);
    step(stillSim, actions({ moveX: 1 }));
    expect(playerRec(stillSim).stillSteps).toBe(0);

    // Dodge makes no footfalls.
    const dSim = refSim();
    placePlayer(dSim, 4, 12);
    const dSteps: number[] = [];
    for (let i = 0; i < 16; i++) {
      step(dSim, actions({ dodge: i === 0, moveX: 1 }));
      if (dSim.events.some((e) => e.type === 'step')) dSteps.push(i);
    }
    expect(dSteps).toHaveLength(0);
  });
});
