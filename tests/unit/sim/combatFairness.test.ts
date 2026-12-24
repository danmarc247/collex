/** Spec combat-fairness: warnings, limit for one hit, grace period, attacker limit. */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { ACT2_AFFIX_DEFS, type Act2AffixId } from '../../../src/sim/enemies/act2FoundryRoster';
import {
  BOSS_PATTERN_IDS,
  isPointInBossAttack,
  resolvePatternPlan,
} from '../../../src/sim/enemies/bossChoreography';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { AILMENT_DEFS, applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { getActiveLiveBossTelegraphs } from '../../../src/sim/systems/bossChoreography';
import {
  type EnemyLiveState,
  getEnemyLiveState,
  hurtPlayer,
  killEnemy,
  setEnemyLiveState,
} from '../../../src/sim/systems/combat';
import { DEATH_BLAST_WARN_STEPS, UNOWNED_MARK } from '../../../src/sim/systems/deathBlasts';
import { readEnemyAuras } from '../../../src/sim/systems/enemyAuras';
import { HIT_LIMITS, limitHit, minWarnSteps } from '../../../src/sim/systems/hitLimits';
import { MARK_GAP_STEPS, MAX_MARKED_ATTACKS, MarkedAttacks } from '../../../src/sim/systems/markedAttacks';
import type { SimEvent } from '../../../src/sim/world/events';
import { Enemy, Health, Player, Position, Run } from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  must,
  placePlayer,
  player,
  playerPos,
  refSim,
  run,
  runState,
  spawn,
  tick,
} from './helpers';

function setLive(sim: SimInternal, e: Entity, patch: Partial<EnemyLiveState>): void {
  const live = getEnemyLiveState(sim.world, e);
  setEnemyLiveState(sim.world, e, {
    spawnLevel: must(e.get(Enemy)).level,
    frozenAtSpawn: true,
    role: 'elite',
    category: 'rare',
    affixes: [],
    strippedByAntiClump: false,
    affixHpMult: 1,
    affixDamageMult: 1,
    affixSpeedMult: 1,
    affixArmorBonus: 0,
    baseHpMult: 1,
    ...live,
    ...patch,
  } as EnemyLiveState);
}

function volatileElite(sim: SimInternal, x: number, z: number, affix: Act2AffixId = 'volatile'): Entity {
  const e = spawn(sim, 'standin', x, z, { elite: true, awake: true });
  setLive(sim, e, { act2Affixes: [affix] });
  return e;
}

function heal(sim: SimInternal, max = 1000): void {
  player(sim).set(Health, { hp: max, max });
}

const hits = (log: { ev: SimEvent; tick: number }[]) =>
  log.flatMap(({ ev, tick: at }) => (ev.type === 'hit' && ev.player ? [{ at, amount: ev.amount }] : []));

describe('death explosions', () => {
  test('the full radius is marked at the death and nothing explodes yet', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const before = hpOf(player(sim));
    sim.events.length = 0;
    killEnemy(sim, volatileElite(sim, 13, 12), false);
    const mark = sim.events.find((ev) => ev.type === 'telegraph');
    expect(mark).toMatchObject({
      entity: UNOWNED_MARK,
      x: 13,
      z: 12,
      range: ACT2_AFFIX_DEFS.volatile.deathExplosionRadius,
      steps: DEATH_BLAST_WARN_STEPS,
    });
    expect(sim.events.some((ev) => ev.type === 'explosion')).toBe(false);
    expect(hpOf(player(sim))).toBe(before);
  });

  test('Time to leave: walking straight away from step 10 takes no damage', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    killEnemy(sim, volatileElite(sim, 11.2, 12), false);
    const wait = run(sim, actions(), 10);
    const from = playerPos(sim).x;
    const log = [...wait, ...run(sim, actions({ moveX: 1 }), 60)];
    expect(playerPos(sim).x).toBeGreaterThan(from + 3);
    expect(log.some(({ ev }) => ev.type === 'explosion')).toBe(true);
    expect(hits(log)).toEqual([]);
  });

  test('Standing still: one hit, at least 48 steps after the death', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    killEnemy(sim, volatileElite(sim, 13, 12), false);
    const died = tick(sim);
    const direct = hits(run(sim, actions(), 60)).filter((h) => h.at <= died + DEATH_BLAST_WARN_STEPS + 1);
    expect(direct).toHaveLength(1);
    expect((direct[0]?.at ?? 0) - died).toBeGreaterThanOrEqual(DEATH_BLAST_WARN_STEPS);
  });

  test('an active dodge avoids it', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    killEnemy(sim, volatileElite(sim, 13, 12), false);
    const log = run(sim, actions(), 60, () => {
      player(sim).set(Player, { ...must(player(sim).get(Player)), iframes: 5 });
    });
    expect(log.some(({ ev }) => ev.type === 'explosion')).toBe(true);
    expect(hits(log)).toEqual([]);
  });
});

