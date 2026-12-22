import { describe, expect, test } from 'vitest';
import { drawMark } from '../../../src/game/hud/minimap/icons';
import type { MinimapDot } from '../../../src/game/hud/state';
import { labelsFor, STAGE_MARKS } from '../../../src/game/hud/strings';
import { restock } from '../../../src/sim/economy';
import type { SimEvent } from '../../../src/sim/events';
import { rollDrops } from '../../../src/sim/items';
import { rollTier, tierWeights } from '../../../src/sim/items/tier';
import { DROP_TABLE } from '../../../src/sim/items/tuning';
import { createRng } from '../../../src/sim/rng';
import { toSave } from '../../../src/sim/save';
import { deployToSector } from '../../../src/sim/step';
import { damageEnemy, wakePack } from '../../../src/sim/systems/combat';
import { respawn, travel } from '../../../src/sim/systems/flow';
import { playerDies } from '../../../src/sim/systems/playerDeath';
import { breakProp, damageProp } from '../../../src/sim/systems/props';
import { killCompliance } from '../../../src/sim/systems/rating';
import { Drop, Enemy, Position, PropEntity, Run, VendorStock } from '../../../src/sim/traits';
import { PROPS, RATING } from '../../../src/sim/tuning';
import {
  actions,
  inv,
  invulnerable,
  makeSim,
  must,
  ofType,
  placePlayer,
  playerPos,
  refSim,
  run,
  runState,
  spawn,
} from '../sim/helpers';

const HIT = { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 };
const KILL = 1e6;

/** Kills an enemy outright (outside step, so its events stay in sim.events until the next step). */
function kill(sim: ReturnType<typeof refSim>, e: ReturnType<typeof spawn>): void {
  damageEnemy(sim, e, KILL, HIT);
}

function compEvents(sim: ReturnType<typeof refSim>) {
  return sim.events.filter((ev): ev is Extract<SimEvent, { type: 'compliance' }> => ev.type === 'compliance');
}

function frictionEvents(sim: ReturnType<typeof refSim>) {
  return sim.events.filter((ev): ev is Extract<SimEvent, { type: 'friction' }> => ev.type === 'friction');
}

function cameraPosts(sim: ReturnType<typeof refSim>) {
  return sim.world.query(PropEntity).filter((e) => must(e.get(PropEntity)).kind === 'camera_post');
}

/** Kills the player through the same path a lethal hit takes. */
function killPlayer(sim: ReturnType<typeof refSim>): void {
  playerDies(sim);
}

/** Share of `n` standin rolls (non-elite) that yield an item drop, at the given Compliance. */
function standinItemRate(compliance: number, n: number): number {
  const sim = refSim();
  const rng = createRng(1001 + compliance);
  const ctx = {
    enemyKind: 'standin' as const,
    elite: false,
    level: 1,
    characterLevel: 1,
    friction: 0,
    compliance,
    scripPct: 0,
  };
  let hits = 0;
  for (let i = 0; i < n; i++) {
    if (rollDrops(rng, inv(sim), ctx).some((d) => d.what === 'item')) hits++;
  }
  return hits / n;
}

/** Share of rolls that yield a Redaction, for a non-elite standin at the given Friction. */
function redactionRate(friction: number, n: number): number {
  const sim = refSim();
  const rng = createRng(2002 + friction);
  const ctx = {
    enemyKind: 'standin' as const,
    elite: false,
    level: 1,
    characterLevel: 1,
    friction,
    compliance: 0,
    scripPct: 0,
  };
  let hits = 0;
  for (let i = 0; i < n; i++) {
    if (rollDrops(rng, inv(sim), ctx).some((d) => d.what === 'redaction')) hits++;
  }
  return hits / n;
}

