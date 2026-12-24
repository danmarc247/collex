/** Spec combat-fairness for the abilities that Sectors III to V run next to the normal attacks. */
import type { Entity } from 'koota';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { ACT4_ENEMY_ROSTER } from '../../../src/sim/enemies/act4BleachRoster';
import { ACT5_ENEMY_ROSTER } from '../../../src/sim/enemies/act5CollapseRoster';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { getActiveLiveBossTelegraphs, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { enemyFightLevel, spawnEnemy } from '../../../src/sim/systems/combat';
import { readDamageHistory } from '../../../src/sim/systems/damageHistory';
import { DEATH_BLAST_WARN_STEPS } from '../../../src/sim/systems/deathBlasts';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { HIT_LIMITS } from '../../../src/sim/systems/hitLimits';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  MARK_GAP_STEPS,
  MARKED_ATTACK_RANGE,
  MAX_MARKED_ATTACKS,
} from '../../../src/sim/systems/markedAttacks';
import { forceSector3Affix } from '../../../src/sim/systems/sector3Behaviours';
import { forceSector4Affix, readSector4Behaviours } from '../../../src/sim/systems/sector4Behaviours';
import { forceSector5Affix, readSector5Behaviours } from '../../../src/sim/systems/sector5Behaviours';
import * as passives from '../../../src/sim/systems/survivalPassives';
import { ENEMY, ENEMY_STATS, PLAYER } from '../../../src/sim/tuning';
import { noActions } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { Enemy, Health, Position, Projectile, Run } from '../../../src/sim/world/traits';
import { must, refSim, runState } from './helpers';

const LEVEL = 30;

type Telegraph = Extract<SimEvent, { type: 'telegraph' }>;
const TETHER = ACT5_ENEMY_ROSTER.synaptic_weaver.mechanic as { tetherRangeMeters: number };
const PULSE = ACT4_ENEMY_ROSTER.cryo_lock_warden.mechanic as { pulseRadiusMeters: number };
/** Tether and chill pulse deal no damage. Every mark names its enemy, so their reach tells them apart. */
const isHarmless = (mark: Telegraph) =>
  (mark.archetype === 'synaptic_weaver' && mark.range === TETHER.tetherRangeMeters) ||
  (mark.archetype === 'cryo_lock_warden' && mark.range === PULSE.pulseRadiusMeters);
const isVolley = (mark: Telegraph) =>
  mark.archetype === 'drafting_drone' && mark.range === ACT4_ENEMY_ROSTER.drafting_drone.attackRange;
/** The flat reference level as a late zone, without enemies of its own. */
function arena(zone: string): SimInternal {
  const sim = refSim(7) as SimInternal;
  sim.level.tilesetId = zone;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  return sim;
}
const playerPos = (sim: SimInternal) => must(sim.player?.get(Position));

function foe(sim: SimInternal, kind: EnemyKind, x: number, z: number, elite = false): Entity {
  const p = playerPos(sim);
  return spawnEnemy(sim, kind, p.x + x, p.z + z, {
    pack: 500,
    elite,
    level: LEVEL,
    awake: true,
    angle: Math.atan2(-x, -z),
  });
}
function ring(sim: SimInternal, kinds: readonly EnemyKind[], n: number, r: number): Entity[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return foe(sim, kinds[i % kinds.length] as EnemyKind, Math.sin(a) * r, Math.cos(a) * r);
  });
}

interface Mark {
  at: number;
  entity: number;
  steps: number;
  /** Within the range in which attacks count. */
  near: boolean;
}
/** Steps a player who stands still and can not die; returns every marked attack once. */
function watch(sim: SimInternal, n: number, each: (tick: number) => void = () => {}): Mark[] {
  const at = { ...playerPos(sim) };
  const marks: Mark[] = [];
  for (let i = 1; i <= n; i++) {
    sim.player?.set(Health, { hp: 90_000, max: 90_000 });
    sim.player?.set(Position, at);
    step(sim, noActions());
    for (const ev of sim.events) {
      if (ev.type !== 'telegraph' || ev.entity < 0) continue;
      // one attack may draw several strips or circles
      const group = marks.find((m) => m.at === i && m.entity === ev.entity);
      const near = Math.hypot(ev.x - at.x, ev.z - at.z) <= MARKED_ATTACK_RANGE;
      if (group) {
        group.steps = Math.max(group.steps, ev.steps);
        group.near ||= near;
        continue;
      }
      marks.push({
        at: i,
        entity: ev.entity,
        steps: ev.steps,
        near,
      });
    }
    each(i);
  }
  return marks;
}
const mostAtOnce = (all: readonly Mark[]) => {
  const marks = all.filter((m) => m.near);
  return Math.max(...marks.map((m) => marks.filter((o) => o.at <= m.at && m.at < o.at + o.steps).length));
};
const smallestGap = (marks: readonly Mark[]) =>
  Math.min(...marks.slice(1).map((m, i) => m.at - must(marks[i]).at));

