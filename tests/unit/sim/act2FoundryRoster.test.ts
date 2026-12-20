import { describe, expect, it } from 'vitest';
import {
  ACT2_AFFIX_DEFS,
  ACT2_AFFIX_IDS,
  ACT2_AFFIX_STAT_BOUNDS,
  ACT2_BOSS_STAT_BOUNDS,
  ACT2_CAPSTONE_ATTACK_SPECS,
  ACT2_CAPSTONE_BOSS_ID,
  ACT2_CAPSTONE_BOSS_SPEC,
  ACT2_ELITE_STAT_MULTIPLIERS,
  ACT2_ENEMY_KINDS,
  ACT2_ENEMY_ROSTER,
  ACT2_ENEMY_STAT_BOUNDS,
  ACT2_REWARD_DROP_BOUNDS,
  ACT2_REWARD_PROFILES,
  ACT2_STEP_SECONDS,
  ACT2_TIER4_RELIC_CATALOG,
  ACT2_ZONE_BOSS_IDS,
  ACT2_ZONE_BOSS_SPECS,
  applyAct2ShieldAbsorption,
  computeAct2EnemyStats,
  evaluateAct2BossPhaseTransition,
  isAct2PhaseWindowActive,
  resolveAct2Affix,
  resolveAct2BossPhase,
  resolveAct2CapstoneAttack,
  resolveAct2EnemyKind,
  rollAct2RewardDrop,
} from '../../../src/sim/enemies/act2FoundryRoster';

describe('Act II Foundry & Ferrofluid Enemy Roster', () => {
  it('uses an exact 1/60s fixed simulation step', () => {
    expect(ACT2_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
  });

  it('defines the four Act II enemy archetypes with strictly bounded stats', () => {
    expect(ACT2_ENEMY_KINDS).toEqual([
      'foundry_smelter',
      'ferrofluid_hound',
      'sodium_arc_drone',
      'slag_brute',
    ]);

    for (const kind of ACT2_ENEMY_KINDS) {
      const def = ACT2_ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.silhouette.length).toBeGreaterThan(0);
      expect(def.baseColor.startsWith('#')).toBe(true);

      expect(def.hp).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxHp);
      expect(def.damage).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.armor).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minArmor);
      expect(def.armor).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxArmor);
      expect(def.speed).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.radius).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minRadius);
      expect(def.radius).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxRadius);
      expect(def.attackRange).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxAggroRadius);
      expect(def.telegraphSteps).toBeLessThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.maxTelegraphSteps);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
        expect(def.keepMin).toBeGreaterThan(0);
        expect(def.keepMax).toBeGreaterThan(def.keepMin);
        expect(def.projectileSpeed).toBeGreaterThan(0);
        expect(def.projectileRadius).toBeGreaterThan(0);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT2_ENEMY_STAT_BOUNDS.minTelegraphSteps);
        expect(def.keepMin).toBe(0);
        expect(def.keepMax).toBe(0);
        expect(def.projectileSpeed).toBe(0);
      }
    }
  });

  it('defines specialized Foundry & Ferrofluid mechanics and alias resolution', () => {
    const smelter = ACT2_ENEMY_ROSTER.foundry_smelter;
    expect(smelter.mechanic.kind).toBe('thermal_crucible');
    if (smelter.mechanic.kind === 'thermal_crucible') {
      expect(smelter.mechanic.heatDischargeThreshold).toBeLessThanOrEqual(smelter.mechanic.heatCapacity);
      expect(smelter.mechanic.heatPerStepInRange).toBeGreaterThan(smelter.mechanic.heatDecayPerStep);
      expect(smelter.mechanic.projectileCount).toBeGreaterThanOrEqual(3);
    }

    const hound = ACT2_ENEMY_ROSTER.ferrofluid_hound;
    expect(hound.mechanic.kind).toBe('ferrofluid_lunge');
    if (hound.mechanic.kind === 'ferrofluid_lunge') {
      expect(hound.mechanic.lungeRange).toBeGreaterThan(2);
      expect(hound.mechanic.lungeSpeedMult).toBeGreaterThan(1.5);
      expect(hound.mechanic.ferroArmorMax).toBeGreaterThan(0);
      expect(hound.mechanic.ferroArmorRegenPerStep).toBeGreaterThan(0);
    }

    const drone = ACT2_ENEMY_ROSTER.sodium_arc_drone;
    expect(drone.flying).toBe(true);
    expect(drone.mechanic.kind).toBe('sodium_arc');
    if (drone.mechanic.kind === 'sodium_arc') {
      expect(drone.mechanic.arcChainMaxTargets).toBeGreaterThanOrEqual(2);
      expect(drone.mechanic.shockBuildupPerHit).toBeGreaterThan(0);
    }

    const brute = ACT2_ENEMY_ROSTER.slag_brute;
    expect(brute.mechanic.kind).toBe('slag_slam');
    if (brute.mechanic.kind === 'slag_slam') {
      expect(brute.mechanic.slamDamageMult).toBeGreaterThan(1);
      expect(brute.mechanic.hazardSlowPct).toBeGreaterThan(0);
    }

    expect(resolveAct2EnemyKind('Smelter')).toBe('foundry_smelter');
    expect(resolveAct2EnemyKind('Ferrofluid Hound')).toBe('ferrofluid_hound');
    expect(resolveAct2EnemyKind('sodium-arc drone')).toBe('sodium_arc_drone');
    expect(resolveAct2EnemyKind('BRUTE')).toBe('slag_brute');
    expect(resolveAct2EnemyKind('unknown')).toBeUndefined();
  });
});