describe('minimum warning', () => {
  const ROSTER: {
    kind: EnemyKind;
    archetype?: 'foundry_smelter' | 'ferrofluid_hound' | 'sodium_arc_drone' | 'slag_brute';
  }[] = [
    { kind: 'standin' },
    { kind: 'runner' },
    { kind: 'enforcer' },
    { kind: 'heretic' },
    { kind: 'drone' },
    { kind: 'understudy' },
    { kind: 'heretic', archetype: 'foundry_smelter' },
    { kind: 'runner', archetype: 'ferrofluid_hound' },
    { kind: 'drone', archetype: 'sodium_arc_drone' },
    { kind: 'enforcer', archetype: 'slag_brute' },
  ];

  test.each(
    ROSTER.flatMap((r) => [
      { ...r, elite: false },
      { ...r, elite: true },
    ]),
  )('Roster check: $kind $archetype elite=$elite', ({ kind, archetype, elite }) => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    heal(sim);
    const e = spawn(sim, kind, 14, 12, { elite, awake: true, level: 10 });
    if (archetype) setLive(sim, e, { archetypeId: archetype, spawnLevel: 10 });
    const marks: { at: number; ev: Extract<SimEvent, { type: 'telegraph' }> }[] = [];
    let seen = 0;
    /** Steps the current marker of the boss sequence has been shown. */
    let bossMark = { attack: -1, steps: 0 };
    run(sim, actions(), 400, () => {
      const at = tick(sim);
      const boss = getActiveLiveBossTelegraphs(sim.world)[0];
      if (boss && boss.attack.attackIndex !== bossMark.attack)
        bossMark = { attack: boss.attack.attackIndex, steps: 0 };
      else if (boss) bossMark.steps++;
      for (const ev of sim.events) {
        if (ev.type === 'telegraph') marks.push({ at, ev });
        if (ev.type !== 'hit' || !ev.player) continue;
        seen++;
        const p = { x: ev.x, z: ev.z }; // where the hit landed, before the knockback
        // Some mark of this attack is old enough and covers the player (0.4 m body, 0.3 m drift).
        const covering = marks.filter(({ ev: m, at: t }) => {
          const d = Math.hypot(p.x - m.x, p.z - m.z);
          const need = ev.amount > 0.08 * 208 ? HIT_LIMITS.heavyWarnSteps : HIT_LIMITS.lightWarnSteps;
          return at - t >= need && at - t <= 160 && d <= m.range + 0.7;
        });
        const inBossMark =
          boss !== undefined &&
          bossMark.steps >= HIT_LIMITS.heavyWarnSteps &&
          isPointInBossAttack(boss.attack, p.x, p.z, 0.7);
        if (inBossMark) continue;
        expect(
          covering.length,
          JSON.stringify({ at, p, amount: ev.amount, marks: marks.slice(-3) }),
        ).toBeGreaterThan(0);
      }
      heal(sim);
    });
    expect(seen).toBeGreaterThan(0);
  });

  test('a lunge misses a player who stepped out of its marker', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    heal(sim);
    spawn(sim, 'runner', 14.5, 12, { awake: true });
    let moved = false;
    const log = run(sim, actions(), 90, () => {
      if (moved || !sim.events.some((ev) => ev.type === 'telegraph')) return;
      moved = true;
      // Beside the runner: touching its body, outside the 30 degree marker.
      const foe = [...sim.world.query(Enemy, Position)][0];
      const at = must(foe?.get(Position));
      placePlayer(sim, at.x, at.z + 1.2);
    });
    expect(moved).toBe(true);
    const first = log.find(({ ev }) => ev.type === 'telegraph');
    expect(hits(log).filter((h) => h.at <= (first?.tick ?? 0) + 45)).toEqual([]);
  });

  test('damage above 8 % of the health at the enemy level needs 30 steps', () => {
    expect(minWarnSteps(8, 1)).toBe(18);
    expect(minWarnSteps(8.5, 1)).toBe(30);
    expect(minWarnSteps(16, 10)).toBe(18);
    expect(minWarnSteps(17, 10)).toBe(30);
  });

  test('every boss pattern warns for 30 steps in every phase', () => {
    for (const phase of [1, 2, 3] as const)
      for (const pattern of BOSS_PATTERN_IDS)
        expect(resolvePatternPlan(pattern, phase).windupTicks).toBeGreaterThanOrEqual(30);
  });

  test('Aura visible: the published radius is the radius that burns', () => {
    for (const affix of ['volatile', 'thermal_crucible'] as const) {
      const sim = refSim();
      const e = volatileElite(sim, 5, 5, affix);
      const [aura] = readEnemyAuras(sim.world);
      expect(aura).toEqual({
        entity: e as number,
        x: 5,
        z: 5,
        radius: ACT2_AFFIX_DEFS[affix].ailment?.proximityRange,
      });
    }
  });

  test('sleeping enemies and enemies without an aura publish none', () => {
    const sim = refSim();
    spawn(sim, 'standin', 5, 5, { awake: true });
    const e = spawn(sim, 'standin', 6, 6, { elite: true });
    setLive(sim, e, { act2Affixes: ['volatile'] });
    expect(readEnemyAuras(sim.world)).toEqual([]);
  });
});

