import { describe, expect, test } from 'vitest';
import {
  BOSS_PATTERN_IDS,
  BOSS_PATTERN_SPECS,
  BOSS_PHASE_CADENCE,
  BOSS_STEP_SECONDS,
  type BossChoreographyEvent,
  type BossPatternId,
  type BossPhase,
  createBossAttackInstance,
  createBossChoreography,
  isPointInBossAttack,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
  snapshotBossChoreography,
  stepBossChoreography,
} from '../../../src/sim/enemies/bossChoreography';

describe('End Boss Choreography & Phase Sequencer (ref-65 / ref-66)', () => {
  test('fixed step is exactly 1/60 s', () => {
    expect(BOSS_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
  });

  test('resolves 3 HP phases cleanly across boundary ratios (>66%, 33-66%, <=33%)', () => {
    // Phase 1: > 66%
    expect(resolveBossPhaseFromRatio(1.0)).toBe(1);
    expect(resolveBossPhaseFromRatio(0.67)).toBe(1);
    expect(resolveBossPhaseFromRatio(0.6601)).toBe(1);
    expect(resolveBossPhase(661, 1000)).toBe(1);

    // Phase 2: 33–66% (<= 0.66 and > 0.33)
    expect(resolveBossPhaseFromRatio(0.66)).toBe(2);
    expect(resolveBossPhaseFromRatio(0.5)).toBe(2);
    expect(resolveBossPhaseFromRatio(0.3301)).toBe(2);
    expect(resolveBossPhase(660, 1000)).toBe(2);
    expect(resolveBossPhase(331, 1000)).toBe(2);

    // Phase 3: <= 33%
    expect(resolveBossPhaseFromRatio(0.33)).toBe(3);
    expect(resolveBossPhaseFromRatio(0.15)).toBe(3);
    expect(resolveBossPhaseFromRatio(0)).toBe(3);
    expect(resolveBossPhase(330, 1000)).toBe(3);
    expect(resolveBossPhase(0, 1000)).toBe(3);
  });

  test('all 4 attack patterns define positive windup/active/recovery ticks and escalate cadence across phases', () => {
    expect(BOSS_PATTERN_IDS).toEqual(['cleave_sweep', 'halo_charge', 'piercing_lance', 'ground_fissure']);

    for (const pattern of BOSS_PATTERN_IDS) {
      const p1 = resolvePatternPlan(pattern, 1);
      const p2 = resolvePatternPlan(pattern, 2);
      const p3 = resolvePatternPlan(pattern, 3);

      for (const plan of [p1, p2, p3]) {
        expect(plan.windupTicks).toBeGreaterThan(0);
        expect(plan.activeTicks).toBeGreaterThan(0);
        expect(plan.recoveryTicks).toBeGreaterThan(0);
        expect(plan.cooldownTicks).toBeGreaterThan(0);
        expect(plan.rangeMeters).toBeGreaterThan(0);
        expect(plan.arcRad).toBeGreaterThan(0);
        expect(plan.subCount).toBeGreaterThanOrEqual(1);
      }

      // Phase-escalated cadence: faster windup, faster recovery, shorter cooldown, higher damage & reach
      expect(p2.windupTicks).toBeLessThan(p1.windupTicks);
      // The warning stops getting shorter at 30 steps (combat-fairness).
      expect(p3.windupTicks).toBe(Math.max(30, Math.round(p1.windupTicks * 0.7)));

      expect(p2.recoveryTicks).toBeLessThan(p1.recoveryTicks);
      expect(p3.recoveryTicks).toBeLessThan(p2.recoveryTicks);

      expect(p2.cooldownTicks).toBeLessThan(p1.cooldownTicks);
      expect(p3.cooldownTicks).toBeLessThan(p2.cooldownTicks);

      expect(p2.totalCycleTicks).toBeLessThan(p1.totalCycleTicks);
      expect(p3.totalCycleTicks).toBeLessThan(p2.totalCycleTicks);

      expect(p2.damageMultiplier).toBeGreaterThan(p1.damageMultiplier);
      expect(p3.damageMultiplier).toBeGreaterThan(p2.damageMultiplier);

      expect(p2.rangeMeters).toBeGreaterThan(p1.rangeMeters);
      expect(p3.rangeMeters).toBeGreaterThan(p2.rangeMeters);

      expect(p2.subCount).toBeGreaterThan(p1.subCount);
      expect(p3.subCount).toBeGreaterThan(p2.subCount);
    }
  });

  test('each of the 4 patterns builds valid geometry and accurate hit volumes', () => {
    // 1. cleave_sweep: facing +Z (target at (0, 5))
    const cleave = createBossAttackInstance('cleave_sweep', 1, 7, 0, 0, 0, 0, 5);
    expect(cleave.shape).toBe('arc');
    expect(cleave.segments.length).toBe(3);
    expect(cleave.segments.every((s) => s.kind === 'arc_ribbon')).toBe(true);
    expect(isPointInBossAttack(cleave, 0, 3.0, 0.4)).toBe(true); // directly in front
    expect(isPointInBossAttack(cleave, 0, -4.0, 0.4)).toBe(false); // behind wide 210-deg arc
    expect(isPointInBossAttack(cleave, 0, 8.0, 0.4)).toBe(false); // beyond reach

    // 2. halo_charge: concentric ring zone [innerRadiusMeters, rangeMeters]
    const halo = createBossAttackInstance('halo_charge', 2, 7, 1, 0, 0, 0, 5);
    expect(halo.shape).toBe('halo_ring');
    expect(halo.segments.length).toBe(3);
    expect(halo.segments.every((s) => s.kind === 'halo_ring')).toBe(true);
    expect(isPointInBossAttack(halo, 0, 0.2, 0.4)).toBe(false); // safe inner core
    expect(isPointInBossAttack(halo, 0, 3.5, 0.4)).toBe(true); // inside halo ring band
    expect(isPointInBossAttack(halo, -3.5, 0, 0.4)).toBe(true); // 360-degree ring
    expect(isPointInBossAttack(halo, 0, 10.0, 0.4)).toBe(false); // outside outer radius

    // 3. piercing_lance: long narrow beam toward +X
    const lance = createBossAttackInstance('piercing_lance', 1, 7, 2, 0, 0, 10, 0);
    expect(lance.shape).toBe('beam');
    expect(lance.segments.length).toBe(1);
    expect(lance.segments[0]?.kind).toBe('beam_ray');
    expect(isPointInBossAttack(lance, 12, 0, 0.4)).toBe(true); // on beam axis
    expect(isPointInBossAttack(lance, 12, 4.0, 0.4)).toBe(false); // off beam axis
    expect(isPointInBossAttack(lance, -5, 0, 0.4)).toBe(false); // behind boss

    // 4. ground_fissure: branching rays + secondary forks
    const fissure = createBossAttackInstance('ground_fissure', 3, 7, 3, 0, 0, 0, 8);
    expect(fissure.shape).toBe('fissure');
    expect(fissure.segments.length).toBeGreaterThan(fissure.subCount); // includes secondary forks
    expect(fissure.segments.every((s) => s.kind === 'fissure_branch')).toBe(true);
    const firstBranch = fissure.segments[0];
    if (!firstBranch) throw new Error('expected at least one fissure segment');
    const midX = (firstBranch.startX + firstBranch.endX) * 0.5;
    const midZ = (firstBranch.startZ + firstBranch.endZ) * 0.5;
    expect(isPointInBossAttack(fissure, midX, midZ, 0.4)).toBe(true);
    expect(isPointInBossAttack(fissure, 0, -9.0, 0.4)).toBe(false);
  });

  test('executes exact windup -> active -> recovery -> cooldown tick lifecycle per attack', () => {
    const state = createBossChoreography(42, 1.0, 0);
    const events: BossChoreographyEvent[] = [];

    // Tick 1: starts windup immediately from idle
    const r1 = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
    });
    events.push(...r1.events);
    expect(r1.status).toBe('windup');
    expect(r1.telegraphingAttack).not.toBeNull();
    expect(r1.activeAttack).toBeNull();
    expect(r1.events[0]?.type).toBe('telegraph_start');

    const atk = r1.telegraphingAttack;
    if (!atk) throw new Error('expected telegraphingAttack');
    // Advance remaining windup ticks until active fires
    for (let i = 1; i < atk.windupTicks; i++) {
      const r = stepBossChoreography(state, {
        hp: 1000,
        maxHp: 1000,
        bossX: 0,
        bossZ: 0,
        targetX: 0,
        targetZ: 4,
      });
      expect(r.status).toBe('windup');
      expect(r.activeAttack).toBeNull();
    }

    const activeStart = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
    });
    expect(activeStart.status).toBe('active');
    expect(activeStart.activeAttack?.pattern).toBe(atk.pattern);
    expect(activeStart.events.some((e) => e.type === 'attack_active')).toBe(true);

    // Advance activeTicks - 1 more ticks -> still active, then transitions to recovery
    for (let i = 1; i < atk.activeTicks; i++) {
      const r = stepBossChoreography(state, {
        hp: 1000,
        maxHp: 1000,
        bossX: 0,
        bossZ: 0,
        targetX: 0,
        targetZ: 4,
      });
      expect(r.status).toBe('active');
    }

    const recoverStart = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
    });
    expect(recoverStart.status).toBe('recovery');
    expect(recoverStart.events.some((e) => e.type === 'attack_recover')).toBe(true);

    // Advance recoveryTicks -> enters cooldown
    for (let i = 1; i < atk.recoveryTicks; i++) {
      const r = stepBossChoreography(state, {
        hp: 1000,
        maxHp: 1000,
        bossX: 0,
        bossZ: 0,
        targetX: 0,
        targetZ: 4,
      });
      expect(r.status).toBe('recovery');
    }

    const endStep = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
    });
    expect(endStep.status).toBe('cooldown');
    expect(endStep.cooldownRemaining).toBe(BOSS_PHASE_CADENCE[1].cooldownTicks);
    expect(endStep.events.some((e) => e.type === 'attack_end')).toBe(true);
  });

  test('deterministic 600-step (10 s) replay emits identical telegraphs, coordinates, and snapshots', () => {
    const run600 = (seed: number) => {
      const state = createBossChoreography(seed, 1.0, 6);
      const emittedTelegraphs: Array<{
        tick: number;
        pattern: BossPatternId;
        phase: BossPhase;
        angle: number;
        segments: ReturnType<typeof createBossAttackInstance>['segments'];
      }> = [];
      const phaseChanges: Array<{ tick: number; from: BossPhase; to: BossPhase }> = [];

      for (let t = 0; t < 600; t++) {
        // Scripted player orbit and progressive boss HP drop across all 3 phases
        const hp = t < 180 ? 1000 : t < 380 ? 550 : 220;
        const playerAngle = t * 0.04;
        const targetX = Math.sin(playerAngle) * 4.5;
        const targetZ = Math.cos(playerAngle) * 4.5;

        const res = stepBossChoreography(state, {
          hp,
          maxHp: 1000,
          bossX: 0.5,
          bossZ: -0.25,
          targetX,
          targetZ,
        });

        for (const ev of res.events) {
          if (ev.type === 'telegraph_start') {
            emittedTelegraphs.push({
              tick: ev.tick,
              pattern: ev.pattern,
              phase: ev.phase,
              angle: ev.attack.angle,
              segments: ev.attack.segments,
            });
          } else if (ev.type === 'phase_transition') {
            phaseChanges.push({ tick: ev.tick, from: ev.from, to: ev.to });
          }
        }
      }

      return {
        emittedTelegraphs,
        phaseChanges,
        snapshot: snapshotBossChoreography(state),
      };
    };

    const runA = run600(77);
    const runB = run600(77);
    const runDifferentSeed = run600(9001);

    // Exact replay parity
    expect(runA).toEqual(runB);

    // Covers all 3 phases and all 4 patterns inside 600 steps (10 s)
    expect(runA.phaseChanges).toEqual([
      { tick: 181, from: 1, to: 2 },
      { tick: 381, from: 2, to: 3 },
    ]);
    const seenPatterns = new Set(runA.emittedTelegraphs.map((t) => t.pattern));
    expect(seenPatterns.size).toBe(4);
    for (const p of BOSS_PATTERN_IDS) {
      expect(seenPatterns.has(p)).toBe(true);
    }

    // No immediate back-to-back duplicate patterns
    for (let i = 1; i < runA.emittedTelegraphs.length; i++) {
      expect(runA.emittedTelegraphs[i]?.pattern).not.toBe(runA.emittedTelegraphs[i - 1]?.pattern);
    }

    // Different seed changes pattern permutation deterministically
    const orderA = runA.emittedTelegraphs.map((t) => t.pattern);
    const orderOther = runDifferentSeed.emittedTelegraphs.map((t) => t.pattern);
    expect(orderA).not.toEqual(orderOther);
  });

  test('paused step freezes attack progression and clamps cooldown on phase transition', () => {
    const state = createBossChoreography(13, 1.0, 36);
    const pausedRes = stepBossChoreography(state, {
      hp: 1000,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
      paused: true,
    });
    expect(pausedRes.cooldownRemaining).toBe(36);
    expect(pausedRes.status).toBe('cooldown');

    // Dropping HP to Phase 3 while in Phase 1 cooldown clamps cooldown down to Phase 3 cadence
    const escalatedRes = stepBossChoreography(state, {
      hp: 200,
      maxHp: 1000,
      bossX: 0,
      bossZ: 0,
      targetX: 0,
      targetZ: 4,
      paused: false,
    });
    expect(escalatedRes.phase).toBe(3);
    expect(escalatedRes.cooldownRemaining).toBeLessThanOrEqual(BOSS_PHASE_CADENCE[3].cooldownTicks - 1);
    expect(escalatedRes.events.some((e) => e.type === 'phase_transition' && e.to === 3)).toBe(true);
  });

  test('all pattern callouts and phase designations use 100% hard sci-fi terminology', () => {
    const forbiddenTheatrical =
      /\b(stage|act|scene|cue|script|rehearsal|understudy|performer|curtain|auditorium|director|encore|spotlight|marquee|drama|theat(?:er|re))\b/i;

    for (const spec of Object.values(BOSS_PATTERN_SPECS)) {
      expect(spec.id).not.toMatch(forbiddenTheatrical);
      expect(spec.callout).not.toMatch(forbiddenTheatrical);
    }
    for (const cadence of Object.values(BOSS_PHASE_CADENCE)) {
      expect(cadence.designation).not.toMatch(forbiddenTheatrical);
    }
  });
});
