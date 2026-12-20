import { describe, expect, it } from 'vitest';
import {
  ACT3_AFFIX_DEFS,
  ACT3_AFFIX_IDS,
  ACT3_AFFIX_STAT_BOUNDS,
  ACT3_BEAM_SPLIT_CONVERGING_COUNT,
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_BOSS_STAT_BOUNDS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_CAPSTONE_BOSS_ID,
  ACT3_CAPSTONE_BOSS_SPEC,
  ACT3_ELITE_STAT_MULTIPLIERS,
  ACT3_ENEMY_KINDS,
  ACT3_ENEMY_ROSTER,
  ACT3_ENEMY_STAT_BOUNDS,
  ACT3_RELIC_CATALOG,
  ACT3_REWARD_DROP_BOUNDS,
  ACT3_REWARD_PROFILES,
  ACT3_STEP_SECONDS,
  ACT3_ZONE_BOSS_IDS,
  ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
  ACT3_ZONE_BOSS_SPECS,
  applyAct3OpticMitigation,
  computeAct3EnemyStats,
  createAct3BeamSplitState,
  createAct3EncounterSim,
  evaluateAct3BossPhaseTransition,
  evaluateAct3MonolithBarrier,
  evaluateAct3SentinelDeflection,
  evaluateAct3ZoneBossRefractionTransition,
  isAct3PrismShieldPulseActive,
  refractAct3PrismBolt,
  resolveAct3Affix,
  resolveAct3BossPhase,
  resolveAct3CapstoneAttack,
  resolveAct3EnemyKind,
  resolveAct3OpticStalkerAmbush,
  resolveAct3ZoneBossRefractionStage,
  rollAct3EliteAffix,
  rollAct3RewardDrop,
  stepAct3BeamSplitState,
  stepAct3EncounterSim,
} from '../../../src/sim/enemies/act3GalleryRoster';

const DEG = Math.PI / 180;