describe('limit for one hit', () => {
  function lossFrom(
    playerLevel: number,
    enemyLevel: number,
    raw: number,
    warnSteps?: number,
    shocked = false,
  ): number {
    const sim = refSim();
    if (shocked) applyAilmentBuildup(sim, 'shock', AILMENT_DEFS.shock.threshold);
    player(sim); // spawned
    sim.world.set(Run, { ...runState(sim), level: playerLevel });
    sim.p.stats.armor = 0;
    heal(sim, 1000);
    const boss = spawn(sim, 'understudy', 3, 3, { level: enemyLevel });
    hurtPlayer(sim, raw, 3, 3, 0, boss, warnSteps === undefined ? undefined : { warnSteps });
    return 1000 - hpOf(player(sim));
  }

  test('Boss phase 3: at most 60 %, or 90 % after a marker of 60 steps', () => {
    expect(lossFrom(10, 10, 5000)).toBeLessThanOrEqual(600);
    expect(lossFrom(10, 10, 5000, 59)).toBeLessThanOrEqual(600);
    const long = lossFrom(10, 10, 5000, 60);
    expect(long).toBeGreaterThan(600);
    expect(long).toBeLessThanOrEqual(900);
  });

  test('Shocked: a hit that shock lifts over the limit is survived at full health', () => {
    expect(lossFrom(10, 10, 400, undefined, true)).toBeGreaterThan(lossFrom(10, 10, 400));
    expect(lossFrom(10, 10, 590, undefined, true)).toBeLessThanOrEqual(600);
    expect(lossFrom(10, 10, 5000, undefined, true)).toBeLessThanOrEqual(600);
  });

  test('Under-levelled: an enemy 5 levels above is not limited', () => {
    expect(lossFrom(5, 10, 950)).toBeGreaterThan(600);
  });

  test('damage without an attacker keeps its value', () => {
    expect(limitHit(950, 1000, 10, undefined)).toBe(950);
  });
});

describe('grace after a heavy hit', () => {
  function hitSim(): { sim: SimInternal; hit: (share: number, tickHit?: boolean) => boolean } {
    const sim = refSim();
    sim.p.stats.armor = 0;
    heal(sim);
    return {
      sim,
      hit: (share, tickHit) => hurtPlayer(sim, share * 1000, 0, 0, 0, null, { tick: tickHit }),
    };
  }

  test('Two slams together: only the first takes health', () => {
    const { sim, hit } = hitSim();
    expect(hit(0.2)).toBe(true);
    const left = hpOf(player(sim));
    run(sim, actions(), 5);
    expect(hit(0.2)).toBe(false);
    expect(hpOf(player(sim))).toBeGreaterThanOrEqual(left);
  });

  test('it ends after 18 steps and a blocked hit does not extend it', () => {
    const { sim, hit } = hitSim();
    hit(0.2);
    run(sim, actions(), HIT_LIMITS.graceSteps);
    expect(hit(0.2)).toBe(false);
    run(sim, actions(), 1);
    expect(hit(0.2)).toBe(true);
  });

  test('Small hits: ten hits of 3 % within 18 steps all take health', () => {
    const { sim, hit } = hitSim();
    let landed = 0;
    for (let i = 0; i < 10; i++) {
      if (hit(0.03)) landed++;
      run(sim, actions(), 1);
    }
    expect(landed).toBe(10);
  });

  test('hazard ticks go on during the grace period and never start one', () => {
    const { hit } = hitSim();
    expect(hit(0.2, true)).toBe(true);
    expect(hit(0.2)).toBe(true);
    expect(hit(0.01, true)).toBe(true);
    expect(hit(0.01)).toBe(false);
  });
});

