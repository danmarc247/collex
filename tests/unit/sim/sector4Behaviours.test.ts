/**
 * Sector IV enemy and boss behaviours in the running game: every test marks a level as a Sector IV
 * zone and only calls step(), so it fails when the behaviour is not wired into the simulation.
 */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { type AudioRoutingEvent, resolveSound } from '../../../src/engine/audio/sounds';
import { createSim, destroySim } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { onBossDamaged, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy, hurtPlayer, spawnEnemy } from '../../../src/sim/systems/combat';
import { DEATH_BLAST_WARN_STEPS } from '../../../src/sim/systems/deathBlasts';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  forceSector4Affix,
  readSector4Behaviours,
  SECTOR4_BEHAVIOUR,
  SECTOR4_ZONES,
  type Sector4Zone,
} from '../../../src/sim/systems/sector4Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import {
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
} from '../../../src/sim/world/traits';
import { must, refSim, spawn } from './helpers';

const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

/** The flat reference level as a Sector IV zone, without enemies of its own. */
function arena(zone: Sector4Zone = 'white_void', seed = 7): SimInternal {
  const sim = refSim(seed) as SimInternal;
  sims.push(sim);
  sim.level.tilesetId = zone;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  return sim;
}
const playerPos = (sim: SimInternal) => must(sim.player?.get(Position));
const hpOf = (e: Entity) => e.get(Health)?.hp ?? 0;
const state = (sim: SimInternal, e: Entity) => must(readSector4Behaviours(sim)?.enemies.get(e));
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
/** Keeps an enemy where it is: it stands still again after every step. */
function pin(e: Entity, x: number, z: number, angle = -Math.PI / 2): void {
  e.set(Position, { x, z });
  e.set(PrevPosition, { x, z });
  e.set(Facing, { angle, prev: angle });
}
const abilities = (sim: SimInternal, action: string) =>
  sim.events.filter((ev) => ev.type === 'enemy_ability' && ev.action === action).length;

describe('Drafting drone', () => {
  test('fires a volley of three bolts at the player within its cooldown', () => {
    const sim = arena();
    foe(sim, 'drone', 7);
    let volleys = 0;
    let most = 0;
    run(sim, 150, () => {
      volleys += abilities(sim, 'suppression_volley');
      most = Math.max(most, [...sim.world.query(Projectile)].length);
    });
    expect(volleys).toBeGreaterThan(0);
    expect(most).toBeGreaterThanOrEqual(3);
  });

  test('aims ahead of a player who walks across its line, on either side', () => {
    /** The z part of the first marked direction, with the player walking along z. */
    const marked = (moveZ: number): number => {
      const sim = arena();
      const p = { ...playerPos(sim) };
      const drone = foe(sim, 'drone', 7);
      for (let i = 0; i < 300; i++) {
        heal(sim);
        step(sim, { ...noActions(), moveZ });
        const mark = sim.events.find((ev) => ev.type === 'telegraph' && ev.archetype === 'drafting_drone');
        if (mark?.type === 'telegraph') return Math.cos(mark.angle ?? Number.NaN);
        // The same spot every step: only the walking speed differs between the runs.
        sim.player?.set(Position, p);
        pin(drone, p.x + 7, p.z);
      }
      return Number.NaN;
    };
    expect(marked(0)).toBeCloseTo(0, 2);
    expect(marked(1)).toBeGreaterThan(0.1);
    expect(marked(-1)).toBeLessThan(-0.1);
  });

  test('a swarm shares one budget of volleys', () => {
    const sim = arena();
    const p = playerPos(sim);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      spawn(sim, 'drone', p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5, { level: 20, awake: true });
    }
    const at: number[] = [];
    let tick = 0;
    // every drone gets a normal shot first, one after the other
    run(sim, 900, () => {
      tick++;
      for (let i = abilities(sim, 'suppression_volley'); i > 0; i--) at.push(tick);
    });
    expect(at.length).toBeGreaterThan(3);
    for (const t of at) {
      const inWindow = at.filter((u) => u >= t && u < t + SECTOR4_BEHAVIOUR.volleyWindowSteps).length;
      expect(inWindow).toBeLessThanOrEqual(SECTOR4_BEHAVIOUR.volleyMax);
    }
  });
});