describe('Act III Gallery & Optic Mirage Enemy Roster', () => {
  it('uses an exact 1/60s fixed simulation step', () => {
    expect(ACT3_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(ACT3_BEAM_SPLIT_TELEGRAPH_STEPS * ACT3_STEP_SECONDS).toBeCloseTo(1.5, 12);
  });

  it('defines the four Act III enemy archetypes with strictly bounded stats and aliases', () => {
    expect(ACT3_ENEMY_KINDS).toEqual([
      'refractive_sentinel',
      'prism_caster',
      'optic_stalker',
      'monolith_warden',
    ]);

    for (const kind of ACT3_ENEMY_KINDS) {
      const def = ACT3_ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.silhouette.length).toBeGreaterThan(0);
      expect(def.baseColor.startsWith('#')).toBe(true);

      expect(def.hp).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxHp);
      expect(def.damage).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.armor).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minArmor);
      expect(def.armor).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxArmor);
      expect(def.speed).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.radius).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minRadius);
      expect(def.radius).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxRadius);
      expect(def.attackRange).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxAggroRadius);
      expect(def.telegraphSteps).toBeLessThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.maxTelegraphSteps);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
        expect(def.keepMin).toBeGreaterThan(0);
        expect(def.keepMax).toBeGreaterThan(def.keepMin);
        expect(def.projectileSpeed).toBeGreaterThan(0);
        expect(def.projectileRadius).toBeGreaterThan(0);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT3_ENEMY_STAT_BOUNDS.minTelegraphSteps);
        expect(def.keepMin).toBe(0);
        expect(def.keepMax).toBe(0);
        expect(def.projectileSpeed).toBe(0);
      }
    }

    expect(resolveAct3EnemyKind('Sentinel')).toBe('refractive_sentinel');
    expect(resolveAct3EnemyKind('Prism Projector')).toBe('prism_caster');
    expect(resolveAct3EnemyKind('optic stalker')).toBe('optic_stalker');
    expect(resolveAct3EnemyKind('WARDEN')).toBe('monolith_warden');
    expect(resolveAct3EnemyKind('unknown')).toBeUndefined();
  });

  it('deflects front-facing attacks within 45 degrees on Refractive Sentinel without taking damage', () => {
    const sentinel = ACT3_ENEMY_ROSTER.refractive_sentinel;
    expect(sentinel.mechanic.kind).toBe('refractive_deflection');
    if (sentinel.mechanic.kind === 'refractive_deflection') {
      expect(sentinel.mechanic.shieldHalfAngleRad).toBeCloseTo(45 * DEG, 8);
      expect(sentinel.mechanic.beamPulseDurationSteps).toBeGreaterThan(0);
    }

    // Sentinel faces +X (0 rad). Projectile travels from +X toward sentinel (PI rad), 20 deg off-axis.
    const deflectedA = evaluateAct3SentinelDeflection({
      sentinelFacingRad: 0,
      projectileTravelAngleRad: Math.PI + 20 * DEG,
      projectileDamage: 40,
    });
    const deflectedB = evaluateAct3SentinelDeflection({
      sentinelFacingRad: 0,
      projectileTravelAngleRad: Math.PI + 20 * DEG,
      projectileDamage: 40,
    });
    expect(deflectedA).toEqual(deflectedB);
    expect(deflectedA.deflected).toBe(true);
    expect(deflectedA.damageApplied).toBe(0);
    expect(deflectedA.deflectedAngleRad).toBeCloseTo(-20 * DEG, 8);

    // Boundary check at exactly 45 degrees still deflects
    const edgeDeflect = evaluateAct3SentinelDeflection({
      sentinelFacingRad: 0,
      projectileTravelAngleRad: Math.PI + 45 * DEG,
      projectileDamage: 40,
    });
    expect(edgeDeflect.deflected).toBe(true);
    expect(edgeDeflect.damageApplied).toBe(0);

    // Flank shot at 60 degrees bypasses the front shield and applies full damage
    const flankHit = evaluateAct3SentinelDeflection({
      sentinelFacingRad: 0,
      projectileTravelAngleRad: Math.PI + 60 * DEG,
      projectileDamage: 40,
    });
    expect(flankHit.deflected).toBe(false);
    expect(flankHit.damageApplied).toBe(40);
  });

  it('fractures incoming energy bolts on Prism Caster into 3 secondary scatter projectiles with reduced damage', () => {
    const caster = ACT3_ENEMY_ROSTER.prism_caster;
    expect(caster.mechanic.kind).toBe('prism_refraction');

    const incomingDamage = 50;
    const refraction = refractAct3PrismBolt({
      incomingAngleRad: 0.25,
      incomingDamage,
      coreHit: true,
    });
    expect(refraction.fractured).toBe(true);
    expect(refraction.scatterProjectiles).toHaveLength(3);

    for (const bolt of refraction.scatterProjectiles) {
      expect(bolt.damage).toBeGreaterThan(0);
      expect(bolt.damage).toBeLessThan(incomingDamage);
      expect(bolt.speed).toBeGreaterThan(0);
    }

    const angles = refraction.scatterProjectiles.map((b) => b.angleRad);
    expect(new Set(angles).size).toBe(3);
  });

  it('drops Optic Stalker stealth on ambush strike, applying vulnerability debuff and burst damage', () => {
    const stalker = ACT3_ENEMY_ROSTER.optic_stalker;
    expect(stalker.mechanic.kind).toBe('optic_stealth');

    const ambush = resolveAct3OpticStalkerAmbush({
      cloaked: true,
      distanceToTarget: 2.0,
      baseDamage: stalker.damage,
    });
    expect(ambush.ambushed).toBe(true);
    expect(ambush.nextCloaked).toBe(false);
    expect(ambush.vulnerabilityApplied).toBe(true);
    expect(ambush.vulnerabilityPct).toBeGreaterThan(0);
    expect(ambush.vulnerabilityDurationSteps).toBeGreaterThan(0);
    expect(ambush.burstDamage).toBeGreaterThan(stalker.damage);

    const outOfRange = resolveAct3OpticStalkerAmbush({
      cloaked: true,
      distanceToTarget: 6.0,
      baseDamage: stalker.damage,
    });
    expect(outOfRange.ambushed).toBe(false);
    expect(outOfRange.nextCloaked).toBe(true);
    expect(outOfRange.vulnerabilityApplied).toBe(false);
  });

  it('deploys an immovable blocking energy barrier when Monolith Warden falls below 50% HP', () => {
    const warden = ACT3_ENEMY_ROSTER.monolith_warden;
    expect(warden.mechanic.kind).toBe('monolith_barrier');

    const aboveThreshold = evaluateAct3MonolithBarrier({
      hp: 170,
      maxHp: 340,
      barrierActive: false,
      cooldownRemainingSteps: 0,
      wardenX: 4,
      wardenY: 2,
      facingRad: 0,
    });
    expect(aboveThreshold.shouldDeploy).toBe(false);
    expect(aboveThreshold.barrier).toBeNull();

    const belowThreshold = evaluateAct3MonolithBarrier({
      hp: 169,
      maxHp: 340,
      barrierActive: false,
      cooldownRemainingSteps: 0,
      wardenX: 4,
      wardenY: 2,
      facingRad: 0,
    });
    expect(belowThreshold.shouldDeploy).toBe(true);
    expect(belowThreshold.barrier).not.toBeNull();
    expect(belowThreshold.barrier?.blocksMovement).toBe(true);
    expect(belowThreshold.barrier?.blocksProjectiles).toBe(true);
    expect(belowThreshold.barrier?.hp).toBeGreaterThan(0);
  });
});

