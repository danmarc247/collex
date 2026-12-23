import { describe, expect, it } from 'vitest';
import {
  ACT4_AFFIX_DEFS,
  ACT4_AFFIX_IDS,
  ACT4_AFFIX_STAT_BOUNDS,
  ACT4_BOSS_STAT_BOUNDS,
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_ELITE_STAT_MULTIPLIERS,
  ACT4_ENEMY_ROSTER,
  ACT4_OVEREXPOSURE_BEAM_COUNT,
  ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
  ACT4_ZONE_BOSS_IDS,
  ACT4_ZONE_BOSS_SPECS,
  ACT4_ZONE_BOSS_THRESHOLDS,
  createAct4OverexposureSweepState,
  evaluateAct4CryoLockPulse,
  evaluateAct4CryoShieldBlock,
  evaluateAct4ZoneBossTransition,
  resolveAct4Affix,
  resolveAct4VellumPhantomAmbush,
  resolveAct4ZoneBossStage,
  rollAct4EliteAffix,
  stepAct4OverexposureSweepState,
} from '../../../src/sim/enemies/act4BleachRoster';

const DEG = Math.PI / 180;

describe('Sector IV Bleached Space Enemy Roster', () => {
  it('blocks frontal hits with Cryo-Lock Warden shield and applies distance-scaled cryo pulse buildup', () => {
    const warden = ACT4_ENEMY_ROSTER.cryo_lock_warden;
    expect(warden.mechanic.kind).toBe('cryo_lock_denial');

    const frontalBlock = evaluateAct4CryoShieldBlock({
      wardenFacingRad: 0,
      shieldActive: true,
      shieldHp: 200,
      incomingTravelAngleRad: Math.PI + 20 * DEG,
      incomingDamage: 50,
    });
    expect(frontalBlock.blockedByShield).toBe(true);
    expect(frontalBlock.nextShieldHp).toBe(150);
    expect(frontalBlock.hpDamage).toBe(0);

    const flankHit = evaluateAct4CryoShieldBlock({
      wardenFacingRad: 0,
      shieldActive: true,
      shieldHp: 200,
      incomingTravelAngleRad: Math.PI + 90 * DEG,
      incomingDamage: 50,
    });
    expect(flankHit.blockedByShield).toBe(false);
    expect(flankHit.hpDamage).toBe(50);

    const pulse = evaluateAct4CryoLockPulse({
      wardenX: 0,
      wardenY: 0,
      shieldActive: true,
      targets: [
        { id: 'near', x: 1.0, y: 0, currentChill: 10 },
        { id: 'mid', x: 3.5, y: 0, currentChill: 10 },
        { id: 'outside', x: 9.0, y: 0, currentChill: 10 },
      ],
    });
    expect(pulse.triggered).toBe(true);
    expect(pulse.hits).toHaveLength(2);
    const nearHit = pulse.hits.find((h) => h.targetId === 'near');
    const midHit = pulse.hits.find((h) => h.targetId === 'mid');
    expect(nearHit).toBeDefined();
    expect(midHit).toBeDefined();
    expect(nearHit?.chillBuildup ?? 0).toBeGreaterThan(midHit?.chillBuildup ?? 0);
  });

  it('drops Vellum Phantom stealth on ambush strike, dealing burst damage and applying vulnerability', () => {
    const phantom = ACT4_ENEMY_ROSTER.vellum_phantom;
    expect(phantom.mechanic.kind).toBe('vellum_ambush');

    const ambush = resolveAct4VellumPhantomAmbush({
      cloaked: true,
      distanceToTarget: 2.2,
      baseDamage: phantom.damage,
    });
    expect(ambush.ambushed).toBe(true);
    expect(ambush.nextCloaked).toBe(false);
    expect(ambush.burstDamage).toBeGreaterThan(phantom.damage);
    expect(ambush.vulnerabilityApplied).toBe(true);
    expect(ambush.vulnerabilityPct).toBeGreaterThan(0);
    expect(ambush.vulnerabilityDurationSteps).toBeGreaterThan(0);

    const outOfRange = resolveAct4VellumPhantomAmbush({
      cloaked: true,
      distanceToTarget: 6.5,
      baseDamage: phantom.damage,
    });
    expect(outOfRange.ambushed).toBe(false);
    expect(outOfRange.nextCloaked).toBe(true);
  });
});

