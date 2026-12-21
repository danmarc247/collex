import { describe, expect, it } from 'vitest';
import {
  ACT5_AFFIX_DEFS,
  ACT5_AFFIX_IDS,
  ACT5_AFFIX_STAT_BOUNDS,
  ACT5_BOSS_STAT_BOUNDS,
  ACT5_ELITE_STAT_MULTIPLIERS,
  ACT5_ENEMY_KINDS,
  ACT5_ENEMY_ROSTER,
  ACT5_ENEMY_STAT_BOUNDS,
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_ID,
  ACT5_FINALE_BOSS_SPEC,
  ACT5_RELIC_CATALOG,
  ACT5_REWARD_DROP_BOUNDS,
  ACT5_REWARD_PROFILES,
  ACT5_SINGULARITY_COUNTDOWN_STEPS,
  ACT5_STAT_CATALYST_CATALOG,
  ACT5_STEP_SECONDS,
  ACT5_TEMPORAL_DISTORTION_DURATION_STEPS,
  ACT5_ZONE_BOSS_IDS,
  ACT5_ZONE_BOSS_SPECS,
  computeAct5EnemyStats,
  computeAct5PlayerSpeedWithDistortion,
  createAct5EncounterSim,
  createAct5ResonanceShockwave,
  createAct5SingularityState,
  createAct5SweepingLaser,
  evaluateAct5ArbiterShieldHit,
  evaluateAct5FinalePhaseTransition,
  evaluateAct5HoundPounce,
  evaluateAct5WeaverBlinkAndTether,
  resolveAct5Affix,
  resolveAct5EnemyKind,
  resolveAct5FinaleAttack,
  resolveAct5FinaleBossPhase,
  resolveAct5FinaleVictoryPayout,
  rollAct5EliteAffix,
  rollAct5RewardDrop,
  stepAct5EncounterSim,
  stepAct5ResonanceShockwave,
  stepAct5SingularityState,
  stepAct5SweepingLaser,
  stepAct5TemporalDistortionFields,
} from '../../../src/sim/enemies/act5CollapseRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';

describe('final boss name', () => {
  it('is Pale Sovereign wherever the player can read it', () => {
    expect(ACT5_FINALE_BOSS_SPEC.name).toBe('The Pale Sovereign');
    expect(JSON.stringify(TILESET_ECOLOGIES.wet_room_finale)).toContain('THE PALE SOVEREIGN');
    const shown = [
      ACT5_FINALE_BOSS_SPEC.name,
      ACT5_FINALE_BOSS_SPEC.title,
      ...Object.values(ACT5_RELIC_CATALOG).map((relic) => relic.name),
    ];
    for (const text of shown) expect(text).not.toMatch(/interlocutor/i);
  });
});