describe('Act III Optic/Refractive Affix Packs', () => {
  it('defines all six Act III affixes within bounds and resolves aliases', () => {
    expect(ACT3_AFFIX_IDS).toEqual([
      'prism_shielded',
      'refractive_mirror',
      'chromatic_split',
      'optic_mirage',
      'ultraviolet_flare',
      'monolith_bastion',
    ]);

    for (const id of ACT3_AFFIX_IDS) {
      const affix = ACT3_AFFIX_DEFS[id];
      expect(affix.hpMult).toBe(ACT3_ELITE_STAT_MULTIPLIERS.hp);
      expect(affix.damageMult).toBe(ACT3_ELITE_STAT_MULTIPLIERS.damage);
      expect(affix.radiusMult).toBe(ACT3_ELITE_STAT_MULTIPLIERS.radius);
      expect(affix.hpMult).toBeGreaterThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.minHpMult);
      expect(affix.hpMult).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxHpMult);
      expect(affix.damageMult).toBeGreaterThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.minDamageMult);
      expect(affix.damageMult).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxDamageMult);
      expect(affix.speedMult).toBeGreaterThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.minSpeedMult);
      expect(affix.speedMult).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxSpeedMult);
      expect(affix.armorBonus).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxArmorBonus);
      expect(affix.shieldRatio).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxShieldRatio);
      expect(affix.statusReflectRatio).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxStatusReflectRatio);
      expect(affix.deathExplosionRadius).toBeLessThanOrEqual(ACT3_AFFIX_STAT_BOUNDS.maxDeathExplosionRadius);
      expect(affix.lootTierBonus).toBeGreaterThanOrEqual(1);
      expect(affix.scripBonus).toBeGreaterThan(0);
    }

    expect(resolveAct3Affix('Prism-Shielded')?.id).toBe('prism_shielded');
    expect(resolveAct3Affix('MIRRORED')?.id).toBe('refractive_mirror');
    expect(resolveAct3Affix('Chromatic Split')?.id).toBe('chromatic_split');
    expect(resolveAct3Affix('optic mirage')?.id).toBe('optic_mirage');
    expect(resolveAct3Affix('UV Flare')?.id).toBe('ultraviolet_flare');
    expect(resolveAct3Affix('monolith bastion')?.id).toBe('monolith_bastion');

    expect(rollAct3EliteAffix(42, 'bloom_gallery').id).toBe(rollAct3EliteAffix(42, 'bloom_gallery').id);
  });

  it('grants Prism-Shielded periodic invulnerability pulses that reflect incoming status buildup', () => {
    const prismShielded = ACT3_AFFIX_DEFS.prism_shielded;
    const stats = computeAct3EnemyStats('monolith_warden', { affix: 'prism_shielded', level: 2 });
    expect(stats.elite).toBe(true);
    expect(stats.affix?.id).toBe('prism_shielded');
    expect(stats.shield).toBe(Math.round(stats.hp * prismShielded.shieldRatio));

    // Step 10 is inside pulse window [0, 45) of cycle 210
    expect(isAct3PrismShieldPulseActive(prismShielded, 10)).toBe(true);
    const duringPulse = applyAct3OpticMitigation({
      hp: stats.hp,
      shield: stats.shield,
      rawDamage: 120,
      armor: stats.armor,
      affix: prismShielded,
      stepIndex: 10,
      incomingStatusKind: 'arc_shock',
      incomingStatusBuildup: 28,
    });
    expect(duringPulse.invulnerable).toBe(true);
    expect(duringPulse.hpDamage).toBe(0);
    expect(duringPulse.shieldAbsorbed).toBe(0);
    expect(duringPulse.nextHp).toBe(stats.hp);
    expect(duringPulse.nextShield).toBe(stats.shield);
    expect(duringPulse.appliedStatusBuildup).toBe(0);
    expect(duringPulse.reflectedStatusKind).toBe('arc_shock');
    expect(duringPulse.reflectedStatusBuildup).toBe(28);

    // Step 60 is outside pulse window [0, 45)
    expect(isAct3PrismShieldPulseActive(prismShielded, 60)).toBe(false);
    const outsidePulse = applyAct3OpticMitigation({
      hp: stats.hp,
      shield: stats.shield,
      rawDamage: 120,
      armor: stats.armor,
      affix: prismShielded,
      stepIndex: 60,
      incomingStatusKind: 'arc_shock',
      incomingStatusBuildup: 28,
    });
    expect(outsidePulse.invulnerable).toBe(false);
    expect(outsidePulse.mitigatedDamage).toBeGreaterThan(0);
    expect(outsidePulse.appliedStatusBuildup).toBe(28);
    expect(outsidePulse.reflectedStatusBuildup).toBe(0);
  });
});

