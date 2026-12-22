import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  createSector1BossEncounter,
  isPlayerInSector1HazardZone,
  isPointInBossAttack,
  isPointInSector1BossTelegraph,
  resolveBossPhase,
  resolveBossPhaseFromRatio,
  resolvePatternPlan,
  resolveSector1BossPatternTiming,
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_INTRO_STEPS,
  SECTOR1_BOSS_MAX_HP,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_OUTPOST_DEBRIEF,
  SECTOR1_BOSS_PHASE3_ADD_COUNT,
  SECTOR1_BOSS_SLAM_WINDUP_STEPS,
  SECTOR1_BOSS_STAGGER_DURATION_STEPS,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  snapshotBossChoreography,
  snapshotSector1BossEncounter,
  stepBossChoreography,
  stepSector1BossEncounter,
} from '../../../src/sim/ai/bossChoreography';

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

describe('Sector 01 Capstone Boss Encounter (VULC-9 SLAG CONSTRUCT)', () => {
  test('Scenario: Crossing threshold locks arena and initiates 120-step intro sequence', () => {
    const sim = createSector1BossEncounter({ seed: 7, thresholdX: 20, bossX: 30, bossZ: 0 });

    // Positioned immediately before threshold: remains dormant
    stepSector1BossEncounter(sim, { playerX: 19.5, playerZ: 0 });
    const before = snapshotSector1BossEncounter(sim);
    expect(before.boss.active).toBe(false);
    expect(before.boss.gateLocked).toBe(false);
    expect(before.boss.hp).toBe(SECTOR1_BOSS_MAX_HP);

    // Step across threshold coordinate
    stepSector1BossEncounter(sim, { playerX: 20.1, playerZ: 0 });
    const snap = snapshotSector1BossEncounter(sim);
    expect(snap.boss.id).toBe(SECTOR1_BOSS_ID);
    expect(snap.boss.name).toBe(SECTOR1_BOSS_NAME);
    expect(snap.boss.active).toBe(true);
    expect(snap.boss.phase).toBe(0);
    expect(snap.boss.gateLocked).toBe(true);
    expect(snap.boss.hp).toBe(1000);
    expect(snap.boss.remainingIntroSteps).toBe(SECTOR1_BOSS_INTRO_STEPS);

    const introEv = sim.events.find((e) => e.type === 'bossIntro');
    expect(introEv).toBeDefined();
    if (introEv?.type === 'bossIntro') {
      expect(introEv.bossId).toBe('vulc9_slag_construct');
      expect(introEv.introSteps).toBe(120);
    }

    // Remains in intro for 119 steps, transitions to Phase 1 on step 120
    for (let i = 0; i < 119; i++) {
      stepSector1BossEncounter(sim, { playerX: 22, playerZ: 0 });
      expect(sim.phase).toBe(0);
    }
    stepSector1BossEncounter(sim, { playerX: 22, playerZ: 0 });
    expect(sim.phase).toBe(1);
    expect(sim.events.some((e) => e.type === 'bossPhaseChange' && e.phase === 1)).toBe(true);

    // First Phase 1 attack is heavy_slag_slam with 60-step windup telegraph
    stepSector1BossEncounter(sim, { playerX: 22, playerZ: 0 });
    const telegraph = snapshotSector1BossEncounter(sim).boss.currentTelegraph;
    expect(telegraph).not.toBeNull();
    if (!telegraph) throw new Error('expected telegraph');
    expect(telegraph.pattern).toBe('heavy_slag_slam');
    expect(telegraph.windupSteps).toBe(SECTOR1_BOSS_SLAM_WINDUP_STEPS);
    expect(isPointInSector1BossTelegraph(telegraph, 27, 0, 0.4)).toBe(true);
    expect(isPointInSector1BossTelegraph(telegraph, 10, 0, 0.4)).toBe(false);
  });

  test('Scenario: Phase transition triggers at <65% HP threshold and activates arena hazard zones', () => {
    expect(resolveSector1BossPhase(650, 1000)).toBe(1);
    expect(resolveSector1BossPhase(649, 1000)).toBe(2);

    const sim = createSector1BossEncounter({
      seed: 7,
      initialActive: true,
      initialPhase: 1,
      initialHp: 650,
    });
    expect(snapshotSector1BossEncounter(sim).boss.hazardZonesActive).toBe(false);

    stepSector1BossEncounter(sim, { playerX: 25, playerZ: 0, incomingDamage: 1 });
    const snap = snapshotSector1BossEncounter(sim);
    expect(snap.boss.hp).toBe(649);
    expect(snap.boss.phase).toBe(2);
    expect(snap.boss.hazardZonesActive).toBe(true);
    expect(snap.boss.hazardZones.length).toBeGreaterThan(0);

    const phaseEv = sim.events.find((e) => e.type === 'bossPhaseChange');
    expect(phaseEv).toBeDefined();
    if (phaseEv?.type === 'bossPhaseChange') {
      expect(phaseEv.phase).toBe(2);
    }
    expect(sim.events.some((e) => e.type === 'bossHazardSpawn')).toBe(true);

    const firstZone = snap.boss.hazardZones[0];
    expect(firstZone).toBeDefined();
    if (firstZone) {
      expect(isPlayerInSector1HazardZone(sim, firstZone.x, firstZone.z, 0.4)).toBe(true);
      expect(isPlayerInSector1HazardZone(sim, firstZone.x + 100, firstZone.z + 100, 0.4)).toBe(false);
    }
  });

  test('Scenario: Enraged Phase 3 spawns 3 slag add units at <30% HP and accelerates cadence by 30%', () => {
    expect(resolveSector1BossPhase(300, 1000)).toBe(2);
    expect(resolveSector1BossPhase(299, 1000)).toBe(3);

    const sim = createSector1BossEncounter({
      seed: 7,
      initialActive: true,
      initialPhase: 2,
      initialHp: 300,
    });
    const beforeCount = snapshotSector1BossEncounter(sim).enemies.count;
    expect(beforeCount).toBe(1);

    stepSector1BossEncounter(sim, { playerX: 25, playerZ: 0, incomingDamage: 1 });
    const snap = snapshotSector1BossEncounter(sim);
    expect(snap.boss.hp).toBe(299);
    expect(snap.boss.phase).toBe(3);
    expect(snap.boss.enraged).toBe(true);
    expect(snap.enemies.addsCount).toBe(SECTOR1_BOSS_PHASE3_ADD_COUNT);
    expect(snap.enemies.count).toBe(beforeCount + 3);
    expect(sim.events.some((e) => e.type === 'bossPhaseChange' && e.phase === 3)).toBe(true);
    expect(sim.events.some((e) => e.type === 'bossAddWaveSpawn')).toBe(true);

    // 30% faster cadence in Phase 3 (60 * 0.7 = 42 steps)
    const p1Timing = resolveSector1BossPatternTiming('heavy_slag_slam', 1);
    const p3Timing = resolveSector1BossPatternTiming('heavy_slag_slam', 3);
    expect(p1Timing.windupSteps).toBe(60);
    expect(p3Timing.windupSteps).toBe(42);
  });

  test('Scenario: Stagger gauge completion triggers 180-step 1.5x vulnerability window and recovers cleanly', () => {
    const sim = createSector1BossEncounter({
      seed: 7,
      initialActive: true,
      initialPhase: 1,
      initialHp: 1000,
      initialStaggerGauge: 95,
    });

    // Parry slam pushes 95% -> 100%
    stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0, parrySlam: true });
    const staggeredSnap = snapshotSector1BossEncounter(sim);
    expect(staggeredSnap.boss.staggered).toBe(true);
    expect(staggeredSnap.boss.vulnerabilityMultiplier).toBe(SECTOR1_BOSS_VULNERABILITY_MULT);
    expect(staggeredSnap.boss.remainingStaggerSteps).toBe(SECTOR1_BOSS_STAGGER_DURATION_STEPS);
    expect(sim.events.some((e) => e.type === 'bossStaggerBreak')).toBe(true);

    // Incoming damage during vulnerability window is multiplied by 1.5x
    stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0, incomingDamage: 100 });
    expect(sim.hp).toBe(850);
    expect(sim.remainingStaggerSteps).toBe(179);

    // Remaining 179 steps recover cleanly
    for (let i = 0; i < 179; i++) {
      stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0 });
    }
    const recoveredSnap = snapshotSector1BossEncounter(sim);
    expect(recoveredSnap.boss.staggered).toBe(false);
    expect(recoveredSnap.boss.vulnerabilityMultiplier).toBe(1);
    expect(recoveredSnap.boss.remainingStaggerSteps).toBe(0);
    expect(recoveredSnap.boss.staggerGauge).toBe(0);
    expect(sim.events.some((e) => e.type === 'bossStaggerRecover')).toBe(true);

    // Dodging heavy slams also accumulates stagger deterministically
    stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0, dodgeHeavySlam: true });
    expect(sim.staggerGauge).toBeGreaterThan(0);
  });

  test('Scenario: Boss defeat grants guaranteed Tier 3+ reward drop, clears Sector 01, and triggers Outpost-04 debrief', () => {
    const sim = createSector1BossEncounter({
      seed: 7,
      initialActive: true,
      initialPhase: 3,
      initialHp: 1,
    });

    stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0, incomingDamage: 1 });
    const snap = snapshotSector1BossEncounter(sim);
    expect(snap.boss.hp).toBe(0);
    expect(snap.boss.defeated).toBe(true);
    expect(snap.boss.active).toBe(false);
    expect(snap.boss.gateLocked).toBe(false);
    expect(snap.boss.hazardZonesActive).toBe(false);
    expect(snap.inventory.tier3GearDropped).toBe(true);
    expect(snap.inventory.items.length).toBe(1);
    expect(snap.inventory.items[0]?.tier).toBeGreaterThanOrEqual(3);
    expect(snap.inventory.scrip).toBeGreaterThan(0);
    expect(snap.inventory.tape).toBeGreaterThan(0);
    expect(snap.inventory.redactions).toBeGreaterThan(0);
    expect(snap.sector1.cleared).toBe(true);
    expect(snap.sector1.exitGateUnlocked).toBe(true);
    expect(snap.sector1.debriefTriggered).toBe(true);
    expect(snap.sector1.debriefOutpost).toBe(SECTOR1_BOSS_OUTPOST_DEBRIEF);

    expect(sim.events.some((e) => e.type === 'bossDefeated' && e.bossId === 'vulc9_slag_construct')).toBe(
      true,
    );
    const debriefEv = sim.events.find((e) => e.type === 'triggerDebrief');
    expect(debriefEv).toBeDefined();
    if (debriefEv?.type === 'triggerDebrief') {
      expect(debriefEv.outpostId).toBe('outpost-04');
    }

    // Subsequent steps after defeat are idempotent and do not duplicate rewards
    stepSector1BossEncounter(sim, { playerX: 26, playerZ: 0, incomingDamage: 50 });
    expect(sim.events.length).toBe(0);
    expect(snapshotSector1BossEncounter(sim).inventory.items.length).toBe(1);
  });

  test('determinism and purity: identical seed replays identically and source has no three/DOM/wall-clock/film-set terms', () => {
    const runEncounter = (seed: number) => {
      const sim = createSector1BossEncounter({ seed });
      const log: unknown[] = [];
      for (let t = 0; t < 400; t++) {
        const px = t === 0 ? 19 : 24 + Math.sin(t * 0.05) * 4;
        const pz = Math.cos(t * 0.05) * 4;
        const dmg = t > 125 && t % 20 === 0 ? 75 : 0;
        const events = stepSector1BossEncounter(sim, {
          playerX: px,
          playerZ: pz,
          incomingDamage: dmg,
          parrySlam: t === 145,
          dodgeHeavySlam: t === 210,
        });
        if (events.length > 0) log.push(...events);
      }
      return { log, snap: snapshotSector1BossEncounter(sim) };
    };

    expect(runEncounter(7)).toEqual(runEncounter(7));

    const srcPath = resolve(import.meta.dirname, '../../../src/sim/ai/bossChoreography.ts');
    const src = readFileSync(srcPath, 'utf8');
    expect(/\bfrom\s+['"]three\b/.test(src)).toBe(false);
    expect(/\b(window|document|Math\.random|Date\.now)\b/.test(src)).toBe(false);
    const forbiddenFilmSet =
      /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re))\b/i;
    expect(forbiddenFilmSet.test(src)).toBe(false);
  });
});