/** Scenario: Abilities of the late sectors. */
describe('marked attack limit', () => {
  test.each([
    ['hounds', 'synaptic_cortex', ['runner'], 5],
    ['weavers', 'splintered_web', ['drone'], 6],
    ['weavers, hounds and arbiters', 'astrolabe_abyss', ['drone', 'runner', 'heretic'], 5],
    ['wardens', 'frost_monolith', ['enforcer'], 3],
    ['wardens, phantoms and drones', 'white_void', ['enforcer', 'runner', 'drone'], 4],
  ] as const)('Crowd: 12 %s in %s', (_name, zone, kinds, r) => {
    const sim = arena(zone);
    const crowd = ring(sim, kinds, 12, r);
    const marks = watch(sim, 1200);
    expect(mostAtOnce(marks)).toBeLessThanOrEqual(MAX_MARKED_ATTACKS);
    expect(smallestGap(marks)).toBeGreaterThanOrEqual(MARK_GAP_STEPS);
    expect(new Set(marks.map((m) => m.entity)).size).toBe(crowd.length);
  });

  test('Waiting hounds: 12 around a player who stands still keep their distance and pounce', () => {
    const sim = arena('synaptic_cortex');
    ring(sim, ['runner'], 12, 5);
    let pounces = 0;
    watch(sim, 1200, () => {
      pounces += sim.events.filter((ev) => ev.type === 'enemy_ability' && ev.action === 'pounce').length;
    });
    expect(pounces).toBeGreaterThanOrEqual(25);
  });

  test('a barrage waits for its turn too', () => {
    const sim = arena('astrolabe_abyss');
    const arbiters = ring(sim, ['heretic'], 6, 5);
    watch(sim, 1);
    for (const e of arbiters) {
      const st = must(readSector5Behaviours(sim)?.enemies.get(e));
      st.shield = 0;
      st.barrageAsked = true;
      st.barrageArmed = false;
    }
    let barrages = 0;
    const marks = watch(sim, 300, () => {
      for (const ev of sim.events) if (ev.type === 'enemy_ability' && ev.action === 'barrage') barrages++;
    });
    expect(barrages).toBeGreaterThanOrEqual(arbiters.length);
    expect(mostAtOnce(marks)).toBeLessThanOrEqual(MAX_MARKED_ATTACKS);
    expect(smallestGap(marks)).toBeGreaterThanOrEqual(MARK_GAP_STEPS);
  });

  test('all three places remain available without a boss', () => {
    const sim = arena('white_void');
    ring(sim, ['enforcer', 'runner', 'drone'], 12, 4);
    expect(mostAtOnce(watch(sim, 600))).toBe(MAX_MARKED_ATTACKS);
  });

  test.each(['triptych_monolith', 'white_void', 'synaptic_cortex', 'wet_room_finale'])(
    '%s leaves one place for the boss among twelve ordinary escorts',
    (zone) => {
      const sim = arena(zone);
      const finale = zone === 'wet_room_finale';
      if (finale) enterFinale(sim, { freeRoam: false, chapterTold: false, sovereignRisen: true });
      const boss = finale ? must(finaleRuntime(sim)?.boss) : foe(sim, 'understudy', 5, 0);
      if (!finale) expect(registerLiveBoss(sim, boss, { zoneId: zone }).zoneKnown).toBe(true);
      const at = must(boss.get(Position));
      if (finale) sim.player?.set(Position, { ...at, z: at.z + 5 });
      const escorts = new Set<number>(ring(sim, ['enforcer', 'runner', 'drone'], 12, 4));
      const active = new Set<number>();
      let circles = 0;
      const marks = watch(sim, 1200, (tick) => {
        if (getActiveLiveBossTelegraphs(sim.world).some((m) => m.entity === boss)) active.add(tick);
        circles = Math.max(
          circles,
          sim.events.filter((ev) => ev.type === 'telegraph' && ev.entity === boss).length,
        );
      });
      const ordinary = marks.filter((m) => escorts.has(m.entity) && m.near);
      for (const m of marks)
        if (m.entity === boss && m.near) for (let i = m.at; i < m.at + m.steps; i++) active.add(i);
      // A sweep can paint several strips on the same tick. The boss occupies a single place.
      if (zone === 'white_void') expect(circles).toBeGreaterThan(1);
      const duringBoss = Math.max(
        ...[...active].map((t) => 1 + ordinary.filter((m) => m.at <= t && t < m.at + m.steps).length),
      );
      expect(duringBoss).toBe(MAX_MARKED_ATTACKS);
      expect(ordinary.length).toBeGreaterThan(12);
      expect(mostAtOnce(ordinary)).toBe(MAX_MARKED_ATTACKS - 1);
    },
  );

  test('Boss in a crowd: a late boss starts its sweep on time, and the next normal enemy waits', () => {
    const start = (crowd: boolean) => {
      const sim = arena('white_void');
      const boss = foe(sim, 'understudy', 5, 0);
      if (crowd) ring(sim, ['enforcer', 'runner'], 12, 3);
      let at = -1;
      const marks = watch(sim, 700, (tick) => {
        if (at < 0 && readSector4Behaviours(sim)?.enemies.get(boss)?.sweep) at = tick;
      });
      return { at, after: marks.filter((m) => m.at > at && m.entity !== (boss as number)) };
    };
    const alone = start(false);
    const inCrowd = start(true);
    expect(alone.at).toBeGreaterThan(0);
    expect(inCrowd.at).toBe(alone.at);
    expect(must(inCrowd.after[0]).at - inCrowd.at).toBeGreaterThanOrEqual(MARK_GAP_STEPS);
  });

  test.each(['triptych_monolith', 'white_void', 'splintered_web'])(
    '%s: the helpers of a boss count as its adds and never wait',
    (zone) => {
      const sim = arena(zone);
      const boss = foe(sim, 'understudy', 6, 0);
      watch(sim, 1);
      const { max } = must(boss.get(Health));
      boss.set(Health, { hp: max * 0.3, max });
      watch(sim, 2);
      const adds = [...sim.world.query(Enemy)].filter((e) => e !== boss);
      expect(adds.length).toBeGreaterThan(0);
      for (const e of adds) expect(sim.enemyExtra.get(e)?.bossAdd).toBe(true);
    },
  );
});