describe('Act III Zone Bosses & Capstone Boss 3-Phase Choreography', () => {
  it('triggers invulnerable refraction phases and summons sentinels at 75%, 50%, and 25% HP on Zone Bosses', () => {
    expect(ACT3_ZONE_BOSS_IDS).toEqual([
      'ultraviolet_choreographer',
      'three_panel_warden',
      'ruby_chevron_prime',
    ]);
    expect(ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS).toEqual([0.75, 0.5, 0.25]);

    for (const id of ACT3_ZONE_BOSS_IDS) {
      const boss = ACT3_ZONE_BOSS_SPECS[id];
      expect(boss.maxHp).toBeGreaterThanOrEqual(ACT3_BOSS_STAT_BOUNDS.minZoneBossHp);
      expect(boss.maxHp).toBeLessThanOrEqual(ACT3_BOSS_STAT_BOUNDS.maxZoneBossHp);
      expect(boss.baseDamage).toBeGreaterThanOrEqual(ACT3_BOSS_STAT_BOUNDS.minDamage);
      expect(boss.baseDamage).toBeLessThanOrEqual(ACT3_BOSS_STAT_BOUNDS.maxDamage);
      expect(boss.armor).toBeGreaterThanOrEqual(ACT3_BOSS_STAT_BOUNDS.minArmor);
      expect(boss.armor).toBeLessThanOrEqual(ACT3_BOSS_STAT_BOUNDS.maxArmor);
      expect(boss.refractionInvulnerabilitySteps).toBeGreaterThan(0);
      expect(boss.refractionInvulnerabilitySteps).toBeLessThanOrEqual(
        ACT3_BOSS_STAT_BOUNDS.maxInvulnerabilitySteps,
      );
      expect(boss.sentinelSummonKind).toBe('refractive_sentinel');
      expect(boss.sentinelSummonCount).toBeGreaterThanOrEqual(2);
      for (const patternId of boss.patterns) {
        expect(ACT3_CAPSTONE_ATTACK_SPECS[patternId]).toBeDefined();
      }
    }

    const maxHp = 1000;
    expect(resolveAct3ZoneBossRefractionStage(1000, maxHp)).toBe(0);
    expect(resolveAct3ZoneBossRefractionStage(750, maxHp)).toBe(1);
    expect(resolveAct3ZoneBossRefractionStage(500, maxHp)).toBe(2);
    expect(resolveAct3ZoneBossRefractionStage(250, maxHp)).toBe(3);

    const t75 = evaluateAct3ZoneBossRefractionTransition('ultraviolet_choreographer', 780, 740, maxHp);
    expect(t75.transitioned).toBe(true);
    expect(t75.crossedThresholds).toEqual([0.75]);
    expect(t75.invulnerable).toBe(true);
    expect(t75.invulnerabilitySteps).toBe(60);
    expect(t75.summonKind).toBe('refractive_sentinel');
    expect(t75.summonCount).toBe(2);

    const t50 = evaluateAct3ZoneBossRefractionTransition('three_panel_warden', 520, 490, maxHp);
    expect(t50.transitioned).toBe(true);
    expect(t50.crossedThresholds).toEqual([0.5]);
    expect(t50.invulnerable).toBe(true);
    expect(t50.summonCount).toBe(2);

    const t25 = evaluateAct3ZoneBossRefractionTransition('ruby_chevron_prime', 270, 240, maxHp);
    expect(t25.transitioned).toBe(true);
    expect(t25.crossedThresholds).toEqual([0.25]);
    expect(t25.invulnerable).toBe(true);
    expect(t25.summonCount).toBe(3);
  });

  it('defines Capstone Boss (Chrome Dreadnought) 3-phase thresholds and escalating attack choreography', () => {
    expect(ACT3_CAPSTONE_BOSS_SPEC.id).toBe(ACT3_CAPSTONE_BOSS_ID);
    expect(ACT3_CAPSTONE_BOSS_SPEC.maxHp).toBeGreaterThanOrEqual(ACT3_BOSS_STAT_BOUNDS.minCapstoneHp);
    expect(ACT3_CAPSTONE_BOSS_SPEC.maxHp).toBeLessThanOrEqual(ACT3_BOSS_STAT_BOUNDS.maxCapstoneHp);

    const maxHp = ACT3_CAPSTONE_BOSS_SPEC.maxHp;
    expect(resolveAct3BossPhase(maxHp, maxHp)).toBe(1);
    expect(resolveAct3BossPhase(Math.floor(maxHp * 0.66), maxHp)).toBe(2);
    expect(resolveAct3BossPhase(Math.floor(maxHp * 0.33), maxHp)).toBe(3);

    const toPhase2 = evaluateAct3BossPhaseTransition(
      Math.round(maxHp * 0.7),
      Math.round(maxHp * 0.64),
      maxHp,
    );
    expect(toPhase2.transitioned).toBe(true);
    expect(toPhase2.previousPhase).toBe(1);
    expect(toPhase2.nextPhase).toBe(2);
    expect(toPhase2.addKind).toBe('prism_caster');
    expect(toPhase2.addSpawnCount).toBe(2);
    expect(toPhase2.arenaHazard).toBe('refractive_mirrors');

    const toPhase3 = evaluateAct3BossPhaseTransition(Math.round(maxHp * 0.4), Math.round(maxHp * 0.3), maxHp);
    expect(toPhase3.transitioned).toBe(true);
    expect(toPhase3.previousPhase).toBe(2);
    expect(toPhase3.nextPhase).toBe(3);
    expect(toPhase3.invulnerabilitySteps).toBeGreaterThan(toPhase2.invulnerabilitySteps);
    expect(toPhase3.addKind).toBe('optic_stalker');
    expect(toPhase3.addSpawnCount).toBe(3);
    expect(toPhase3.arenaHazard).toBe('prismatic_laser_grid');

    const p1 = ACT3_CAPSTONE_BOSS_SPEC.phases[1];
    const p2 = ACT3_CAPSTONE_BOSS_SPEC.phases[2];
    const p3 = ACT3_CAPSTONE_BOSS_SPEC.phases[3];
    expect(p2.damageMultiplier).toBeGreaterThan(p1.damageMultiplier);
    expect(p3.damageMultiplier).toBeGreaterThan(p2.damageMultiplier);
    expect(p2.cadenceMultiplier).toBeLessThan(p1.cadenceMultiplier);
    expect(p3.cadenceMultiplier).toBeLessThan(p2.cadenceMultiplier);

    for (const phase of [1, 2, 3] as const) {
      const seq = ACT3_CAPSTONE_BOSS_SPEC.phases[phase].attackSequence;
      expect(seq.length).toBeGreaterThanOrEqual(3);
      for (let i = 0; i < seq.length; i++) {
        const plan = resolveAct3CapstoneAttack(phase, i);
        expect(plan.windupSteps).toBeGreaterThanOrEqual(ACT3_BOSS_STAT_BOUNDS.minWindupSteps);
        expect(plan.windupSteps).toBeLessThanOrEqual(ACT3_BOSS_STAT_BOUNDS.maxWindupSteps);
        expect(plan.damage).toBeGreaterThan(0);
      }
    }
  });

  it('completes Capstone Boss laser telegraph after 1.5s (90 steps) and fires 3 converging beams hitting targets in path', () => {
    let beamState = createAct3BeamSplitState({
      phase: 1,
      originX: 10,
      originY: 0,
      focusX: 0,
      focusY: 0,
      emitterSpanMeters: 3.0,
    });

    const targets = [
      { id: 'in_convergence_path', x: 0, y: 0, radius: 0.45 },
      { id: 'safe_outside', x: 0, y: 6.5, radius: 0.45 },
    ] as const;

    // Steps 1..89 remain in telegraph stage without firing or damaging
    for (let s = 1; s < ACT3_BEAM_SPLIT_TELEGRAPH_STEPS; s++) {
      const res = stepAct3BeamSplitState(beamState, targets);
      beamState = res.state;
      expect(beamState.stage).toBe('telegraph');
      expect(res.firedThisStep).toBe(false);
      expect(res.hits).toHaveLength(0);
    }

    // Step 90 (1.5 seconds at 60Hz) fires 3 converging beams across the arena floor
    const fireStep = stepAct3BeamSplitState(beamState, targets);
    beamState = fireStep.state;
    expect(beamState.elapsedSteps).toBe(90);
    expect(fireStep.firedThisStep).toBe(true);
    expect(beamState.stage).toBe('firing');
    expect(beamState.beams).toHaveLength(ACT3_BEAM_SPLIT_CONVERGING_COUNT);

    // All 3 beams converge toward the focal point (0, 0) and hit the target in their path
    expect(fireStep.hits).toHaveLength(1);
    expect(fireStep.hits[0]?.targetId).toBe('in_convergence_path');
    expect(fireStep.hits[0]?.beamIndices).toEqual([0, 1, 2]);
    expect(fireStep.hits[0]?.damage).toBeGreaterThan(0);
  });
});