// ---------------------------------------------------------------------------------------------
describe('Compliance gain from kills and streaks', () => {
  test('Reference values: gain per kill number 1 plus n/3', () => {
    const rows: [number, number][] = [
      [1, 1.333],
      [2, 1.667],
      [3, 2.0],
      [4, 2.333],
      [5, 2.667],
      [10, 4.333],
      [15, 6.0],
      [20, 7.667],
    ];
    for (const [n, gain] of rows) {
      expect(killCompliance(n)).toBeCloseTo(gain, 2);
    }
  });

  test('Reference values: running total after n kills in one streak', () => {
    const rows: [number, number][] = [
      [1, 1.33],
      [2, 3.0],
      [3, 5.0],
      [4, 7.33],
      [5, 10.0],
      [10, 28.33],
      [15, 55.0],
      [20, 90.0],
    ];
    for (const [n, total] of rows) {
      let sum = 0;
      for (let k = 1; k <= n; k++) sum += killCompliance(k);
      expect(sum).toBeCloseTo(total, 1);
    }
  });

  test('Reference values: Monochrome Bleach multiplies every gain by 1.5 (five kills give 15.00)', () => {
    const sim = refSim();
    sim.p.effects.add('monochrome_bleach');
    for (let i = 0; i < 5; i++) {
      run(sim, actions(), 1);
      kill(sim, spawn(sim, 'standin', 4 + i * 2, 20));
    }
    expect(runState(sim).compliance).toBeCloseTo(15.0, 2);
  });

  test('Reference values: Bleach reaches 100 at 17 kills (raw total 102, clamped)', () => {
    const sim = refSim();
    sim.p.effects.add('monochrome_bleach');
    for (let i = 0; i < 16; i++) {
      run(sim, actions(), 1);
      kill(sim, spawn(sim, 'standin', 2 + (i % 12) * 1.5, 20 + Math.floor(i / 12)));
    }
    // 16 kills with Bleach: 1.5 * (16 + 136 / 6) = 92.0, so the cap is not reached yet.
    expect(runState(sim).compliance).toBeCloseTo(92.0, 1);
    run(sim, actions(), 1);
    kill(sim, spawn(sim, 'standin', 2, 22));
    expect(runState(sim).compliance).toBe(100);
  });

  test('Reference values: spread-out kills, ten kills 4 s apart give 13.3', () => {
    const sim = refSim();
    for (let i = 0; i < 10; i++) {
      run(sim, actions(), 240);
      kill(sim, spawn(sim, 'standin', 2 + i * 2, 20));
    }
    expect(runState(sim).compliance).toBeCloseTo(13.3, 1);
    expect(runState(sim).streak).toBe(1);
  });

  test('Reference values: ten kills 1 s apart give 28.3', () => {
    const sim = refSim();
    for (let i = 0; i < 10; i++) {
      run(sim, actions(), 60);
      kill(sim, spawn(sim, 'standin', 2 + i * 2, 20));
    }
    expect(runState(sim).compliance).toBeCloseTo(28.3, 1);
    expect(runState(sim).streak).toBe(10);
  });

  test('Streak raises Compliance: five kills within 180 steps give 10.0 and emit compliance events', () => {
    const sim = refSim();
    const enemies = [0, 1, 2, 3, 4].map((i) => spawn(sim, 'standin', 4 + i * 3, 20));
    const reasons: string[] = [];
    for (const e of enemies) {
      run(sim, actions(), 30);
      kill(sim, e);
      for (const ev of compEvents(sim)) reasons.push(ev.reason);
    }
    expect(runState(sim).streak).toBe(5);
    expect(Math.abs(runState(sim).compliance - 10.0)).toBeLessThanOrEqual(0.01);
    expect(reasons).toContain('streak');
  });

  test('Gap restarts the streak: the second kill 181 steps later gains 1.333', () => {
    const sim = refSim();
    kill(sim, spawn(sim, 'standin', 4, 20));
    const afterFirst = runState(sim).compliance;
    run(sim, actions(), 181);
    kill(sim, spawn(sim, 'standin', 7, 20));
    expect(runState(sim).streak).toBe(1);
    expect(runState(sim).compliance - afterFirst).toBeCloseTo(1.333, 2);
  });

  test('Window is measured from the last kill: kills 170 steps apart keep the streak growing to 28.33', () => {
    const sim = refSim();
    for (let i = 0; i < 10; i++) {
      if (i > 0) run(sim, actions(), 170);
      kill(sim, spawn(sim, 'standin', 2 + i * 2, 20));
    }
    expect(runState(sim).streak).toBe(10);
    expect(runState(sim).compliance).toBeCloseTo(28.33, 2);
  });

  test('Cap: 30 kills in one streak leave Compliance at 100, not higher', () => {
    const sim = refSim();
    for (let i = 0; i < 30; i++) {
      run(sim, actions(), 1);
      kill(sim, spawn(sim, 'standin', 2 + (i % 12) * 1.5, 16 + Math.floor(i / 12) * 2));
    }
    expect(runState(sim).compliance).toBe(100);
  });

  test('Death resets the streak: the streak is 0 after respawn and Compliance keeps its value', () => {
    const sim = refSim();
    for (let i = 0; i < 7; i++) {
      run(sim, actions(), 1);
      kill(sim, spawn(sim, 'standin', 2 + i * 2, 20));
    }
    expect(runState(sim).streak).toBe(7);
    const before = runState(sim).compliance;
    killPlayer(sim);
    expect(runState(sim).flow).toBe('dead');
    expect(respawn(sim)).toBe(true);
    expect(runState(sim).streak).toBe(0);
    expect(runState(sim).compliance).toBeCloseTo(before, 6);
  });
});