describe('Act V Signal Collapse Enemy Roster', () => {
  it('uses an exact 1/60s fixed simulation step, 60-step distortion, and 300-step singularity countdown', () => {
    expect(ACT5_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(ACT5_TEMPORAL_DISTORTION_DURATION_STEPS).toBe(60);
    expect(ACT5_TEMPORAL_DISTORTION_DURATION_STEPS * ACT5_STEP_SECONDS).toBeCloseTo(1.0, 12);
    expect(ACT5_SINGULARITY_COUNTDOWN_STEPS).toBe(300);
    expect(ACT5_SINGULARITY_COUNTDOWN_STEPS * ACT5_STEP_SECONDS).toBeCloseTo(5.0, 12);
  });

  it('defines the three Act V enemy archetypes with bounded stats and case-insensitive aliases', () => {
    expect(ACT5_ENEMY_KINDS).toEqual(['synaptic_weaver', 'astrolabe_arbiter', 'void_fracture_hound']);

    for (const kind of ACT5_ENEMY_KINDS) {
      const def = ACT5_ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.silhouette.length).toBeGreaterThan(0);
      expect(def.baseColor.startsWith('#')).toBe(true);

      expect(def.hp).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxHp);
      expect(def.damage).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.armor).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minArmor);
      expect(def.armor).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxArmor);
      expect(def.speed).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.radius).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minRadius);
      expect(def.radius).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxRadius);
      expect(def.attackRange).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxAggroRadius);
      expect(def.telegraphSteps).toBeLessThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.maxTelegraphSteps);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
        expect(def.keepMin).toBeGreaterThan(0);
        expect(def.keepMax).toBeGreaterThan(def.keepMin);
        expect(def.projectileSpeed).toBeGreaterThan(0);
        expect(def.projectileRadius).toBeGreaterThan(0);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT5_ENEMY_STAT_BOUNDS.minTelegraphSteps);
        expect(def.keepMin).toBe(0);
        expect(def.keepMax).toBe(0);
        expect(def.projectileSpeed).toBe(0);
      }
    }

    expect(resolveAct5EnemyKind('Weaver')).toBe('synaptic_weaver');
    expect(resolveAct5EnemyKind('Synaptic Weaver')).toBe('synaptic_weaver');
    expect(resolveAct5EnemyKind('arbiter')).toBe('astrolabe_arbiter');
    expect(resolveAct5EnemyKind('Void Fracture Hound')).toBe('void_fracture_hound');
    expect(resolveAct5EnemyKind('unknown_archetype')).toBeUndefined();
  });

  it('executes deterministic Synaptic Weaver teleport blink when distance exceeds threshold and stacks anomaly buildup', () => {
    const weaver = ACT5_ENEMY_ROSTER.synaptic_weaver;
    expect(weaver.mechanic.kind).toBe('synaptic_tether');

    // Beyond blink trigger distance (14m > 10m): teleports deterministically and fires tether
    const farResultA = evaluateAct5WeaverBlinkAndTether({
      weaverX: 14,
      weaverY: 0,
      targetX: 0,
      targetY: 0,
      blinkCooldownRemainingSteps: 0,
      currentAnomalyBuildup: 80,
      currentAnomalyStacks: 0,
    });
    const farResultB = evaluateAct5WeaverBlinkAndTether({
      weaverX: 14,
      weaverY: 0,
      targetX: 0,
      targetY: 0,
      blinkCooldownRemainingSteps: 0,
      currentAnomalyBuildup: 80,
      currentAnomalyStacks: 0,
    });
    expect(farResultA).toEqual(farResultB);
    expect(farResultA.blinked).toBe(true);
    expect(farResultA.tetherFired).toBe(true);
    expect(farResultA.distanceAfterMove).toBeCloseTo(6.2, 2);
    expect(farResultA.nextBlinkCooldownSteps).toBe(120);
    expect(farResultA.anomalyTriggered).toBe(true);
    expect(farResultA.anomalyStacks).toBe(1);
    expect(farResultA.anomalyBuildup).toBe(4);

    // Within tether range and on cooldown: no blink, still builds tether anomaly
    const closeResult = evaluateAct5WeaverBlinkAndTether({
      weaverX: 6,
      weaverY: 0,
      targetX: 0,
      targetY: 0,
      blinkCooldownRemainingSteps: 60,
      currentAnomalyBuildup: farResultA.anomalyBuildup,
      currentAnomalyStacks: farResultA.anomalyStacks,
    });
    expect(closeResult.blinked).toBe(false);
    expect(closeResult.tetherFired).toBe(true);
    expect(closeResult.anomalyBuildup).toBe(28);
    expect(closeResult.anomalyStacks).toBe(1);
  });

  it('deflects HP damage on Astrolabe Arbiter while kinetic shield holds and fires orbital barrage on break', () => {
    const arbiter = ACT5_ENEMY_ROSTER.astrolabe_arbiter;
    expect(arbiter.mechanic.kind).toBe('astrolabe_aegis');

    // First strike partially damages shield, deflects all HP damage, no barrage yet
    const hit1 = evaluateAct5ArbiterShieldHit({
      hp: 340,
      shieldHp: 120,
      rawDamage: 70,
      armor: 18,
      arbiterX: 8,
      arbiterY: 2,
      targetX: 0,
      targetY: 2,
    });
    expect(hit1.deflected).toBe(true);
    expect(hit1.shieldDepletedNow).toBe(false);
    expect(hit1.nextShieldHp).toBe(50);
    expect(hit1.nextHp).toBe(340);
    expect(hit1.hpDamage).toBe(0);
    expect(hit1.barrageTriggered).toBe(false);
    expect(hit1.barrageProjectiles).toHaveLength(0);

    // Second strike depletes kinetic shield, triggering 8-bolt orbital barrage counter-attack
    const hit2 = evaluateAct5ArbiterShieldHit({
      hp: hit1.nextHp,
      shieldHp: hit1.nextShieldHp,
      rawDamage: 90,
      armor: 18,
      arbiterX: 8,
      arbiterY: 2,
      targetX: 0,
      targetY: 2,
    });
    expect(hit2.deflected).toBe(true);
    expect(hit2.shieldDepletedNow).toBe(true);
    expect(hit2.nextShieldHp).toBe(0);
    expect(hit2.nextHp).toBe(340);
    expect(hit2.barrageTriggered).toBe(true);
    expect(hit2.barrageProjectiles).toHaveLength(8);
    expect(hit2.barrageProjectiles.every((p) => p.damage > 0 && p.speed > 0)).toBe(true);

    // Subsequent strike with depleted shield deals direct HP damage minus armor
    const hit3 = evaluateAct5ArbiterShieldHit({
      hp: hit2.nextHp,
      shieldHp: hit2.nextShieldHp,
      rawDamage: 90,
      armor: 18,
      arbiterX: 8,
      arbiterY: 2,
      targetX: 0,
      targetY: 2,
    });
    expect(hit3.deflected).toBe(false);
    expect(hit3.hpDamage).toBe(72);
    expect(hit3.nextHp).toBe(268);
  });

  it('spawns a 60-step temporal distortion field on Void Fracture Hound pounce that slows player movement', () => {
    const pounce = evaluateAct5HoundPounce({
      houndId: 'hound_0',
      houndX: 4.5,
      houndY: 0,
      targetX: 0,
      targetY: 0,
      pounceCooldownRemainingSteps: 0,
    });
    expect(pounce.pounced).toBe(true);
    expect(pounce.pounceDamage).toBeGreaterThan(ACT5_ENEMY_ROSTER.void_fracture_hound.damage);
    expect(pounce.distortionField).not.toBeNull();
    expect(pounce.distortionField?.remainingSteps).toBe(60);

    let fields = pounce.distortionField ? [pounce.distortionField] : [];
    const baseSpeed = 6.0;

    // Inside distortion field during all 60 steps: movement speed is slowed
    for (let step = 1; step <= 60; step++) {
      const speedRes = computeAct5PlayerSpeedWithDistortion(baseSpeed, 0.5, 0, fields);
      expect(speedRes.slowed).toBe(true);
      expect(speedRes.effectiveSpeed).toBeLessThan(baseSpeed);
      fields = [...stepAct5TemporalDistortionFields(fields)];
    }

    // After 60 simulation steps, distortion field expires and speed restores
    expect(fields).toHaveLength(0);
    const afterRes = computeAct5PlayerSpeedWithDistortion(baseSpeed, 0.5, 0, fields);
    expect(afterRes.slowed).toBe(false);
    expect(afterRes.effectiveSpeed).toBe(baseSpeed);
  });
});