describe('Act III Tier 4-5 Reward Drop Metadata', () => {
  it('validates Tier 4-5 reward profiles, relic catalog bounds, and deterministic rolls', () => {
    expect(ACT3_RELIC_CATALOG).toHaveLength(4);
    for (const relic of ACT3_RELIC_CATALOG) {
      expect(relic.tier === 4 || relic.tier === 5).toBe(true);
      expect(relic.name.length).toBeGreaterThan(0);
      expect(relic.summary.length).toBeGreaterThan(0);
    }

    for (const profile of Object.values(ACT3_REWARD_PROFILES)) {
      expect(profile.minItemTier).toBeGreaterThanOrEqual(ACT3_REWARD_DROP_BOUNDS.minTier);
      expect(profile.maxItemTier).toBeLessThanOrEqual(ACT3_REWARD_DROP_BOUNDS.maxTier);
      expect(profile.maxItemTier).toBeGreaterThanOrEqual(profile.minItemTier);
      expect(profile.guaranteedItemCount).toBeLessThanOrEqual(ACT3_REWARD_DROP_BOUNDS.maxGuaranteedItems);
      expect(profile.scripMax).toBeLessThanOrEqual(ACT3_REWARD_DROP_BOUNDS.maxScrip);
      expect(profile.tapeMax).toBeLessThanOrEqual(ACT3_REWARD_DROP_BOUNDS.maxTape);
    }

    const capA = rollAct3RewardDrop('act3_capstone_boss', 42, { bossId: 'chrome_dreadnought' });
    const capB = rollAct3RewardDrop('act3_capstone_boss', 42, { bossId: 'chrome_dreadnought' });
    expect(capA).toEqual(capB);
    expect(capA.items.length).toBeGreaterThanOrEqual(3);
    expect(capA.items.some((item) => item.tier === 5 && item.relicId === 'chrome_dreadnought_splitter')).toBe(
      true,
    );
    expect(capA.items.every((item) => item.tier === 4 || item.tier === 5)).toBe(true);

    const zoneA = rollAct3RewardDrop('act3_zone_boss', 99, { bossId: 'ruby_chevron_prime' });
    const zoneB = rollAct3RewardDrop('act3_zone_boss', 99, { bossId: 'ruby_chevron_prime' });
    expect(zoneA).toEqual(zoneB);
    expect(zoneA.items.every((item) => item.tier === 4 || item.tier === 5)).toBe(true);
  });
});