// ---------------------------------------------------------------------------------------------
describe('Compliance decay', () => {
  function fiveFastKills(sim: ReturnType<typeof refSim>): void {
    for (let i = 0; i < 5; i++) {
      run(sim, actions(), 1);
      kill(sim, spawn(sim, 'standin', 2 + i * 2, 20));
    }
  }

  test('First decay after five seconds: 300 steps after a kill at Compliance 10 gives 9 and a decay event of -1', () => {
    const sim = refSim();
    fiveFastKills(sim);
    expect(runState(sim).compliance).toBeCloseTo(10, 6);
    const log = run(sim, actions(), 300);
    expect(runState(sim).compliance).toBeCloseTo(9, 6);
    const decays = ofType(log, 'compliance').filter((l) => l.ev.reason === 'decay');
    expect(decays).toHaveLength(1);
    expect(decays[0]?.ev.delta).toBe(-1);
  });

  test('Kill restarts the clock: a kill at step 290 of the count means no decay at step 300', () => {
    const sim = refSim();
    kill(sim, spawn(sim, 'standin', 4, 20));
    run(sim, actions(), 290);
    kill(sim, spawn(sim, 'standin', 7, 20));
    const log = run(sim, actions(), 10);
    expect(ofType(log, 'compliance').filter((l) => l.ev.reason === 'decay')).toHaveLength(0);
  });

  test('Reference values: 4.9 s loses 0, 5 s loses 1, 25 s loses 5, 50 s loses 10', () => {
    const sim = refSim();
    fiveFastKills(sim);
    const start = runState(sim).compliance;
    run(sim, actions(), 294);
    expect(runState(sim).compliance).toBeCloseTo(start, 6);
    run(sim, actions(), 6);
    expect(runState(sim).compliance).toBeCloseTo(start - 1, 6);
    run(sim, actions(), 1200);
    expect(runState(sim).compliance).toBeCloseTo(start - 5, 6);
    run(sim, actions(), 1500);
    expect(runState(sim).compliance).toBe(0);
  });

  test('A run that reached 10.0 with five fast kills and then stood still returns to 0 after 50 s', () => {
    const sim = refSim();
    fiveFastKills(sim);
    expect(runState(sim).compliance).toBeCloseTo(10, 6);
    run(sim, actions(), 50 * 60);
    expect(runState(sim).compliance).toBe(0);
  });

  test('Floor: Compliance 0 and 1000 steps pass, it stays 0 and no event is emitted', () => {
    const sim = refSim();
    expect(runState(sim).compliance).toBe(0);
    const log = run(sim, actions(), 1000);
    expect(runState(sim).compliance).toBe(0);
    expect(ofType(log, 'compliance')).toHaveLength(0);
  });

  test('Decay does not touch the streak: the streak stays 0 while Compliance decays', () => {
    const sim = refSim();
    kill(sim, spawn(sim, 'standin', 4, 20));
    run(sim, actions(), 200);
    expect(runState(sim).streak).toBe(0);
    const log = run(sim, actions(), 100);
    expect(ofType(log, 'compliance').some((l) => l.ev.reason === 'decay')).toBe(true);
    expect(runState(sim).streak).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------
describe('What Compliance does', () => {
  test('Reference values: item chance multiplier is 1 plus Compliance over 200', () => {
    const base = DROP_TABLE.standin.item;
    expect(base).toBe(0.08);
    const n = 200_000;
    for (const [compliance, mult] of [
      [0, 1.0],
      [25, 1.125],
      [50, 1.25],
      [75, 1.375],
      [100, 1.5],
    ] as const) {
      const expected = base * mult;
      const se = Math.sqrt((expected * (1 - expected)) / n);
      expect(Math.abs(standinItemRate(compliance, n) - expected)).toBeLessThanOrEqual(4 * se);
    }
  });

  test('Loot multiplier: a stand-in dies at Compliance 50 and its item chance is 10 percent', () => {
    const n = 200_000;
    const expected = 0.08 * 1.25;
    const se = Math.sqrt((expected * (1 - expected)) / n);
    expect(Math.abs(standinItemRate(50, n) - expected)).toBeLessThanOrEqual(4 * se);
  });

  test('Elites ignore it: an elite dies at Compliance 0 and still drops an item', () => {
    const sim = refSim();
    const rng = createRng(31);
    const ctx = {
      enemyKind: 'enforcer' as const,
      elite: true,
      level: 1,
      characterLevel: 1,
      friction: 0,
      compliance: 0,
      scripPct: 0,
    };
    for (let i = 0; i < 1000; i++) {
      expect(rollDrops(rng, inv(sim), ctx).some((d) => d.what === 'item')).toBe(true);
    }
  });

  test('Damage is unchanged: the same hit at Compliance 0 and at Compliance 100 deals equal amounts', () => {
    const dealt = (compliance: number): number => {
      const sim = refSim(7);
      sim.world.set(Run, { ...runState(sim), compliance });
      const e = spawn(sim, 'standin', 16, 12);
      return damageEnemy(sim, e, 10, HIT);
    };
    expect(dealt(100)).toBe(dealt(0));
    expect(dealt(0)).toBeGreaterThan(0);
  });

  test.todo(
    'Presentation reads the store - audio, beam and HUD scaling live in the game layer (game.ts, view/fx), not importable in Node',
  );
});

// ---------------------------------------------------------------------------------------------
describe('Friction sources', () => {
  test('Reference values: a camera post gives 8 Friction, stillness gives 6 per 480 steps, an empty sector gives 15', () => {
    expect(PROPS.cameraFriction).toBe(8);
    expect(RATING.stillFriction).toBe(6);
    expect(RATING.stillSteps).toBe(480);
    expect(RATING.emptySectorFriction).toBe(15);
  });

  test('Reference values: each camera post breaks once and adds 8 Friction', () => {
    const sim = refSim();
    const posts = cameraPosts(sim);
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      const before = runState(sim).friction;
      breakProp(sim, post);
      expect(runState(sim).friction - before).toBe(8);
    }
  });

  test('Shooting a camera: a camera post destroyed at Friction 0 gives Friction 8, a camera event and a Redaction drop', () => {
    const sim = refSim();
    const cam = cameraPosts(sim)[0];
    if (!cam) throw new Error('reference arena has no camera post');
    damageProp(sim, cam, 1e6);
    expect(runState(sim).friction).toBe(8);
    expect(frictionEvents(sim).some((ev) => ev.reason === 'camera')).toBe(true);
    expect(sim.world.query(Drop).some((d) => must(d.get(Drop)).what === 'redaction')).toBe(true);
  });

  test('Stillness under attack: 480 steps standing still with a pack awake within 12 m raises Friction by 6', () => {
    const sim = refSim();
    invulnerable(sim);
    spawn(sim, 'enforcer', 18, 12, { awake: true });
    const log = run(sim, actions(), RATING.stillSteps);
    expect(runState(sim).friction).toBe(6);
    expect(ofType(log, 'friction').some((l) => l.ev.reason === 'stillness')).toBe(true);
  });

  test('Moving resets the stillness count: 470 still, one step, 100 still leaves Friction unchanged', () => {
    const sim = refSim();
    invulnerable(sim);
    spawn(sim, 'enforcer', 18, 12, { awake: true });
    run(sim, actions(), 470);
    run(sim, actions({ moveX: 1 }), 1);
    run(sim, actions(), 100);
    expect(runState(sim).friction).toBe(0);
  });

  test('Far packs do not count: 960 steps still with the nearest awake enemy 14 m away leaves Friction unchanged', () => {
    const sim = refSim();
    invulnerable(sim);
    const pp = playerPos(sim);
    const far = spawn(sim, 'enforcer', pp.x + 14, pp.z, { awake: true });
    // Keep the awake enemy exactly 14 m away each step (it would otherwise chase the player).
    run(sim, actions(), 960, () => {
      far.set(Position, { x: pp.x + 14, z: pp.z });
    });
    expect(runState(sim).friction).toBe(0);
  });

  test('Empty sector exit: entering the tenement, killing nothing and travelling to the hub gives +15 unscripted_exit', () => {
    const sim = refSim();
    deployToSector(sim, 'tenement');
    expect(runState(sim).scene).toBe('tenement');
    expect(travel(sim, 'hub')).toBe(true);
    expect(runState(sim).friction).toBe(15);
    expect(frictionEvents(sim).some((ev) => ev.reason === 'unscripted_exit' && ev.delta === 15)).toBe(true);
  });

  test('Killing one enemy avoids it: one kill in a sector and then travelling to the hub leaves Friction unchanged', () => {
    const sim = refSim();
    deployToSector(sim, 'tenement');
    const pp = playerPos(sim);
    kill(sim, spawn(sim, 'standin', pp.x + 2, pp.z));
    expect(travel(sim, 'hub')).toBe(true);
    expect(runState(sim).friction).toBe(0);
  });

  test('Cap: Friction at 95 and a camera post breaks leaves Friction at 100', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 95 });
    breakProp(sim, cameraPosts(sim)[0] as NonNullable<ReturnType<typeof cameraPosts>[number]>);
    expect(runState(sim).friction).toBe(100);
  });
});

