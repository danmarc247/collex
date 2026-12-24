/**
 * Sector V enemy and boss behaviours in the running game: every test marks a level as a Sector V
 * zone and only calls step(), so it fails when the behaviour is not wired into the simulation.
 */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { BARRAGE_WARN_STEPS } from '../../../src/sim/systems/arbiterBarrage';
import { damageEnemy, hurtPlayer, spawnEnemy } from '../../../src/sim/systems/combat';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  forceSector5Affix,
  readSector5Behaviours,
  SECTOR5_BEHAVIOUR,
  SECTOR5_ZONES,
  type Sector5Zone,
} from '../../../src/sim/systems/sector5Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, Position, Projectile } from '../../../src/sim/world/traits';
import { must, refSim } from './helpers';

const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

/** The flat reference level as a Sector V zone, without enemies of its own. */
function arena(zone: Sector5Zone = 'splintered_web', seed = 7): SimInternal {
  const sim = refSim(seed) as SimInternal;
  sims.push(sim);
  sim.level.tilesetId = zone;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  return sim;
}
const playerPos = (sim: SimInternal) => must(sim.player?.get(Position));
const hpOf = (e: Entity) => e.get(Health)?.hp ?? 0;
const state = (sim: SimInternal, e: Entity) => must(readSector5Behaviours(sim)?.enemies.get(e));
const hit = { dirX: 1, dirZ: 0, knockback: 0, stagger: 0 };

/** An awake enemy `dist` metres along +x from the player, facing the player. */
function foe(sim: SimInternal, kind: EnemyKind, dist: number, elite = false): Entity {
  const p = playerPos(sim);
  return spawnEnemy(sim, kind, p.x + dist, p.z, {
    pack: 500,
    elite,
    level: 20,
    awake: true,
    angle: -Math.PI / 2,
  });
}
function heal(sim: SimInternal): void {
  sim.player?.set(Health, { hp: 90_000, max: 90_000 });
}
/** Steps the game with a player who cannot die; `each` sees the events of every step. */
function run(sim: SimInternal, n: number, each: () => void = () => {}): void {
  for (let i = 0; i < n; i++) {
    heal(sim);
    step(sim, noActions());
    each();
  }
}
/** Keeps the player on one spot. */
function hold(sim: SimInternal, at: { x: number; z: number }): void {
  sim.player?.set(Position, { x: at.x, z: at.z });
}
const zone = (sim: SimInternal) => must(readSector5Behaviours(sim));
const abilities = (sim: SimInternal, action: string) =>
  sim.events.filter((ev) => ev.type === 'enemy_ability' && ev.action === action).length;

describe('Synaptic Weaver', () => {
  test('a tether is warned, builds anomaly up and never hurts by itself', () => {
    const sim = arena();
    foe(sim, 'drone', 6);
    const at = { ...playerPos(sim) };
    let warned = -1;
    let fired = -1;
    let tick = 0;
    run(sim, 200, () => {
      tick++;
      hold(sim, at);
      const st = [...zone(sim).enemies.values()][0];
      if (warned < 0 && st?.tether) warned = tick;
      if (fired < 0 && abilities(sim, 'tether') > 0) {
        fired = tick;
        expect(zone(sim).anomalyBuildup).toBeGreaterThan(0);
      }
    });
    expect(warned).toBeGreaterThan(0);
    expect(fired - warned).toBe(32);
  });

  test('a tether misses a player who left its line', () => {
    const sim = arena();
    const e = foe(sim, 'drone', 6);
    const at = { ...playerPos(sim) };
    run(sim, 200, () => hold(sim, { x: at.x, z: state(sim, e).tether ? at.z + 3 : at.z }));
    expect(zone(sim).anomalyStacks).toBe(0);
    expect(zone(sim).anomalyBuildup).toBe(0);
  });

  test('blinks closer when the player is far away', () => {
    const sim = arena();
    const e = foe(sim, 'drone', 12);
    const at = { ...playerPos(sim) };
    let after = -1;
    run(sim, 150, () => {
      hold(sim, at);
      if (after < 0 && abilities(sim, 'blink') > 0) {
        const p = must(e.get(Position));
        after = Math.hypot(p.x - at.x, p.z - at.z);
      }
    });
    expect(after).toBeGreaterThan(5);
    expect(after).toBeLessThan(7);
  });

  test('anomaly stacks raise damage taken and fade', () => {
    const sim = arena();
    run(sim, 1);
    const p = playerPos(sim);
    const loss = () => {
      heal(sim);
      hurtPlayer(sim, 1000, p.x + 1, p.z, 0, null);
      return 90_000 - hpOf(must(sim.player));
    };
    const plain = loss();
    zone(sim).anomalyStacks = 5;
    zone(sim).anomalyFade = SECTOR5_BEHAVIOUR.anomalyFadeSteps;
    expect(loss() / plain).toBeCloseTo(1.25, 1);
    run(sim, SECTOR5_BEHAVIOUR.anomalyFadeSteps);
    expect(zone(sim).anomalyStacks).toBe(0);
  });
});