describe('minimum warning', () => {
  const attacks = [
    ['bloom_gallery', 'runner', 2],
    ['bloom_gallery', 'drone', 5],
    ['bloom_gallery', 'enforcer', 2],
    ['bloom_gallery', 'heretic', 5],
    ['bloom_gallery', 'standin', 1],
    ['white_void', 'runner', 2],
    ['white_void', 'drone', 9],
    ['white_void', 'enforcer', 2],
    ['white_void', 'heretic', 5],
    ['white_void', 'standin', 1],
    ['synaptic_cortex', 'runner', 5],
    ['synaptic_cortex', 'drone', 6],
    ['synaptic_cortex', 'enforcer', 2],
    ['synaptic_cortex', 'heretic', 5],
    ['synaptic_cortex', 'standin', 1],
  ] as const;
  test.each(
    attacks.flatMap(([zone, kind, distance]) =>
      [false, true].map((elite) => ({ zone, kind, distance, elite })),
    ),
  )('Roster check: $zone $kind elite=$elite covers the actual impact', ({ zone, kind, distance, elite }) => {
    const sim = arena(zone);
    const enemy = foe(sim, kind, distance, 0, elite);
    const incoming = vi.spyOn(passives, 'applySurvivalIncomingDamage');
    onTestFinished(() => {
      incoming.mockRestore();
    });
    const at = { ...playerPos(sim) };
    const marks: { start: number; mark: Extract<SimEvent, { type: 'telegraph' }> }[] = [];
    let hits = 0;
    for (let t = 0; t < 480; t++) {
      const level = must(enemyFightLevel(sim, enemy));
      const max = PLAYER.baseHp + PLAYER.levelHp * (level - 1);
      sim.world.set(Run, { ...runState(sim), level });
      sim.p.stats.armor = 0;
      sim.player?.set(Health, { hp: max, max });
      sim.player?.set(Position, at);
      incoming.mockClear();
      step(sim, noActions());
      for (const ev of sim.events) {
        // A tether or chill pulse can begin while a damaging projectile is still in flight.
        if (ev.type === 'telegraph' && ev.entity === (enemy as number) && !isHarmless(ev))
          marks.push({ start: t, mark: ev });
      }
      for (const [, input] of incoming.mock.calls) {
        hits++;
        const minimum = input.rawDamage > max * 0.08 ? 30 : 18;
        // A canister lands on the last tick of its advertised flight.
        const volley = ACT4_ENEMY_ROSTER.drafting_drone;
        const { start, mark } = must(
          marks.findLast(({ start, mark }) => {
            if (t - start < mark.steps - 1) return false;
            // An earlier zap can arrive during the next volley. A volley bolt
            // starts at the marked origin and cannot cover that distance instantly.
            if (!isVolley(mark)) return true;
            const distance = Math.hypot(at.x - mark.x, at.z - mark.z) - 0.4 - volley.projectileRadius;
            return t - start - mark.steps + 1 >= Math.floor((distance * 60) / volley.projectileSpeed);
          }),
        );
        const elapsed = t - start;
        const active =
          kind === 'drone'
            ? Math.ceil((60 * mark.range) / (isVolley(mark) ? volley.projectileSpeed : ENEMY.zapSpeed))
            : ENEMY_STATS[kind].active;
        expect(elapsed).toBeGreaterThanOrEqual(minimum);
        expect(mark.steps).toBeGreaterThanOrEqual(minimum);
        expect(elapsed).toBeLessThanOrEqual(mark.steps + active);
        const dx = at.x - mark.x,
          dz = at.z - mark.z;
        const d = Math.hypot(dx, dz);
        expect(d).toBeLessThanOrEqual(mark.range + 0.4);
        if (d > 0.4) {
          const diff = Math.atan2(dx, dz) - mark.angle;
          expect(Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)))).toBeLessThanOrEqual(
            mark.arc / 2 + Math.asin(0.4 / d),
          );
        }
      }
    }
    expect(hits).toBeGreaterThan(0);
  });

  const warnings = (zone: string, kind: EnemyKind, dist: number, action: string) => {
    const sim = arena(zone);
    const e = foe(sim, kind, dist, 0);
    let last = -1;
    const waits: number[] = [];
    watch(sim, 600, (tick) => {
      for (const ev of sim.events) {
        if (ev.type === 'telegraph' && ev.entity === (e as number)) last = tick;
        if (ev.type === 'enemy_ability' && ev.action === action) waits.push(last < 0 ? 0 : tick - last);
      }
    });
    expect(waits.length).toBeGreaterThan(0);
    return Math.min(...waits);
  };

  test('a pounce hits hard and warns for 30 steps', () => {
    expect(warnings('synaptic_cortex', 'runner', 5, 'pounce')).toBeGreaterThanOrEqual(
      HIT_LIMITS.heavyWarnSteps,
    );
  });

  test('a volley of a drafting drone is marked before the bolts fly', () => {
    expect(warnings('white_void', 'drone', 9, 'suppression_volley')).toBeGreaterThanOrEqual(
      HIT_LIMITS.lightWarnSteps,
    );
  });

  test.each([
    ['bloom_gallery', 'ultraviolet_flare', forceSector3Affix],
    ['white_void', 'volatile', forceSector4Affix],
    ['splintered_web', 'collapse_catalyst', forceSector5Affix],
  ] as const)('%s: a dead %s elite marks its blast for as long as every other', (zone, affix, force) => {
    const sim = arena(zone);
    const e = foe(sim, 'standin', 2, 0, true);
    watch(sim, 1);
    force(sim, e, affix);
    e.destroy();
    let blast = -1;
    watch(sim, 90, (tick) => {
      if (blast < 0 && sim.events.some((ev) => ev.type === 'explosion')) blast = tick;
    });
    expect(blast).toBeGreaterThanOrEqual(DEATH_BLAST_WARN_STEPS);
  });
});