describe('Cryo-Lock Warden', () => {
  test('the shield takes frontal damage, not damage from behind', () => {
    const sim = arena();
    const e = foe(sim, 'enforcer', 4);
    run(sim, 1);
    const p = must(e.get(Position));
    pin(e, p.x, p.z);
    const hp = hpOf(e);
    damageEnemy(sim, e, 20, hit);
    expect(hpOf(e)).toBe(hp);
    expect(state(sim, e).shield).toBeLessThan(state(sim, e).shieldMax);
    damageEnemy(sim, e, 20, { ...hit, dirX: -1 });
    expect(hpOf(e)).toBeLessThan(hp);
  });

  test('a freezing pulse is announced, then chills and slows a player in its radius', () => {
    const sim = arena();
    const e = foe(sim, 'enforcer', 3);
    const p = must(e.get(Position));
    const own = playerPos(sim);
    let warned = -1;
    let pulsed = -1;
    let tick = 0;
    run(sim, 200, () => {
      tick++;
      pin(e, p.x, p.z);
      // its melee hits would push the player out of the radius
      sim.player?.set(Position, { x: own.x, z: own.z });
      if (warned < 0 && state(sim, e).pulseIn > 0) warned = tick;
      if (pulsed < 0 && abilities(sim, 'cryo_pulse') > 0) {
        pulsed = tick;
        expect(readSector4Behaviours(sim)?.chill).toBeGreaterThan(0);
      }
    });
    expect(warned).toBeGreaterThan(0);
    expect(pulsed - warned).toBe(SECTOR4_BEHAVIOUR.pulseTelegraphSteps);
  });

  test('without its shield it releases no pulse', () => {
    const sim = arena();
    const e = foe(sim, 'enforcer', 3);
    run(sim, 1);
    state(sim, e).shield = 0;
    let pulses = 0;
    run(sim, 300, () => {
      pulses += abilities(sim, 'cryo_pulse');
    });
    expect(pulses).toBe(0);
  });

  test('a chilled player walks slower', () => {
    const walked = (chill: number) => {
      const sim = arena();
      run(sim, 1);
      const from = playerPos(sim).x;
      const a = noActions();
      a.moveX = 1;
      for (let i = 0; i < 40; i++) {
        must(readSector4Behaviours(sim)).chill = chill;
        step(sim, a);
      }
      return Math.abs(playerPos(sim).x - from);
    };
    expect(walked(90)).toBeLessThan(walked(0) * 0.75);
  });
});

describe('Vellum Phantom', () => {
  test('an ambush from the cloak drops it, hits harder and leaves the player vulnerable', () => {
    const sim = arena();
    const e = foe(sim, 'runner', 1.5);
    run(sim, 1);
    expect(state(sim, e).cloaked).toBe(true);
    const p = playerPos(sim);
    const loss = (source: Entity | null) => {
      heal(sim);
      sim.player?.set(Player, { ...must(sim.player.get(Player)), iframes: 0 });
      hurtPlayer(sim, 200, p.x + 1, p.z, 0, source);
      return 90_000 - hpOf(must(sim.player));
    };
    const plain = loss(null);
    const ambush = loss(e);
    expect(ambush).toBeGreaterThan(plain * 1.5);
    expect(state(sim, e).cloaked).toBe(false);
    const vulnerable = loss(null);
    expect(vulnerable).toBeGreaterThan(plain);
    expect(vulnerable).toBeLessThan(ambush);
  });
});

describe('Monochrome Auditor', () => {
  test('drains energy and refills its barrier; a second auditor drains no faster', () => {
    const drained = (count: number) => {
      const sim = arena();
      const all = Array.from({ length: count }, (_, i) => foe(sim, 'heretic', 3 + i));
      run(sim, 1);
      const before = must(all[0]);
      const barrier = state(sim, before).shield;
      sim.player?.set(Player, { ...must(sim.player.get(Player)), energy: 60 });
      run(sim, 30);
      expect(state(sim, before).shield).toBeGreaterThan(barrier);
      return 60 - must(sim.player?.get(Player)).energy;
    };
    const one = drained(1);
    expect(one).toBeGreaterThan(0);
    expect(drained(3)).toBeCloseTo(one, 5);
  });
});

describe('Elite affixes', () => {
  test('every elite carries exactly one Sector IV affix', () => {
    const sim = arena('schematic_vellum');
    const e = foe(sim, 'enforcer', 8, true);
    run(sim, 1);
    expect(state(sim, e).affix).toBeTruthy();
  });

  test('Volatile: the blast comes a fixed time after the death', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 2, true);
    run(sim, 1);
    forceSector4Affix(sim, e, 'volatile');
    e.destroy();
    let hurtAt = -1;
    for (let i = 1; i <= 90 && hurtAt < 0; i++) {
      run(sim, 1);
      if (hpOf(must(sim.player)) < 90_000) hurtAt = i;
    }
    expect(hurtAt).toBeGreaterThanOrEqual(DEATH_BLAST_WARN_STEPS);
    expect(hurtAt).toBeLessThanOrEqual(DEATH_BLAST_WARN_STEPS + 2);
  });

  test('Reinforced: its shield takes the damage first', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 4, true);
    run(sim, 1);
    forceSector4Affix(sim, e, 'reinforced');
    const hp = hpOf(e);
    damageEnemy(sim, e, 20, hit);
    expect(hpOf(e)).toBe(hp);
    state(sim, e).affixShield = 0;
    damageEnemy(sim, e, 20, hit);
    expect(hpOf(e)).toBeLessThan(hp);
  });

  test('Bleached Stasis: immune for 45 of 210 steps', () => {
    const sim = arena();
    const e = foe(sim, 'standin', 8, true);
    run(sim, 1);
    forceSector4Affix(sim, e, 'bleached_stasis');
    let immune = 0;
    run(sim, 210, () => {
      const max = must(e.get(Health)).max;
      e.set(Health, { hp: max, max });
      state(sim, e).affixShield = 0;
      damageEnemy(sim, e, 40, hit);
      if (hpOf(e) === max) immune++;
    });
    expect(immune).toBe(45);
  });
});