// ---------------------------------------------------------------------------------------------
describe('Friction persistence', () => {
  test('Death keeps Friction: dying at Friction 40 and respawning leaves 40', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 40 });
    killPlayer(sim);
    expect(runState(sim).flow).toBe('dead');
    respawn(sim);
    expect(runState(sim).friction).toBe(40);
  });

  test('Time does not heal: 36000 steps at Friction 40 with no new source leave 40', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 40 });
    run(sim, actions(), 36000);
    expect(runState(sim).friction).toBe(40);
  });

  test('Save keeps both meters: a save at Compliance 12 and Friction 40 loads with 12 and 40', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), compliance: 12, friction: 40 });
    const data = toSave(sim);
    const loaded = makeSim({ seed: 7, save: data });
    expect(runState(loaded).compliance).toBe(12);
    expect(runState(loaded).friction).toBe(40);
  });

  test('Redactions are not a payment: spending 3 Redactions at the Script Supervisor leaves Friction unchanged', () => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    sim.world.set(Run, { ...runState(sim), friction: 40 });
    const desk = sim.level.stations.find((s) => s.kind === 'supervisor');
    if (!desk) throw new Error('hub has no Script Supervisor');
    restock(sim.rng.loot, must(sim.world.get(VendorStock)), inv(sim), {
      level: 1,
      characterLevel: 6,
      deaths: 0,
    });
    placePlayer(sim, desk.x, desk.z);
    inv(sim).currencies.redactions = 3;
    run(sim, actions({ commands: [{ type: 'buy', station: 'supervisor', index: 0 }] }), 1);
    expect(runState(sim).friction).toBe(40);
    expect(inv(sim).currencies.redactions).toBeLessThan(3);
  });
});