describe('Act III Deterministic Simulation Compliance', () => {
  it('produces identical enemy positions, health values, and telegraph timers across 1,000 steps with seed 42', () => {
    let runA = createAct3EncounterSim(42);
    let runB = createAct3EncounterSim(42);

    for (let step = 0; step < 1000; step++) {
      const action = {
        moveX: step % 120 < 60 ? 1 : -0.5,
        moveY: step % 90 < 45 ? 0.5 : -1,
        fire: step % 4 === 0,
      };
      runA = stepAct3EncounterSim(runA, action, ACT3_STEP_SECONDS);
      runB = stepAct3EncounterSim(runB, action, ACT3_STEP_SECONDS);
    }

    expect(runA.stepCount).toBe(1000);
    expect(runA).toEqual(runB);
    expect(runA.enemies.map((e) => ({ id: e.id, x: e.x, y: e.y, hp: e.hp, t: e.attackTimerSteps }))).toEqual(
      runB.enemies.map((e) => ({ id: e.id, x: e.x, y: e.y, hp: e.hp, t: e.attackTimerSteps })),
    );
    expect(runA.zoneBoss).toEqual(runB.zoneBoss);
    expect(runA.capstoneBoss.telegraphTimerSteps).toBe(runB.capstoneBoss.telegraphTimerSteps);
    expect(runA.capstoneBoss.hp).toBe(runB.capstoneBoss.hp);
  });
});
