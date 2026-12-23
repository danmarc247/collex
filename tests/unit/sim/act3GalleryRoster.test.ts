import { describe, expect, it } from 'vitest';
import {
  ACT3_AFFIX_DEFS,
  ACT3_AFFIX_IDS,
  ACT3_AFFIX_STAT_BOUNDS,
  ACT3_BEAM_SPLIT_CONVERGING_COUNT,
  ACT3_BEAM_SPLIT_TELEGRAPH_STEPS,
  ACT3_BOSS_STAT_BOUNDS,
  ACT3_CAPSTONE_ATTACK_SPECS,
  ACT3_ELITE_STAT_MULTIPLIERS,
  ACT3_ENEMY_ROSTER,
  ACT3_ZONE_BOSS_IDS,
  ACT3_ZONE_BOSS_REFRACTION_THRESHOLDS,
  ACT3_ZONE_BOSS_SPECS,
  createAct3BeamSplitState,
  evaluateAct3MonolithBarrier,
  evaluateAct3SentinelDeflection,
  evaluateAct3ZoneBossRefractionTransition,
  refractAct3PrismBolt,
  resolveAct3Affix,
  resolveAct3OpticStalkerAmbush,
  resolveAct3ZoneBossRefractionStage,
  rollAct3EliteAffix,
  stepAct3BeamSplitState,
} from '../../../src/sim/enemies/act3GalleryRoster';

const DEG = Math.PI / 180;

describe('Sector III Gallery & Optic Mirage Enemy Roster', () => {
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

describe('Sector III Optic/Refractive Affix Packs', () => {
  it('defines all six Sector III affixes within bounds and resolves aliases', () => {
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
});

describe('Sector III Zone Bosses & Capstone Boss 3-Phase Choreography', () => {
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