describe('Act V Paradox / Collapse Affix Packs', () => {
  it('validates all 6 Paradox/Collapse affixes, deterministic rolling, and computed elite stats', () => {
    expect(ACT5_AFFIX_IDS).toHaveLength(6);

    for (const id of ACT5_AFFIX_IDS) {
      const def = ACT5_AFFIX_DEFS[id];
      expect(def.id).toBe(id);
      expect(def.hpMult).toBeGreaterThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.minHpMult);
      expect(def.hpMult).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxHpMult);
      expect(def.damageMult).toBeGreaterThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.minDamageMult);
      expect(def.damageMult).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxDamageMult);
      expect(def.radiusMult).toBeGreaterThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.minRadiusMult);
      expect(def.radiusMult).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxRadiusMult);
      expect(def.speedMult).toBeGreaterThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.minSpeedMult);
      expect(def.speedMult).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxSpeedMult);
      expect(def.armorBonus).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxArmorBonus);
      expect(def.shieldRatio).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxShieldRatio);
      expect(def.deathExplosionRadius).toBeLessThanOrEqual(ACT5_AFFIX_STAT_BOUNDS.maxDeathExplosionRadius);
    }

    expect(resolveAct5Affix('paradox-tethered')?.id).toBe('paradox_tethered');
    expect(resolveAct5Affix('ASTRA BARRIER')?.id).toBe('astrolabe_bastion');
    expect(resolveAct5Affix('Temporal Fracture')?.id).toBe('temporal_fracture');

    const rolledA = rollAct5EliteAffix(77, 'astrolabe_abyss');
    const rolledB = rollAct5EliteAffix(77, 'astrolabe_abyss');
    expect(rolledA).toEqual(rolledB);

    const eliteStats = computeAct5EnemyStats('astrolabe_arbiter', {
      elite: true,
      affix: 'astrolabe_bastion',
      level: 3,
    });
    expect(eliteStats.elite).toBe(true);
    expect(eliteStats.affix?.id).toBe('astrolabe_bastion');
    expect(eliteStats.hp).toBeGreaterThan(
      ACT5_ENEMY_ROSTER.astrolabe_arbiter.hp * ACT5_ELITE_STAT_MULTIPLIERS.hp * 0.9,
    );
    expect(eliteStats.shield).toBeGreaterThan(0);
  });
});