describe('upper limit for one hit', () => {
  const health = PLAYER.baseHp + PLAYER.levelHp * (LEVEL - 1);

  /** Largest share of maximum health one hit takes from a shocked character of the enemy's level. */
  function worstHit(zone: string, kind: EnemyKind, dist: number, n: number, elite = false): number {
    const sim = arena(zone);
    const e = foe(sim, kind, dist, 0, elite);
    // the level of a boss follows that of the character it meets first
    step(sim, noActions());
    sim.world.set(Run, { ...runState(sim), level: must(enemyFightLevel(sim, e)) });
    must(sim.enemyExtra.get(e)).floorDamage = 50;
    const at = { ...playerPos(sim) };
    let worst = 0;
    for (let i = 0; i < n; i++) {
      sim.player?.set(Health, { hp: health, max: health });
      sim.player?.set(Position, at);
      applyAilmentBuildup(sim, 'shock', 100, 'test');
      step(sim, noActions());
      for (const ev of sim.events) if (ev.type === 'hit' && ev.player) worst = Math.max(worst, ev.amount);
    }
    expect(worst).toBeGreaterThan(0);
    return worst / health;
  }

  test.each([
    ['volley', 'white_void', 'drone', 9, 600],
    ['ambush', 'white_void', 'runner', 2, 400],
    ['pounce', 'synaptic_cortex', 'runner', 5, 300],
  ] as const)('%s in %s', (_name, zone, kind, dist, n) => {
    expect(worstHit(zone, kind, dist, n)).toBeLessThanOrEqual(HIT_LIMITS.maxShare + 1e-3);
  });

  test('a sweep that warned for 90 steps takes at most 90 %', () => {
    expect(worstHit('white_void', 'understudy', 5, 700)).toBeLessThanOrEqual(HIT_LIMITS.maxShareLongWarn);
  });

  test('bolts of a barrage know the level of the enemy that fired them', () => {
    const sim = arena('astrolabe_abyss');
    const e = foe(sim, 'heretic', 5, 0);
    watch(sim, 1);
    const st = must(readSector5Behaviours(sim)?.enemies.get(e));
    st.shield = 0;
    st.barrageAsked = true;
    st.barrageArmed = false;
    for (let i = 0; i < 120 && !st.barrageIn; i++) watch(sim, 1);
    expect(st.barrageIn).toBeGreaterThanOrEqual(18);
    watch(sim, st.barrageIn);
    const bolts = [...sim.world.query(Projectile)];
    expect(bolts.length).toBeGreaterThanOrEqual(8);
    for (const b of bolts) expect(sim.projExtra.get(b)?.level).toBe(LEVEL);
  });
});

describe('death recap of the late sectors', () => {
  test('a pounce names the hound and its affix', () => {
    const sim = arena('synaptic_cortex');
    const e = foe(sim, 'runner', 5, 0, true);
    watch(sim, 1);
    forceSector5Affix(sim, e, 'paradox_tethered');
    const names = new Set<string>();
    watch(sim, 400, () => {
      for (const d of readDamageHistory(sim))
        if (d.kind === 'melee') names.add(`${d.source.id} ${d.source.rank} ${d.source.affixes?.at(-1)}`);
    });
    expect([...names]).toEqual(['void_fracture_hound elite paradox_tethered']);
  });

  test('the blast of a dead elite names the elite', () => {
    const sim = arena('white_void');
    const e = foe(sim, 'enforcer', 2, 0, true);
    watch(sim, 1);
    forceSector4Affix(sim, e, 'volatile');
    e.destroy();
    watch(sim, 60);
    expect(readDamageHistory(sim)).toContainEqual(
      expect.objectContaining({
        kind: 'explosion',
        source: { id: 'cryo_lock_warden', rank: 'elite', affixes: ['volatile'] },
      }),
    );
  });
});