// ---------------------------------------------------------------------------------------------
describe('What Friction does', () => {
  test('Reference values: tier 6 is gated below level 25 and scales linearly with Friction at level 25+', () => {
    for (const f of [0, 10, 25, 40, 50, 80, 100]) {
      for (const level of [1, 2, 10, 24]) {
        expect(tierWeights({ level, elite: false, friction: f })[6]).toBe(0);
      }
      const w = tierWeights({ level: 25, elite: false, friction: f })[6];
      expect(w).toBeCloseTo(0.0004 * (1 + 0.015 * f), 9);
    }
  });

  test('Reference values: tier 6 share of a level 25 drop (and 0 at level 1)', () => {
    const rows: [number, number][] = [
      [0, 0.04],
      [10, 0.046],
      [25, 0.055],
      [40, 0.064],
      [50, 0.07],
      [80, 0.088],
      [100, 0.1],
    ];
    for (const [f, sharePct] of rows) {
      expect(tierWeights({ level: 1, elite: false, friction: f })).toEqual({
        1: 1,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
        6: 0,
      });
      const w = tierWeights({ level: 25, elite: false, friction: f });
      const total = Object.values(w).reduce((a, b) => a + b, 0);
      expect(Math.abs((w[6] / total) * 100 - sharePct)).toBeLessThanOrEqual(1e-6);
    }
  });

  test('Reference values: Redaction chance per kill is Friction over 100 times 25 percent', () => {
    const n = 100_000;
    for (const [f, p] of [
      [10, 0.025],
      [100, 0.25],
    ] as const) {
      const se = Math.sqrt((p * (1 - p)) / n);
      expect(Math.abs(redactionRate(f, n) - p)).toBeLessThanOrEqual(4 * se);
    }
    expect(redactionRate(0, 20_000)).toBe(0);
  });

  test('Reference values: Redaction amount is 1 plus one per full 40 Friction', () => {
    const sim = refSim();
    const rng = createRng(77);
    const rows: [number, number][] = [
      [10, 1],
      [25, 1],
      [40, 2],
      [50, 2],
      [80, 3],
      [100, 3],
    ];
    for (const [f, amount] of rows) {
      const ctx = {
        enemyKind: 'enforcer' as const,
        elite: true,
        level: 1,
        characterLevel: 1,
        friction: f,
        compliance: 0,
        scripPct: 0,
      };
      const amounts: number[] = [];
      for (let i = 0; i < 2000; i++) {
        for (const d of rollDrops(rng, inv(sim), ctx)) if (d.what === 'redaction') amounts.push(d.amount);
      }
      expect(amounts.length).toBeGreaterThan(0);
      expect(new Set(amounts)).toEqual(new Set([amount]));
    }
  });

  test('Elites appear: 200 packs of 5 waking at Friction 100 promote about 250 enemies', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 100 });
    for (let p = 0; p < 200; p++) {
      for (let i = 0; i < 5; i++) {
        spawn(sim, 'standin', 2 + ((i * 4 + (p % 4)) % 20), 2 + (p % 20), { pack: p + 1 });
      }
    }
    for (let p = 0; p < 200; p++) wakePack(sim, p + 1);
    const elites = sim.world.query(Enemy).filter((e) => must(e.get(Enemy)).elite).length;
    expect(elites).toBeGreaterThanOrEqual(200);
    expect(elites).toBeLessThanOrEqual(300);
  });

  test('Reference values: elite promotion chance at Friction 40 is 10 percent', () => {
    const sim = refSim();
    sim.world.set(Run, { ...runState(sim), friction: 40 });
    for (let p = 0; p < 200; p++) {
      for (let i = 0; i < 5; i++) {
        spawn(sim, 'standin', 2 + ((i * 4 + (p % 4)) % 20), 2 + (p % 20), { pack: p + 1 });
      }
    }
    for (let p = 0; p < 200; p++) wakePack(sim, p + 1);
    const elites = sim.world.query(Enemy).filter((e) => must(e.get(Enemy)).elite).length;
    // 1000 enemies at 10 percent: expected 100, allow four standard deviations (about 38).
    expect(Math.abs(elites - 100)).toBeLessThanOrEqual(38);
  });

  test('Tier 6 weight is linear in Friction at level 25: Friction 25 and 50 give 0.00055 and 0.0007', () => {
    expect(tierWeights({ level: 25, elite: false, friction: 0 })[6]).toBeCloseTo(0.0004, 9);
    expect(tierWeights({ level: 25, elite: false, friction: 25 })[6]).toBeCloseTo(0.00055, 9);
    expect(tierWeights({ level: 25, elite: false, friction: 50 })[6]).toBeCloseTo(0.0007, 9);
  });

  test('Level 25+ unlocks tier 6 with Friction boost: 20000 tier rolls at level 25 and Friction 100 give about 20 Artifact (tier 6)', () => {
    const rng = createRng(99);
    for (const level of [1, 24]) {
      let gated = 0;
      for (let i = 0; i < 2000; i++) {
        if (rollTier(rng, { level, elite: false, friction: 100 }) === 6) gated++;
      }
      expect(gated).toBe(0);
    }
    let six = 0;
    for (let i = 0; i < 20_000; i++) {
      if (rollTier(rng, { level: 25, elite: false, friction: 100 }) === 6) six++;
    }
    expect(six).toBeGreaterThanOrEqual(8);
    expect(six).toBeLessThanOrEqual(40);
  });

  test('Redaction amounts: a Redaction dropped at Friction 85 has amount 3', () => {
    const sim = refSim();
    const rng = createRng(85);
    const ctx = {
      enemyKind: 'enforcer' as const,
      elite: true,
      level: 1,
      characterLevel: 1,
      friction: 85,
      compliance: 0,
      scripPct: 0,
    };
    const amounts: number[] = [];
    for (let i = 0; i < 500; i++) {
      for (const d of rollDrops(rng, inv(sim), ctx)) if (d.what === 'redaction') amounts.push(d.amount);
    }
    expect(amounts.length).toBeGreaterThan(0);
    expect(amounts.every((a) => a === 3)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
describe('Interface decay labels', () => {
  test('Reference values: health label below 0.35 and from 0.35 to below 0.6 reads INTEGRITY', () => {
    expect(labelsFor(0.2).health).toBe('INTEGRITY');
    expect(labelsFor(0.4).health).toBe('INTEGRITY');
    expect(labelsFor(0.55).health).toBe('INTEGRITY');
  });

  test('Reference values: health label from 0.6 to 0.8 reads COHERENCE', () => {
    expect(labelsFor(0.7).health).toBe('COHERENCE');
  });

  test('Reference values: health label above 0.8 reads CHASSIS COHERENCE', () => {
    expect(labelsFor(0.9).health).toBe('CHASSIS COHERENCE');
  });

  test('Reference values: energy label below 0.35 reads STAMINA', () => {
    expect(labelsFor(0.2).energy).toBe('STAMINA');
  });

  test('Reference values: energy label from 0.35 to 0.8 reads STAMINA and above 0.8 reads NEURAL LOAD', () => {
    expect(labelsFor(0.4).energy).toBe('STAMINA');
    expect(labelsFor(0.9).energy).toBe('NEURAL LOAD');
  });

  test('Reference values: compliance label below 0.6 reads RATING', () => {
    expect(labelsFor(0.2).compliance).toBe('RATING');
    expect(labelsFor(0.4).compliance).toBe('RATING');
    expect(labelsFor(0.55).compliance).toBe('RATING');
  });

  test('Reference values: compliance label from 0.6 to 0.8 reads SYNC', () => {
    expect(labelsFor(0.7).compliance).toBe('SYNC');
  });

  test('Reference values: compliance label above 0.8 reads SYNC DRIFT', () => {
    expect(labelsFor(0.9).compliance).toBe('SYNC DRIFT');
  });

  test('Reference values: minimap uses shapes up to 0.8 and stage marks above', () => {
    expect(labelsFor(0.2).dots).toBe('shapes');
    expect(labelsFor(0.7).dots).toBe('shapes');
    expect(labelsFor(0.9).dots).toBe('marks');
  });

  test('Reference values: damage number prefix is none up to 0.8', () => {
    expect(labelsFor(0.2).floatPrefix).toBe('');
    expect(labelsFor(0.8).floatPrefix).toBe('');
  });

  test('Reference values: damage number prefix above 0.8 is "Δ "', () => {
    expect(labelsFor(0.9).floatPrefix).toBe('Δ ');
  });

  test('Reference values: the Friction label always reads ENTROPY', () => {
    for (const d of [0, 0.5, 0.9]) expect(labelsFor(d).friction).toBe('ENTROPY');
  });

  test('Labels leak: decay above 0.8 makes the health label read CHASSIS COHERENCE', () => {
    expect(labelsFor(0.85).health).toBe('CHASSIS COHERENCE');
  });

  test('Boundaries: decay 0.8 reads COHERENCE and 0.81 reads CHASSIS COHERENCE', () => {
    expect(labelsFor(0.8).health).toBe('COHERENCE');
    expect(labelsFor(0.81).health).toBe('CHASSIS COHERENCE');
  });

  test('Slip at 0.35: energy label at 0.34 reads STAMINA', () => {
    expect(labelsFor(0.34).energy).toBe('STAMINA');
  });

  test('Slip at 0.35: energy label at 0.35 still reads STAMINA (it changes only above 0.8)', () => {
    expect(labelsFor(0.35).energy).toBe('STAMINA');
  });

  test('Clamp and garbage: -3 reads as 0, 7 as 1, NaN as 0', () => {
    expect(labelsFor(-3)).toEqual(labelsFor(0));
    expect(labelsFor(7)).toEqual(labelsFor(1));
    expect(labelsFor(Number.NaN)).toEqual(labelsFor(0));
    expect(labelsFor(-3).health).toBe('INTEGRITY');
  });

  test('Marks at high decay: decay 0.9 and an elite on the minimap draws the text [PRIME]', () => {
    const texts: string[] = [];
    const ctx = {
      fillStyle: '',
      fillText: (t: string) => {
        texts.push(t);
      },
    } as unknown as CanvasRenderingContext2D;
    const dot = { x: 0, z: 0, kind: 'elite' } as MinimapDot;
    expect(labelsFor(0.9).dots).toBe('marks');
    drawMark(ctx, dot, 0, 0);
    expect(texts).toEqual(['[PRIME]']);
  });

  test('Marks at high decay: the stage mark table is enemy [TGT], elite [PRIME], drop [CACHE], station [NODE], exit [GATE]', () => {
    expect(STAGE_MARKS).toEqual({
      enemy: '[TGT]',
      elite: '[PRIME]',
      drop: '[CACHE]',
      station: '[NODE]',
      exit: '[GATE]',
    });
  });

  test.todo('Reduced motion - decay overlay (effects.ts) builds DOM elements, no DOM in Node tests');
});

describe('Interface decay input', () => {
  test.todo('Zero at the start - decay mapping lives inline in src/game/game.ts, not exported');
  test.todo('Monotonic in Friction - decay mapping lives inline in src/game/game.ts, not exported');
  test.todo('Bounded - decay mapping lives inline in src/game/game.ts, not exported');
  test.todo('Store is the only channel - HUD render path needs the DOM');
});

describe('Meter display', () => {
  test.todo('Meter values - createMeters builds DOM elements (src/game/hud/bars.ts), no DOM in Node tests');
  test.todo('Float on gain - floating text is added inside the hudSync closure (src/game/hudSync.ts)');
  test.todo('Float on friction - floating text is added inside the hudSync closure (src/game/hudSync.ts)');
  test.todo('Text equals fill - createMeters builds DOM elements (src/game/hud/bars.ts)');
});