describe('Wet Room Finale Capstone Boss & Zone Boss Choreography', () => {
  it('validates Zone Bosses and Finale Boss stat bounds', () => {
    expect(ACT5_ZONE_BOSS_IDS).toEqual(['splintered_weaver', 'celestial_parallax', 'cortex_node_zero']);
    for (const id of ACT5_ZONE_BOSS_IDS) {
      const spec = ACT5_ZONE_BOSS_SPECS[id];
      expect(spec.maxHp).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minZoneBossHp);
      expect(spec.maxHp).toBeLessThanOrEqual(ACT5_BOSS_STAT_BOUNDS.maxZoneBossHp);
      expect(spec.baseDamage).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minDamage);
      expect(spec.baseDamage).toBeLessThanOrEqual(ACT5_BOSS_STAT_BOUNDS.maxDamage);
      expect(spec.patterns.length).toBeGreaterThanOrEqual(3);
    }

    expect(ACT5_FINALE_BOSS_SPEC.id).toBe(ACT5_FINALE_BOSS_ID);
    expect(ACT5_FINALE_BOSS_SPEC.maxHp).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minFinaleHp);
    expect(ACT5_FINALE_BOSS_SPEC.maxHp).toBeLessThanOrEqual(ACT5_BOSS_STAT_BOUNDS.maxFinaleHp);

    for (const spec of Object.values(ACT5_FINALE_ATTACK_SPECS)) {
      expect(spec.windupSteps).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minWindupSteps);
      expect(spec.windupSteps).toBeLessThanOrEqual(ACT5_BOSS_STAT_BOUNDS.maxWindupSteps);
      expect(spec.activeSteps).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minActiveSteps);
      expect(spec.activeSteps).toBeLessThanOrEqual(ACT5_BOSS_STAT_BOUNDS.maxActiveSteps);
    }
  });

  it('transitions at 75% (Phase 1 resonance shockwaves), 40% (Phase 2 dimensional folding), and 0% (Phase 3 singularity)', () => {
    const maxHp = ACT5_FINALE_BOSS_SPEC.maxHp;
    expect(resolveAct5FinaleBossPhase(maxHp, maxHp)).toBe(0);
    expect(resolveAct5FinaleBossPhase(Math.floor(maxHp * 0.75), maxHp)).toBe(1);
    expect(resolveAct5FinaleBossPhase(Math.floor(maxHp * 0.4), maxHp)).toBe(2);
    expect(resolveAct5FinaleBossPhase(0, maxHp)).toBe(3);

    // Phase 1: crossing 75% activates containment breach resonance shockwaves
    const t1 = evaluateAct5FinalePhaseTransition(Math.round(maxHp * 0.78), Math.round(maxHp * 0.74), maxHp);
    expect(t1.transitioned).toBe(true);
    expect(t1.previousPhase).toBe(0);
    expect(t1.nextPhase).toBe(1);
    expect(t1.resonanceShockwavesActive).toBe(true);
    expect(t1.dimensionalFoldActive).toBe(false);
    expect(t1.singularityExposed).toBe(false);

    // Phase 2: crossing 40% folds dimensional geometry, summons void fracture hounds, and activates sweeping lasers
    const t2 = evaluateAct5FinalePhaseTransition(Math.round(maxHp * 0.45), Math.round(maxHp * 0.39), maxHp);
    expect(t2.transitioned).toBe(true);
    expect(t2.previousPhase).toBe(1);
    expect(t2.nextPhase).toBe(2);
    expect(t2.dimensionalFoldActive).toBe(true);
    expect(t2.sweepingLasersActive).toBe(true);
    expect(t2.addKind).toBe('void_fracture_hound');
    expect(t2.addSpawnCount).toBe(3);

    // Phase 3: reaching 0% exposes terminal singularity for 300-step countdown interval
    const t3 = evaluateAct5FinalePhaseTransition(Math.round(maxHp * 0.05), 0, maxHp);
    expect(t3.transitioned).toBe(true);
    expect(t3.previousPhase).toBe(2);
    expect(t3.nextPhase).toBe(3);
    expect(t3.singularityExposed).toBe(true);
    expect(t3.singularityCountdownSteps).toBe(300);

    for (const phase of [0, 1, 2, 3] as const) {
      const plan = resolveAct5FinaleAttack(phase, 0);
      expect(plan.damage).toBeGreaterThan(0);
      expect(plan.windupSteps).toBeGreaterThanOrEqual(ACT5_BOSS_STAT_BOUNDS.minWindupSteps);
    }
  });

  it('requires jumping to clear Phase 1 resonance shockwave rings and sweeps lasers in Phase 2', () => {
    let ring = createAct5ResonanceShockwave(0, 0, 1);
    expect(ring.requiresJump).toBe(true);

    // Advance ring to reach player at distance ~2.0m
    let hitGrounded = false;
    let dodgedJumping = true;
    for (let s = 0; s < 15; s++) {
      const grounded = stepAct5ResonanceShockwave(ring, { x: 2.0, y: 0, radius: 0.45, jumping: false });
      const jumped = stepAct5ResonanceShockwave(ring, { x: 2.0, y: 0, radius: 0.45, jumping: true });
      if (grounded.hitPlayer) hitGrounded = true;
      if (jumped.hitPlayer) dodgedJumping = false;
      ring = grounded.ring;
    }
    expect(hitGrounded).toBe(true);
    expect(dodgedJumping).toBe(true);

    // Phase 2 sweeping laser intersects target along beam sweep arc
    let laser = createAct5SweepingLaser(0, 0, -0.1, 2);
    let laserHit = false;
    for (let s = 0; s < 15; s++) {
      const res = stepAct5SweepingLaser(laser, { x: 8, y: 1.5, radius: 0.45 });
      if (res.hitPlayer) laserHit = true;
      laser = res.laser;
    }
    expect(laserHit).toBe(true);
  });

  it('runs the Phase 3 exposed singularity for exactly 300 steps before triggering final victory sequence', () => {
    let sing = createAct5SingularityState();
    expect(sing.exposed).toBe(true);
    expect(sing.countdownStepsRemaining).toBe(300);

    for (let s = 1; s < 300; s++) {
      sing = stepAct5SingularityState(sing, 2);
      expect(sing.countdownStepsRemaining).toBe(300 - s);
      expect(sing.victoryTriggered).toBe(false);
      expect(sing.endingSequenceReady).toBe(false);
    }

    sing = stepAct5SingularityState(sing, 2);
    expect(sing.countdownStepsRemaining).toBe(0);
    expect(sing.overloaded).toBe(true);
    expect(sing.victoryTriggered).toBe(true);
    expect(sing.endingSequenceReady).toBe(true);
  });
});