describe('Bosses', () => {
  test.each(SECTOR4_ZONES)('%s: each new stage gives immunity, clears hazards and calls helpers', (zone) => {
    const sim = arena(zone);
    const boss = foe(sim, 'understudy', 8);
    run(sim, 1);
    const max = must(boss.get(Health)).max;
    let helpers = 0;
    // the capstone has three phases, the other bosses four stages
    const shares = zone === 'frost_monolith' ? [0.49, 0.2] : [0.74, 0.49, 0.24];
    for (const share of shares) {
      must(readSector4Behaviours(sim)).hazards.push({
        x: 0,
        z: 0,
        radius: 1,
        damage: 1,
        steps: 500,
        source: boss,
      } as never);
      boss.set(Health, { hp: max * share, max });
      run(sim, 1);
      expect(readSector4Behaviours(sim)?.hazards).toHaveLength(0);
      expect(state(sim, boss).immuneSteps).toBeGreaterThan(0);
      const hp = hpOf(boss);
      damageEnemy(sim, boss, 500, hit);
      expect(hpOf(boss)).toBe(hp);
      const now = [...sim.world.query(Enemy)].length - 1;
      expect(now).toBeGreaterThan(helpers);
      helpers = now;
      run(sim, 100, () => boss.set(Health, { hp, max }));
      expect(state(sim, boss).immuneSteps).toBe(0);
    }
  });

  test('the overexposure sweep warns for 90 steps before it burns', () => {
    const sim = arena('white_void');
    const boss = foe(sim, 'understudy', 6);
    let start = -1;
    let fired = -1;
    let tick = 0;
    run(sim, 700, () => {
      tick++;
      const stage = state(sim, boss).sweep?.stage;
      if (start < 0 && stage === 'telegraph') start = tick;
      if (fired < 0 && stage !== undefined && stage !== 'telegraph') fired = tick;
    });
    expect(start).toBeGreaterThan(0);
    expect(fired - start).toBeGreaterThanOrEqual(89);
    expect(fired - start).toBeLessThanOrEqual(91);
  });
});

describe('Isolation and determinism', () => {
  test('outside Sector IV there is no behaviour state', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' }) as SimInternal;
    sims.push(sim);
    run(sim, 3);
    expect(readSector4Behaviours(sim)).toBeUndefined();
  });

  test('two runs with the same seed match after 1000 steps', () => {
    const play = () => {
      const sim = arena('white_void', 42);
      foe(sim, 'understudy', 8);
      foe(sim, 'enforcer', 6, true);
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
        readSector4Behaviours(sim)?.enemies.get(e)?.shield,
      ]);
      return { rows, chill: readSector4Behaviours(sim)?.chill, summary: summarize(sim) };
    };
    const first = play();
    expect(first.rows.length).toBeGreaterThan(0);
    expect(play()).toEqual(first);
  });
});

test('Sector 4 skips extra shared phase shifts at 66 and 33 percent', () => {
  const sim = arena('frost_monolith');
  const boss = foe(sim, 'understudy', 8);
  const live = registerLiveBoss(sim, boss, { zoneId: 'frost_monolith' });
  expect(live.sector).toBe(4);
  for (const hp of [65, 32]) {
    boss.set(Health, { hp: hp + 2, max: 100 });
    run(sim, 100);
    const shifts = live.phaseShiftHistory.length;
    expect(onBossDamaged(sim, boss, hp, 100)).toBeNull();
    expect(live.invulnTicks).toBe(0);

    boss.set(Health, { hp, max: 100 });
    run(sim, 2);
    expect(live.phaseShiftHistory).toHaveLength(shifts);
    expect(live.phase).toBe(hp === 65 ? 1 : 2);
    expect(live.sequencer.phase).toBe(live.phase);
    expect(live.invulnTicks).toBe(readSector4Behaviours(sim)?.enemies.get(boss)?.immuneSteps);
    run(sim, 100);
  }
});

test.each([
  ['white_void', 'coral'],
  ['schematic_vellum', 'compass'],
  ['frost_monolith', 'colossus'],
] as const)('the boss of %s changes phase with its own sound', (zone, set) => {
  const sim = arena(zone);
  const boss = foe(sim, 'understudy', 8);
  registerLiveBoss(sim, boss, { zoneId: zone });
  run(sim, 2);
  boss.set(Health, { hp: 49, max: 100 });
  const heard: AudioRoutingEvent[] = [];
  run(sim, 5, () => {
    for (const ev of sim.events) {
      if (ev.type === 'boss' && ev.action === 'phase') heard.push(ev as AudioRoutingEvent);
    }
  });
  expect(heard).toHaveLength(1);
  // The intercom goes by the model, the sound by the boss of the zone.
  expect(heard[0]).toMatchObject({ kind: 'ink_colossus' });
  expect(resolveSound(heard[0] as AudioRoutingEvent)).toContain(set);
});