describe('Act II Ferrofluid/Thermal & Rare Affix Packs', () => {
  it('includes volatile, vampiric, shielded, phased, ferrofluid_surge, and thermal_crucible with bounded modifiers', () => {
    expect(ACT2_AFFIX_IDS).toEqual([
      'volatile',
      'vampiric',
      'shielded',
      'phased',
      'ferrofluid_surge',
      'thermal_crucible',
    ]);

    for (const id of ACT2_AFFIX_IDS) {
      const affix = ACT2_AFFIX_DEFS[id];
      expect(affix.hpMult).toBe(ACT2_ELITE_STAT_MULTIPLIERS.hp);
      expect(affix.damageMult).toBe(ACT2_ELITE_STAT_MULTIPLIERS.damage);
      expect(affix.radiusMult).toBe(ACT2_ELITE_STAT_MULTIPLIERS.radius);
      expect(affix.hpMult).toBeGreaterThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.minHpMult);
      expect(affix.hpMult).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxHpMult);
      expect(affix.damageMult).toBeGreaterThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.minDamageMult);
      expect(affix.damageMult).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxDamageMult);
      expect(affix.speedMult).toBeGreaterThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.minSpeedMult);
      expect(affix.speedMult).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxSpeedMult);
      expect(affix.armorBonus).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxArmorBonus);
      expect(affix.leechRatio).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxLeechRatio);
      expect(affix.shieldRatio).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxShieldRatio);
      expect(affix.phaseDamageReduction).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxPhaseDamageReduction);
      expect(affix.deathExplosionRadius).toBeLessThanOrEqual(ACT2_AFFIX_STAT_BOUNDS.maxDeathExplosionRadius);
      expect(affix.lootTierBonus).toBeGreaterThanOrEqual(1);
      expect(affix.scripBonus).toBeGreaterThan(0);
    }

    expect(resolveAct2Affix('Volatile Slag')?.id).toBe('volatile');
    expect(resolveAct2Affix('VAMPIRIC')?.id).toBe('vampiric');
    expect(resolveAct2Affix('Ferro-Shielded')?.id).toBe('shielded');
    expect(resolveAct2Affix('Thermal Phased')?.id).toBe('phased');
    expect(resolveAct2Affix('ferro surge')?.id).toBe('ferrofluid_surge');
    expect(resolveAct2Affix('thermal crucible')?.id).toBe('thermal_crucible');
  });

  it('computes scaled elite stats, shielded damage absorption, and phased windows deterministically', () => {
    const baseStats = computeAct2EnemyStats('slag_brute', { level: 1 });
    const shieldedStats = computeAct2EnemyStats('slag_brute', { affix: 'shielded', level: 3 });

    expect(baseStats.elite).toBe(false);
    expect(baseStats.shield).toBe(0);

    expect(shieldedStats.elite).toBe(true);
    expect(shieldedStats.affix?.id).toBe('shielded');
    expect(shieldedStats.hp).toBeGreaterThan(baseStats.hp);
    expect(shieldedStats.shield).toBe(Math.round(shieldedStats.hp * ACT2_AFFIX_DEFS.shielded.shieldRatio));
    expect(shieldedStats.ferroArmor).toBe(ACT2_AFFIX_DEFS.shielded.ferroArmorBonus);

    // Shield absorbs incoming mitigated damage before HP depletion.
    const partialHit = applyAct2ShieldAbsorption({
      hp: shieldedStats.hp,
      shield: shieldedStats.shield,
      rawDamage: 80,
      armor: shieldedStats.armor,
    });
    expect(partialHit.shieldAbsorbed).toBe(partialHit.mitigatedDamage);
    expect(partialHit.hpDamage).toBe(0);
    expect(partialHit.nextHp).toBe(shieldedStats.hp);
    expect(partialHit.nextShield).toBe(shieldedStats.shield - partialHit.mitigatedDamage);

    // Overflow beyond remaining shield hits HP.
    const overflowHit = applyAct2ShieldAbsorption({
      hp: 100,
      shield: 20,
      rawDamage: 60,
      armor: 10,
    });
    expect(overflowHit.mitigatedDamage).toBe(50);
    expect(overflowHit.shieldAbsorbed).toBe(20);
    expect(overflowHit.nextShield).toBe(0);
    expect(overflowHit.hpDamage).toBe(30);
    expect(overflowHit.nextHp).toBe(70);

    // Phased affix opens deterministic damage-mitigation windows every 240 steps for 60 steps.
    const phased = ACT2_AFFIX_DEFS.phased;
    expect(isAct2PhaseWindowActive(phased, 0)).toBe(true);
    expect(isAct2PhaseWindowActive(phased, 59)).toBe(true);
    expect(isAct2PhaseWindowActive(phased, 60)).toBe(false);
    expect(isAct2PhaseWindowActive(phased, 240)).toBe(true);

    const phasedHit = applyAct2ShieldAbsorption({
      hp: 200,
      shield: 0,
      rawDamage: 100,
      armor: 0,
      phasedActive: true,
      phaseDamageReduction: phased.phaseDamageReduction,
    });
    expect(phasedHit.mitigatedDamage).toBe(35);
    expect(phasedHit.nextHp).toBe(165);
  });
});