describe('Act V Friction-Gated Tier 5-6 Paradox Reward Drop Metadata', () => {
  it('validates relic and catalyst catalogs and gates Tier 6 Paradox drops strictly on friction > 0', () => {
    expect(ACT5_RELIC_CATALOG.length).toBeGreaterThanOrEqual(7);
    expect(ACT5_STAT_CATALYST_CATALOG.length).toBeGreaterThanOrEqual(3);

    for (const profile of Object.values(ACT5_REWARD_PROFILES)) {
      expect(profile.minItemTier).toBeGreaterThanOrEqual(ACT5_REWARD_DROP_BOUNDS.minTier);
      expect(profile.frictionGatedMaxTier).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxTier);
      expect(profile.guaranteedItemCount).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxGuaranteedItems);
      expect(profile.scripMax).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxScrip);
      expect(profile.tapeMax).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxTape);
    }

    // Without Friction (friction = 0): Tier 6 Paradox drops are gated; payout is capped at Tier 5
    const noFriction = resolveAct5FinaleVictoryPayout(42, 0);
    expect(noFriction.tier6Unlocked).toBe(false);
    expect(noFriction.paradoxGateReason).toBe('friction_required');
    expect(noFriction.items.every((item) => item.tier <= 5 && !item.paradox)).toBe(true);
    expect(noFriction.catalysts.every((c) => c.minFriction === 0)).toBe(true);
    expect(noFriction.triggersEndingTransition).toBe(true);

    // With Friction > 0 (friction = 50): Tier 6 Unredacted Paradox items and Paradox catalysts unlock
    const withFrictionA = resolveAct5FinaleVictoryPayout(42, 50);
    const withFrictionB = resolveAct5FinaleVictoryPayout(42, 50);
    expect(withFrictionA).toEqual(withFrictionB);
    expect(withFrictionA.tier6Unlocked).toBe(true);
    expect(withFrictionA.paradoxGateReason).toBeNull();
    expect(withFrictionA.items.some((item) => item.tier === 6 && item.paradox)).toBe(true);
    expect(withFrictionA.items.some((item) => item.tier === 5)).toBe(true);
    expect(withFrictionA.catalysts.some((c) => c.minFriction > 0)).toBe(true);
    expect(withFrictionA.triggersEndingTransition).toBe(true);

    const eliteWithFriction = rollAct5RewardDrop('act5_elite', 99, { friction: 60 });
    expect(eliteWithFriction.tier6Unlocked).toBe(true);
    expect(eliteWithFriction.triggersEndingTransition).toBe(false);
  });
});

describe('Act V Deterministic Simulation Compliance', () => {
  it('produces identical state across 1,000 steps and triggers victory payout + ending after Phase 3', () => {
    let runA = createAct5EncounterSim(42, { friction: 40 });
    let runB = createAct5EncounterSim(42, { friction: 40 });

    for (let step = 0; step < 1000; step++) {
      const action = {
        moveX: step % 120 < 60 ? 1 : -0.5,
        moveY: step % 90 < 45 ? 0.5 : -1,
        fire: true,
        jump: step % 45 === 0,
      };
      runA = stepAct5EncounterSim(runA, action, ACT5_STEP_SECONDS);
      runB = stepAct5EncounterSim(runB, action, ACT5_STEP_SECONDS);
    }

    expect(runA.stepCount).toBe(1000);
    expect(runA).toEqual(runB);
    expect(runA.finaleBoss.hp).toBe(0);
    expect(runA.finaleBoss.phase).toBe(3);
    expect(runA.finaleBoss.singularity?.victoryTriggered).toBe(true);
    expect(runA.victoryPayout?.tier6Unlocked).toBe(true);
    expect(runA.endingTransitionTriggered).toBe(true);
  });
});