describe('Astrolabe Arbiter', () => {
  test('the shield deflects all damage until it breaks, then 8 bolts follow a warning', () => {
    const sim = arena('astrolabe_abyss');
    const e = foe(sim, 'heretic', 10);
    run(sim, 1);
    const hp = hpOf(e);
    damageEnemy(sim, e, 10, hit);
    expect(hpOf(e)).toBe(hp);
    expect(state(sim, e).shield).toBeGreaterThan(0);
    damageEnemy(sim, e, 1e6, hit);
    expect(hpOf(e)).toBe(hp);
    expect(state(sim, e).shield).toBe(0);
    let at = -1;
    let warned = 0;
    for (let i = 1; i <= 120 && at < 0; i++) {
      const before = [...sim.world.query(Projectile)].length;
      run(sim, 1);
      warned = Math.max(warned, state(sim, e).barrageIn);
      if (abilities(sim, 'barrage') > 0) {
        at = i;
        expect([...sim.world.query(Projectile)].length - before).toBeGreaterThanOrEqual(8);
      }
    }
    // it takes its turn first, and a hard hit warns longer
    expect(at).toBeGreaterThanOrEqual(BARRAGE_WARN_STEPS);
    expect(warned).toBeGreaterThanOrEqual(BARRAGE_WARN_STEPS);
    damageEnemy(sim, e, 10, hit);
    expect(hpOf(e)).toBeLessThan(hp);
  });

  test('the shield comes back only after 210 steps without a hit', () => {
    const sim = arena('astrolabe_abyss');
    const e = foe(sim, 'enforcer', 10);
    run(sim, 1);
    damageEnemy(sim, e, 1e6, hit);
    run(sim, 200);
    expect(state(sim, e).shield).toBe(0);
    run(sim, 30);
    expect(state(sim, e).shield).toBeGreaterThan(0);
  });
});

describe('Void Fracture Hound', () => {
  test('a warned pounce hits and leaves a field that slows for 60 steps', () => {
    const sim = arena('synaptic_cortex');
    const e = foe(sim, 'runner', 5);
    const at = { ...playerPos(sim) };
    let landed = -1;
    for (let i = 0; i < 300 && landed < 0; i++) {
      run(sim, 1, () => hold(sim, at));
      if (abilities(sim, 'pounce') > 0) landed = i;
    }
    expect(landed).toBeGreaterThan(0);
    expect(hpOf(must(sim.player))).toBeLessThan(90_000);
    expect(zone(sim).fields).toHaveLength(1);
    e.destroy();
    run(sim, 59);
    expect(zone(sim).fields).toHaveLength(1);
    run(sim, 1);
    expect(zone(sim).fields).toHaveLength(0);
  });

  test('a player inside a distortion field walks slower', () => {
    const walked = (slowPct: number) => {
      const sim = arena();
      run(sim, 1);
      const from = { ...playerPos(sim) };
      const a = noActions();
      a.moveX = 1;
      for (let i = 0; i < 40; i++) {
        zone(sim).fields = [
          { id: 'test', x: from.x, y: from.z, radiusMeters: 30, remainingSteps: 60, slowPct },
        ];
        step(sim, a);
      }
      return Math.abs(playerPos(sim).x - from.x);
    };
    expect(walked(0.45)).toBeLessThan(walked(0) * 0.7);
  });

  test('a swarm shares one budget of pounces', () => {
    const sim = arena();
    const p = { ...playerPos(sim) };
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      spawnEnemy(sim, 'runner', p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5, {
        pack: 500,
        elite: false,
        level: 20,
        awake: true,
      });
    }
    const at: number[] = [];
    const was = new Set<Entity>();
    let tick = 0;
    // hounds that wait for their turn walk up to the player, too near for a pounce: keep them away
    run(sim, 900, () => {
      tick++;
      hold(sim, p);
      for (const [e, st] of zone(sim).enemies) {
        const at = must(e.get(Position));
        const d = Math.hypot(at.x - p.x, at.z - p.z);
        if (st.pounce || d > 4 || d < 1e-6) continue;
        e.set(Position, { x: p.x + ((at.x - p.x) / d) * 5, z: p.z + ((at.z - p.z) / d) * 5 });
      }
      for (const [e, st] of zone(sim).enemies) {
        if (st.pounce && !was.has(e)) at.push(tick);
        if (st.pounce) was.add(e);
        else was.delete(e);
      }
    });
    expect(at.length).toBeGreaterThan(3);
    for (const t of at) {
      const n = at.filter((u) => u >= t && u < t + SECTOR5_BEHAVIOUR.pounceWindowSteps).length;
      expect(n).toBeLessThanOrEqual(SECTOR5_BEHAVIOUR.pounceMax);
    }
  });
});