describe('attacker limit', () => {
  const attacking = (e: Entity) => ['windup', 'strike'].includes(must(e.get(Enemy)).state);

  /** Awake enemies around a player who stands still, for 20 s. */
  function ring(kind: 'standin' | 'heretic', distance: number, count = 12) {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const foes = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return spawn(sim, kind, 12 + Math.sin(a) * distance, 12 + Math.cos(a) * distance, { awake: true });
    });
    const attacks = new Map(foes.map((e) => [e as number, 0]));
    const starts: number[] = [];
    let most = 0;
    let longestStill = 0;
    const still = foes.map(() => 0);
    const last = foes.map((e) => ({ ...must(e.get(Position)) }));
    run(sim, actions(), 1200, (step) => {
      heal(sim);
      let now = 0;
      foes.forEach((e, i) => {
        const E = must(e.get(Enemy));
        if (attacking(e)) now++;
        if (E.state === 'windup' && E.stateSteps === 0) {
          attacks.set(e as number, must(attacks.get(e as number)) + 1);
          starts.push(step);
        }
        const p = must(e.get(Position));
        const moved = Math.hypot(p.x - must(last[i]).x, p.z - must(last[i]).z) > 1e-3;
        last[i] = { ...p };
        still[i] = E.state === 'chase' && E.attackCooldown === 0 && !moved ? must(still[i]) + 1 : 0;
        longestStill = Math.max(longestStill, must(still[i]));
      });
      most = Math.max(most, now);
    });
    return { attacks: [...attacks.values()], starts, most, longestStill };
  }

  test.each([
    ['standin', 2],
    ['heretic', 6],
  ] as const)('Crowd: 12 x %s, at most 3 marked attacks, and everyone gets a turn', (kind, distance) => {
    const { attacks, starts, most, longestStill } = ring(kind, distance);
    expect(most).toBeGreaterThanOrEqual(2);
    expect(most).toBeLessThanOrEqual(MAX_MARKED_ATTACKS);
    expect(Math.min(...attacks)).toBeGreaterThanOrEqual(1);
    const gaps = starts.slice(1).map((at, i) => at - must(starts[i]));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(MARK_GAP_STEPS);
    expect(longestStill).toBeLessThan(30);
  });

  test('Woken pack: 20 stand-ins stay within the simultaneous melee limit on every step', () => {
    const { attacks, most } = ring('standin', 2, 20);
    expect(attacks).toHaveLength(20);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(6);
    expect(most).toBeLessThanOrEqual(MAX_MARKED_ATTACKS);
  });

  test('Elite first: the elite takes the last place although it is asked last', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    for (let i = 0; i < 2; i++) {
      const e = spawn(sim, 'standin', 11.2 + i * 1.6, 11, { awake: true });
      e.set(Enemy, { ...must(e.get(Enemy)), state: 'windup', stateSteps: 0 });
    }
    const normal = Array.from({ length: 10 }, (_, i) =>
      spawn(sim, 'standin', 11 + i * 0.2, 13, { awake: true }),
    );
    const elite = spawn(sim, 'standin', 13, 12, { awake: true, elite: true });
    for (const e of [...normal, elite])
      e.set(Enemy, { ...must(e.get(Enemy)), state: 'chase', attackCooldown: 0 });
    run(sim, actions(), 1);
    expect(must(elite.get(Enemy)).state).toBe('windup');
    expect(normal.filter(attacking)).toEqual([]);
  });

  test('a boss and its adds attack although all places are taken, and count', () => {
    const m = new MarkedAttacks();
    m.begin(100, 0);
    for (let i = 0; i < MAX_MARKED_ATTACKS; i++) m.addRunning();
    m.offer(5, false, 0);
    expect(m.take(5, false)).toBe(false);
    expect(m.take(9, true)).toBe(true);

    // the start of the boss also opens the gap for the others
    m.begin(101, 0);
    m.offer(5, false, 0);
    expect(m.take(5, false)).toBe(false);
    m.begin(100 + MARK_GAP_STEPS, 0);
    m.offer(5, false, 3);
    m.offer(6, false, 8);
    m.offer(7, false, 8);
    expect(m.take(5, false)).toBe(false);
    expect(m.take(7, false)).toBe(false);
    expect(m.take(6, false)).toBe(true);
  });
});