describe('Sector IV Bleach & Overexposure Rare Affix Packs', () => {
  it('defines all six Sector IV affixes within bounds and resolves aliases', () => {
    expect(ACT4_AFFIX_IDS).toEqual([
      'refracted',
      'volatile',
      'reinforced',
      'silencing',
      'overexposed',
      'bleached_stasis',
    ]);

    for (const id of ACT4_AFFIX_IDS) {
      const affix = ACT4_AFFIX_DEFS[id];
      expect(affix.hpMult).toBe(ACT4_ELITE_STAT_MULTIPLIERS.hp);
      expect(affix.damageMult).toBe(ACT4_ELITE_STAT_MULTIPLIERS.damage);
      expect(affix.radiusMult).toBe(ACT4_ELITE_STAT_MULTIPLIERS.radius);
      expect(affix.hpMult).toBeGreaterThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.minHpMult);
      expect(affix.hpMult).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxHpMult);
      expect(affix.damageMult).toBeGreaterThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.minDamageMult);
      expect(affix.damageMult).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxDamageMult);
      expect(affix.speedMult).toBeGreaterThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.minSpeedMult);
      expect(affix.speedMult).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxSpeedMult);
      expect(affix.armorBonus).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxArmorBonus);
      expect(affix.shieldRatio).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxShieldRatio);
      expect(affix.damageReductionPct).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxDamageReductionPct);
      expect(affix.deathExplosionRadius).toBeLessThanOrEqual(ACT4_AFFIX_STAT_BOUNDS.maxDeathExplosionRadius);
      expect(affix.deathExplosionDelaySteps).toBeLessThanOrEqual(
        ACT4_AFFIX_STAT_BOUNDS.maxDeathExplosionDelaySteps,
      );
      expect(affix.lootTierBonus).toBeGreaterThanOrEqual(1);
      expect(affix.scripBonus).toBeGreaterThan(0);
    }

    expect(resolveAct4Affix('Refracted')?.id).toBe('refracted');
    expect(resolveAct4Affix('volatile')?.id).toBe('volatile');
    expect(resolveAct4Affix('Reinforced Vellum')?.id).toBe('reinforced');
    expect(resolveAct4Affix('Silencing')?.id).toBe('silencing');
    expect(resolveAct4Affix('Overexposed Glare')?.id).toBe('overexposed');
    expect(resolveAct4Affix('stasis')?.id).toBe('bleached_stasis');

    expect(rollAct4EliteAffix(42, 'white_void').id).toBe(rollAct4EliteAffix(42, 'white_void').id);
  });
});

describe('Sector IV Zone Bosses & Capstone Boss 3-Phase Choreography', () => {
  it('evaluates Bleached Space Zone Boss threshold transitions, hazard clears, and summons', () => {
    expect(ACT4_ZONE_BOSS_IDS).toEqual(['alabaster_coral', 'compass_vector', 'gold_veined_titan']);
    expect(ACT4_ZONE_BOSS_THRESHOLDS).toEqual([0.75, 0.5, 0.25]);

    for (const id of ACT4_ZONE_BOSS_IDS) {
      const boss = ACT4_ZONE_BOSS_SPECS[id];
      expect(boss.maxHp).toBeGreaterThanOrEqual(ACT4_BOSS_STAT_BOUNDS.minZoneBossHp);
      expect(boss.maxHp).toBeLessThanOrEqual(ACT4_BOSS_STAT_BOUNDS.maxZoneBossHp);
      expect(boss.baseDamage).toBeGreaterThanOrEqual(ACT4_BOSS_STAT_BOUNDS.minDamage);
      expect(boss.baseDamage).toBeLessThanOrEqual(ACT4_BOSS_STAT_BOUNDS.maxDamage);
      expect(boss.armor).toBeGreaterThanOrEqual(ACT4_BOSS_STAT_BOUNDS.minArmor);
      expect(boss.armor).toBeLessThanOrEqual(ACT4_BOSS_STAT_BOUNDS.maxArmor);
      expect(boss.transitionInvulnerabilitySteps).toBeGreaterThan(0);
      expect(boss.summonCount).toBeGreaterThanOrEqual(2);
      for (const patternId of boss.patterns) {
        expect(ACT4_CAPSTONE_ATTACK_SPECS[patternId]).toBeDefined();
      }
    }

    const maxHp = 1000;
    expect(resolveAct4ZoneBossStage(1000, maxHp)).toBe(0);
    expect(resolveAct4ZoneBossStage(750, maxHp)).toBe(1);
    expect(resolveAct4ZoneBossStage(500, maxHp)).toBe(2);
    expect(resolveAct4ZoneBossStage(250, maxHp)).toBe(3);

    const transition = evaluateAct4ZoneBossTransition('compass_vector', 780, 740, maxHp);
    expect(transition.transitioned).toBe(true);
    expect(transition.crossedThresholds).toEqual([0.75]);
    expect(transition.invulnerable).toBe(true);
    expect(transition.clearsExistingHazards).toBe(true);
    expect(transition.summonKind).toBe('drafting_drone');
    expect(transition.summonCount).toBe(3);
  });

  it('completes Capstone Boss 90-step overexposure sweep telegraph and fires 4 rotating beams', () => {
    let sweep = createAct4OverexposureSweepState({
      phase: 2,
      originX: 0,
      originY: 0,
      baseAngleRad: 0,
    });

    const targets = [
      { id: 'in_beam', x: 8, y: 0, radius: 0.45 },
      { id: 'safe_diagonal', x: 6, y: 6, radius: 0.45 },
    ] as const;

    for (let s = 1; s < ACT4_OVEREXPOSURE_TELEGRAPH_STEPS; s++) {
      const res = stepAct4OverexposureSweepState(sweep, targets);
      sweep = res.state;
      expect(sweep.stage).toBe('telegraph');
      expect(res.firedThisStep).toBe(false);
      expect(res.hits).toHaveLength(0);
    }

    const fireRes = stepAct4OverexposureSweepState(sweep, targets);
    sweep = fireRes.state;
    expect(fireRes.firedThisStep).toBe(true);
    expect(sweep.stage).toBe('firing');
    expect(sweep.beams).toHaveLength(ACT4_OVEREXPOSURE_BEAM_COUNT);
    expect(fireRes.hits).toHaveLength(1);
    expect(fireRes.hits[0]?.targetId).toBe('in_beam');
    expect(fireRes.hits[0]?.damage).toBeGreaterThan(0);
  });
});