describe('Elite affixes', () => {
  test('every elite carries exactly one Sector V affix', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 8, true);
    run(sim, 1);
    expect(state(sim, e).affix).toBeTruthy();
  });

  test('Collapse Catalyst explodes a fixed time after its death', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 2, true);
    run(sim, 1);
    forceSector5Affix(sim, e, 'collapse_catalyst');
    e.destroy();
    let hurtAt = -1;
    for (let i = 1; i <= 90 && hurtAt < 0; i++) {
      run(sim, 1);
      if (hpOf(must(sim.player)) < 90_000) hurtAt = i;
    }
    expect(hurtAt).toBeGreaterThanOrEqual(SECTOR5_BEHAVIOUR.deathBlastSteps);
    expect(hurtAt).toBeLessThanOrEqual(SECTOR5_BEHAVIOUR.deathBlastSteps + 2);
  });

  test('Paradox-Tethered sends part of an ailment back to the player', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 8, true);
    run(sim, 1);
    forceSector5Affix(sim, e, 'paradox_tethered');
    sim.events.length = 0;
    damageEnemy(sim, e, 5, { ...hit, ailments: { shock: 4 } });
    expect(sim.events.some((ev) => (ev.type as string) === 'ailmentBuildup')).toBe(true);
  });
});

describe('Zone bosses', () => {
  test.each(SECTOR5_ZONES)('%s: helpers come once at each phase change', (id) => {
    const sim = arena(id);
    const boss = foe(sim, 'understudy', 8);
    run(sim, 1);
    const { max } = must(boss.get(Health));
    let helpers = 0;
    for (const share of [0.6, 0.3]) {
      boss.set(Health, { hp: max * share, max });
      run(sim, 1);
      const now = [...sim.world.query(Enemy)].length - 1;
      expect(now).toBeGreaterThan(helpers);
      run(sim, 60, () => boss.set(Health, { hp: max * share, max }));
      expect([...sim.world.query(Enemy)].length - 1).toBe(now);
      helpers = now;
    }
  });
});

describe('Isolation and determinism', () => {
  test('outside Sector V there is no behaviour state', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sims.push(sim);
    run(sim, 3);
    expect(readSector5Behaviours(sim)).toBeUndefined();
  });

  test('two runs with the same seed match after 1000 steps', () => {
    const play = () => {
      const sim = arena('splintered_web', 42);
      foe(sim, 'understudy', 8);
      foe(sim, 'enforcer', 6, true);
      foe(sim, 'heretic', 9);
      foe(sim, 'runner', 5);
      foe(sim, 'drone', 7);
      const a = noActions();
      for (let i = 0; i < 1000; i++) {
        a.attack = i % 3 !== 0;
        a.moveX = [1, 0, -1, 0][(i >> 5) & 3] as number;
        heal(sim);
        step(sim, a);
      }
      const rows = [...sim.world.query(Enemy, Position, Health)].map((e) => [
        e.get(Position)?.x,
        e.get(Position)?.z,
        hpOf(e),
        readSector5Behaviours(sim)?.enemies.get(e)?.shield,
      ]);
      return { rows, stacks: readSector5Behaviours(sim)?.anomalyStacks, summary: summarize(sim) };
    };
    const first = play();
    expect(first.rows.length).toBeGreaterThan(0);
    expect(play()).toEqual(first);
  });
});