describe('Act II Zone Mini-Bosses & Capstone Boss 3-Phase Choreography', () => {
  it('defines all three zone mini-bosses with bounded stats and valid patterns', () => {
    expect(ACT2_ZONE_BOSS_IDS).toEqual(['monolith_arbiter', 'copper_oxide_king', 'amber_hydra']);

    for (const id of ACT2_ZONE_BOSS_IDS) {
      const boss = ACT2_ZONE_BOSS_SPECS[id];
      expect(boss.maxHp).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minZoneBossHp);
      expect(boss.maxHp).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxZoneBossHp);
      expect(boss.baseDamage).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minDamage);
      expect(boss.baseDamage).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxDamage);
      expect(boss.armor).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minArmor);
      expect(boss.armor).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxArmor);
      expect(boss.speed).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minSpeed);
      expect(boss.speed).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxSpeed);
      expect(boss.radius).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minRadius);
      expect(boss.radius).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxRadius);
      expect(boss.phase2InvulnerabilitySteps).toBeLessThanOrEqual(
        ACT2_BOSS_STAT_BOUNDS.maxInvulnerabilitySteps,
      );
      expect(boss.patterns.length).toBeGreaterThanOrEqual(3);
      for (const patternId of boss.patterns) {
        expect(ACT2_CAPSTONE_ATTACK_SPECS[patternId]).toBeDefined();
      }
    }
  });

  it('defines Capstone Boss (Cobalt Leviathan) 3-phase thresholds, transitions, and escalating attack cadence', () => {
    expect(ACT2_CAPSTONE_BOSS_SPEC.id).toBe(ACT2_CAPSTONE_BOSS_ID);
    expect(ACT2_CAPSTONE_BOSS_SPEC.maxHp).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minCapstoneHp);
    expect(ACT2_CAPSTONE_BOSS_SPEC.maxHp).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxCapstoneHp);

    const maxHp = ACT2_CAPSTONE_BOSS_SPEC.maxHp;
    expect(resolveAct2BossPhase(maxHp, maxHp)).toBe(1);
    expect(resolveAct2BossPhase(Math.ceil(maxHp * 0.67), maxHp)).toBe(1);
    expect(resolveAct2BossPhase(Math.floor(maxHp * 0.66), maxHp)).toBe(2);
    expect(resolveAct2BossPhase(Math.ceil(maxHp * 0.34), maxHp)).toBe(2);
    expect(resolveAct2BossPhase(Math.floor(maxHp * 0.33), maxHp)).toBe(3);
    expect(resolveAct2BossPhase(0, maxHp)).toBe(3);

    // Crossing from Phase 1 into Phase 2 triggers invulnerability + smelter adds + ferro surge hazard.
    const toPhase2 = evaluateAct2BossPhaseTransition(
      Math.round(maxHp * 0.7),
      Math.round(maxHp * 0.64),
      maxHp,
    );
    expect(toPhase2.transitioned).toBe(true);
    expect(toPhase2.previousPhase).toBe(1);
    expect(toPhase2.nextPhase).toBe(2);
    expect(toPhase2.invulnerabilitySteps).toBeGreaterThan(0);
    expect(toPhase2.invulnerabilitySteps).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxInvulnerabilitySteps);
    expect(toPhase2.addSpawnCount).toBe(2);
    expect(toPhase2.addKind).toBe('foundry_smelter');
    expect(toPhase2.arenaHazard).toBe('ferro_surge_channels');

    // Crossing from Phase 2 into Phase 3 triggers longer invulnerability + hound adds + meltdown hazard.
    const toPhase3 = evaluateAct2BossPhaseTransition(
      Math.round(maxHp * 0.4),
      Math.round(maxHp * 0.31),
      maxHp,
    );
    expect(toPhase3.transitioned).toBe(true);
    expect(toPhase3.previousPhase).toBe(2);
    expect(toPhase3.nextPhase).toBe(3);
    expect(toPhase3.invulnerabilitySteps).toBeGreaterThan(toPhase2.invulnerabilitySteps);
    expect(toPhase3.addSpawnCount).toBe(3);
    expect(toPhase3.addKind).toBe('ferrofluid_hound');
    expect(toPhase3.arenaHazard).toBe('crucible_meltdown');

    // Staying inside the same phase produces no transition window.
    const samePhase = evaluateAct2BossPhaseTransition(maxHp, Math.round(maxHp * 0.8), maxHp);
    expect(samePhase.transitioned).toBe(false);
    expect(samePhase.invulnerabilitySteps).toBe(0);
    expect(samePhase.addSpawnCount).toBe(0);

    // Phase choreography escalates damageMultiplier and tightens cadence across Phases 1 -> 2 -> 3.
    const p1 = ACT2_CAPSTONE_BOSS_SPEC.phases[1];
    const p2 = ACT2_CAPSTONE_BOSS_SPEC.phases[2];
    const p3 = ACT2_CAPSTONE_BOSS_SPEC.phases[3];
    expect(p2.damageMultiplier).toBeGreaterThan(p1.damageMultiplier);
    expect(p3.damageMultiplier).toBeGreaterThan(p2.damageMultiplier);
    expect(p2.cadenceMultiplier).toBeLessThan(p1.cadenceMultiplier);
    expect(p3.cadenceMultiplier).toBeLessThan(p2.cadenceMultiplier);

    for (const phase of [1, 2, 3] as const) {
      const seqLen = ACT2_CAPSTONE_BOSS_SPEC.phases[phase].attackSequence.length;
      expect(seqLen).toBeGreaterThanOrEqual(3);
      for (let i = 0; i < seqLen; i++) {
        const plan = resolveAct2CapstoneAttack(phase, i);
        expect(plan.windupSteps).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minWindupSteps);
        expect(plan.windupSteps).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxWindupSteps);
        expect(plan.activeSteps).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minActiveSteps);
        expect(plan.activeSteps).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxActiveSteps);
        expect(plan.recoverySteps).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minRecoverySteps);
        expect(plan.recoverySteps).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxRecoverySteps);
        expect(plan.cooldownSteps).toBeGreaterThanOrEqual(ACT2_BOSS_STAT_BOUNDS.minCooldownSteps);
        expect(plan.cooldownSteps).toBeLessThanOrEqual(ACT2_BOSS_STAT_BOUNDS.maxCooldownSteps);
        expect(plan.damage).toBeGreaterThan(0);
      }
    }
  });
});

describe('Act II Tier 3-4 Reward Drop Metadata', () => {
  it('validates Tier 3-4 reward profiles and Tier 4 relic catalog bounds', () => {
    expect(ACT2_TIER4_RELIC_CATALOG.length).toBe(4);
    for (const relic of ACT2_TIER4_RELIC_CATALOG) {
      expect(relic.tier).toBe(4);
      expect(relic.name.length).toBeGreaterThan(0);
      expect(relic.summary.length).toBeGreaterThan(0);
    }

    for (const profile of Object.values(ACT2_REWARD_PROFILES)) {
      expect(profile.minItemTier).toBeGreaterThanOrEqual(ACT2_REWARD_DROP_BOUNDS.minTier);
      expect(profile.maxItemTier).toBeLessThanOrEqual(ACT2_REWARD_DROP_BOUNDS.maxTier);
      expect(profile.maxItemTier).toBeGreaterThanOrEqual(profile.minItemTier);
      expect(profile.guaranteedItemCount).toBeLessThanOrEqual(ACT2_REWARD_DROP_BOUNDS.maxGuaranteedItems);
      expect(profile.scripMax).toBeLessThanOrEqual(ACT2_REWARD_DROP_BOUNDS.maxScrip);
      expect(profile.tapeMax).toBeLessThanOrEqual(ACT2_REWARD_DROP_BOUNDS.maxTape);
    }

    expect(ACT2_REWARD_PROFILES.act2_elite.minItemTier).toBe(3);
    expect(ACT2_REWARD_PROFILES.act2_zone_boss.minItemTier).toBe(3);
    expect(ACT2_REWARD_PROFILES.act2_zone_boss.maxItemTier).toBe(4);
    expect(ACT2_REWARD_PROFILES.act2_capstone_boss.guaranteedTier4Count).toBeGreaterThanOrEqual(1);
  });

  it('deterministically rolls Tier 3-4 rewards per seed for zone and capstone bosses', () => {
    const capA = rollAct2RewardDrop('act2_capstone_boss', 42, { bossId: 'cobalt_leviathan' });
    const capB = rollAct2RewardDrop('act2_capstone_boss', 42, { bossId: 'cobalt_leviathan' });
    expect(capA).toEqual(capB);
    expect(capA.items.length).toBeGreaterThanOrEqual(3);
    expect(capA.items.some((item) => item.tier === 4 && item.relicId === 'cobalt_leviathan_polearm')).toBe(
      true,
    );
    expect(capA.items.every((item) => item.tier === 3 || item.tier === 4)).toBe(true);
    expect(capA.scrip).toBeGreaterThanOrEqual(ACT2_REWARD_PROFILES.act2_capstone_boss.scripMin);
    expect(capA.scrip).toBeLessThanOrEqual(ACT2_REWARD_PROFILES.act2_capstone_boss.scripMax);

    const zoneA = rollAct2RewardDrop('act2_zone_boss', 77, { bossId: 'monolith_arbiter' });
    const zoneB = rollAct2RewardDrop('act2_zone_boss', 77, { bossId: 'monolith_arbiter' });
    expect(zoneA).toEqual(zoneB);
    expect(zoneA.items.length).toBeGreaterThanOrEqual(2);
    expect(zoneA.items.every((item) => item.tier === 3 || item.tier === 4)).toBe(true);
  });
});
