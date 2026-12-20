import { describe, expect, it } from 'vitest';
import {
  ACT4_AFFIX_DEFS,
  ACT4_AFFIX_IDS,
  ACT4_AFFIX_STAT_BOUNDS,
  ACT4_AUDITOR_DRAIN_CHECK_STEPS,
  ACT4_BOSS_STAT_BOUNDS,
  ACT4_CAPSTONE_ATTACK_SPECS,
  ACT4_CAPSTONE_BOSS_ID,
  ACT4_CAPSTONE_BOSS_SPEC,
  ACT4_DRAFTING_FIRE_INTERVAL_STEPS,
  ACT4_ELITE_STAT_MULTIPLIERS,
  ACT4_ENEMY_KINDS,
  ACT4_ENEMY_ROSTER,
  ACT4_ENEMY_STAT_BOUNDS,
  ACT4_OVEREXPOSURE_BEAM_COUNT,
  ACT4_OVEREXPOSURE_TELEGRAPH_STEPS,
  ACT4_RELIC_CATALOG,
  ACT4_REWARD_DROP_BOUNDS,
  ACT4_REWARD_PROFILES,
  ACT4_STEP_SECONDS,
  ACT4_ZONE_BOSS_IDS,
  ACT4_ZONE_BOSS_SPECS,
  ACT4_ZONE_BOSS_THRESHOLDS,
  applyAct4BleachMitigation,
  computeAct4EnemyStats,
  createAct4EncounterSim,
  createAct4OverexposureSweepState,
  createAct4VolatileDeathBurst,
  evaluateAct4BossPhaseTransition,
  evaluateAct4CryoLockPulse,
  evaluateAct4CryoShieldBlock,
  evaluateAct4DraftingDroneVolley,
  evaluateAct4MonochromeAuditStep,
  evaluateAct4ZoneBossTransition,
  isAct4BleachPulseActive,
  resolveAct4Affix,
  resolveAct4BossPhase,
  resolveAct4CapstoneAttack,
  resolveAct4EnemyKind,
  resolveAct4VellumPhantomAmbush,
  resolveAct4ZoneBossStage,
  rollAct4EliteAffix,
  rollAct4RewardDrop,
  stepAct4EncounterSim,
  stepAct4OverexposureSweepState,
  stepAct4VolatileDeathBurst,
} from '../../../src/sim/enemies/act4BleachRoster';

const DEG = Math.PI / 180;

describe('Act IV Bleached Space Enemy Roster', () => {
  it('uses an exact 1/60s fixed simulation step', () => {
    expect(ACT4_STEP_SECONDS).toBeCloseTo(1 / 60, 12);
    expect(ACT4_OVEREXPOSURE_TELEGRAPH_STEPS * ACT4_STEP_SECONDS).toBeCloseTo(1.5, 12);
    expect(ACT4_DRAFTING_FIRE_INTERVAL_STEPS).toBe(60);
    expect(ACT4_AUDITOR_DRAIN_CHECK_STEPS).toBe(30);
  });

  it('defines the four Act IV enemy archetypes with bounded stats and alias resolution', () => {
    expect(ACT4_ENEMY_KINDS).toEqual([
      'drafting_drone',
      'cryo_lock_warden',
      'vellum_phantom',
      'monochrome_auditor',
    ]);

    for (const kind of ACT4_ENEMY_KINDS) {
      const def = ACT4_ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.silhouette.length).toBeGreaterThan(0);
      expect(def.baseColor.startsWith('#')).toBe(true);

      expect(def.hp).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxHp);
      expect(def.damage).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.armor).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minArmor);
      expect(def.armor).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxArmor);
      expect(def.speed).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.radius).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minRadius);
      expect(def.radius).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxRadius);
      expect(def.attackRange).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxAggroRadius);
      expect(def.telegraphSteps).toBeLessThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.maxTelegraphSteps);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
        expect(def.keepMin).toBeGreaterThan(0);
        expect(def.keepMax).toBeGreaterThan(def.keepMin);
        expect(def.projectileSpeed).toBeGreaterThan(0);
        expect(def.projectileRadius).toBeGreaterThan(0);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ACT4_ENEMY_STAT_BOUNDS.minTelegraphSteps);
        expect(def.keepMin).toBe(0);
        expect(def.keepMax).toBe(0);
        expect(def.projectileSpeed).toBe(0);
      }
    }

    expect(resolveAct4EnemyKind('Drafting Drone')).toBe('drafting_drone');
    expect(resolveAct4EnemyKind('Cryo-Lock Warden')).toBe('cryo_lock_warden');
    expect(resolveAct4EnemyKind('vellum phantom')).toBe('vellum_phantom');
    expect(resolveAct4EnemyKind('AUDITOR')).toBe('monochrome_auditor');
    expect(resolveAct4EnemyKind('unknown')).toBeUndefined();
  });

  it('fires Drafting Drone projectile volleys toward predicted player velocity trajectory after 60 fixed steps', () => {
    const volleyMoving = evaluateAct4DraftingDroneVolley({
      droneX: 0,
      droneY: 0,
      playerX: 12,
      playerY: 0,
      playerVx: 0,
      playerVy: 6,
    });
    const volleyStill = evaluateAct4DraftingDroneVolley({
      droneX: 0,
      droneY: 0,
      playerX: 12,
      playerY: 0,
      playerVx: 0,
      playerVy: 0,
    });

    expect(volleyMoving.leadSeconds).toBeGreaterThan(0);
    expect(volleyMoving.predictedY).toBeGreaterThan(0);
    expect(volleyMoving.aimAngleRad).toBeGreaterThan(volleyStill.aimAngleRad);
    expect(volleyMoving.projectiles).toHaveLength(3);
    expect(volleyMoving.projectiles[1]?.vy).toBeGreaterThan(0);

    // Advance deterministic sim by 60 fixed steps with moving player and verify drone spawns volley
    let sim = createAct4EncounterSim(42);
    expect(sim.projectiles).toHaveLength(0);
    for (let s = 0; s < ACT4_DRAFTING_FIRE_INTERVAL_STEPS; s++) {
      sim = stepAct4EncounterSim(sim, { moveX: 0, moveY: 1, fire: false });
    }
    expect(sim.stepCount).toBe(60);
    expect(sim.projectiles.length).toBeGreaterThanOrEqual(3);
    const centerShot = sim.projectiles[1];
    expect(centerShot?.vy).toBeGreaterThan(0);
  });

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

  it('drains player resource meter over 30 steps inside Monochrome Auditor field while regenerating barrier', () => {
    let playerResource = 100;
    let auditorBarrier = 80;

    for (let step = 0; step < ACT4_AUDITOR_DRAIN_CHECK_STEPS; step++) {
      const res = evaluateAct4MonochromeAuditStep({
        auditorX: 3,
        auditorY: 0,
        auditorBarrier,
        playerX: 0,
        playerY: 0,
        playerResource,
      });
      expect(res.inDrainField).toBe(true);
      expect(res.drainedAmount).toBeGreaterThan(0);
      expect(res.barrierRegenerated).toBeGreaterThan(0);
      playerResource = res.nextPlayerResource;
      auditorBarrier = res.nextAuditorBarrier;
    }

    expect(playerResource).toBeLessThan(100);
    expect(auditorBarrier).toBeGreaterThan(80);

    const outside = evaluateAct4MonochromeAuditStep({
      auditorX: 15,
      auditorY: 0,
      auditorBarrier: 80,
      playerX: 0,
      playerY: 0,
      playerResource: 100,
    });
    expect(outside.inDrainField).toBe(false);
    expect(outside.drainedAmount).toBe(0);
    expect(outside.nextPlayerResource).toBe(100);
    expect(outside.nextAuditorBarrier).toBe(80);
  });
});

describe('Act IV Bleach & Overexposure Rare Affix Packs', () => {
  it('defines all six Act IV affixes within bounds and resolves aliases', () => {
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

  it('triggers a delayed deterministic explosive burst in radius when a volatile elite reaches 0 HP', () => {
    const volatileAffix = ACT4_AFFIX_DEFS.volatile;
    const stats = computeAct4EnemyStats('drafting_drone', { affix: 'volatile', level: 2 });
    expect(stats.elite).toBe(true);
    expect(stats.affix?.id).toBe('volatile');

    let burst = createAct4VolatileDeathBurst({
      sourceId: 'elite_drone_0',
      x: 4,
      y: 0,
      baseDamage: stats.damage,
      affix: volatileAffix,
    });
    expect(burst).not.toBeNull();
    if (!burst) return;

    const targets = [
      { id: 'inside', x: 6.5, y: 0, radius: 0.45 },
      { id: 'outside', x: 14, y: 0, radius: 0.45 },
    ] as const;

    for (let s = 1; s < burst.totalDelaySteps; s++) {
      const stepRes = stepAct4VolatileDeathBurst(burst, targets);
      burst = stepRes.state;
      expect(stepRes.detonatedThisStep).toBe(false);
      expect(stepRes.hits).toHaveLength(0);
      expect(burst.detonated).toBe(false);
    }

    const detonateRes = stepAct4VolatileDeathBurst(burst, targets);
    expect(detonateRes.detonatedThisStep).toBe(true);
    expect(detonateRes.state.detonated).toBe(true);
    expect(detonateRes.hits).toHaveLength(1);
    expect(detonateRes.hits[0]?.targetId).toBe('inside');
    expect(detonateRes.hits[0]?.damage).toBe(burst.damage);
  });

  it('cycles Bleached Stasis invulnerability pulses and applies Reinforced damage reduction', () => {
    const stasis = ACT4_AFFIX_DEFS.bleached_stasis;
    expect(isAct4BleachPulseActive(stasis, 12)).toBe(true);
    const pulseHit = applyAct4BleachMitigation({
      hp: 400,
      shield: 120,
      rawDamage: 100,
      armor: 16,
      affix: stasis,
      stepIndex: 12,
      incomingStatusKind: 'arc_shock',
      incomingStatusBuildup: 24,
    });
    expect(pulseHit.invulnerable).toBe(true);
    expect(pulseHit.hpDamage).toBe(0);
    expect(pulseHit.reflectedStatusKind).toBe('arc_shock');
    expect(pulseHit.reflectedStatusBuildup).toBe(24);

    const reinforced = ACT4_AFFIX_DEFS.reinforced;
    const hitWithoutDr = applyAct4BleachMitigation({
      hp: 400,
      shield: 0,
      rawDamage: 100,
      armor: 10,
      affix: null,
      stepIndex: 60,
    });
    const hitWithReinforced = applyAct4BleachMitigation({
      hp: 400,
      shield: 0,
      rawDamage: 100,
      armor: 10,
      affix: reinforced,
      stepIndex: 60,
    });
    expect(hitWithReinforced.mitigatedDamage).toBeLessThan(hitWithoutDr.mitigatedDamage);
  });
});

describe('Act IV Zone Bosses & Capstone Boss 3-Phase Choreography', () => {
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

  it('transitions Capstone Boss (Ink Colossus) to Phase 2 at 50% HP, clears hazards, and spawns drafting drones', () => {
    expect(ACT4_CAPSTONE_BOSS_SPEC.id).toBe(ACT4_CAPSTONE_BOSS_ID);
    const maxHp = ACT4_CAPSTONE_BOSS_SPEC.maxHp;
    expect(maxHp).toBeGreaterThanOrEqual(ACT4_BOSS_STAT_BOUNDS.minCapstoneHp);
    expect(maxHp).toBeLessThanOrEqual(ACT4_BOSS_STAT_BOUNDS.maxCapstoneHp);

    expect(resolveAct4BossPhase(maxHp, maxHp)).toBe(1);
    expect(resolveAct4BossPhase(Math.floor(maxHp * 0.51), maxHp)).toBe(1);
    expect(resolveAct4BossPhase(Math.floor(maxHp * 0.5), maxHp)).toBe(2);
    expect(resolveAct4BossPhase(Math.floor(maxHp * 0.25), maxHp)).toBe(3);

    const toPhase2 = evaluateAct4BossPhaseTransition(
      Math.floor(maxHp * 0.52),
      Math.floor(maxHp * 0.5),
      maxHp,
    );
    expect(toPhase2.transitioned).toBe(true);
    expect(toPhase2.previousPhase).toBe(1);
    expect(toPhase2.nextPhase).toBe(2);
    expect(toPhase2.clearsExistingHazards).toBe(true);
    expect(toPhase2.addKind).toBe('drafting_drone');
    expect(toPhase2.addSpawnCount).toBeGreaterThanOrEqual(2);
    expect(toPhase2.arenaHazard).toBe('overexposure_grid');

    const toPhase3 = evaluateAct4BossPhaseTransition(
      Math.floor(maxHp * 0.3),
      Math.floor(maxHp * 0.24),
      maxHp,
    );
    expect(toPhase3.transitioned).toBe(true);
    expect(toPhase3.previousPhase).toBe(2);
    expect(toPhase3.nextPhase).toBe(3);
    expect(toPhase3.clearsExistingHazards).toBe(true);
    expect(toPhase3.invulnerabilitySteps).toBeGreaterThan(toPhase2.invulnerabilitySteps);
    expect(toPhase3.addKind).toBe('vellum_phantom');
    expect(toPhase3.arenaHazard).toBe('cryo_void_collapse');

    for (const phase of [1, 2, 3] as const) {
      const seq = ACT4_CAPSTONE_BOSS_SPEC.phases[phase].attackSequence;
      expect(seq.length).toBeGreaterThanOrEqual(3);
      for (let i = 0; i < seq.length; i++) {
        const plan = resolveAct4CapstoneAttack(phase, i);
        expect(plan.windupSteps).toBeGreaterThanOrEqual(ACT4_BOSS_STAT_BOUNDS.minWindupSteps);
        expect(plan.windupSteps).toBeLessThanOrEqual(ACT4_BOSS_STAT_BOUNDS.maxWindupSteps);
        expect(plan.damage).toBeGreaterThan(0);
      }
    }

    // Verify full sim harness clears existing hazards and spawns drafting drones when crossing 50% HP
    const baseSim = createAct4EncounterSim(7);
    const halfHpSim = {
      ...baseSim,
      capstoneBoss: {
        ...baseSim.capstoneBoss,
        hp: Math.floor(maxHp * 0.5) + 10,
      },
    };
    const crossedSim = stepAct4EncounterSim(halfHpSim, { moveX: 0, moveY: 0, fire: true });
    expect(crossedSim.capstoneBoss.phase).toBe(2);
    expect(crossedSim.hazards.some((h) => h.id === 'initial_ink_line_0')).toBe(false);
    expect(crossedSim.hazards.some((h) => h.kind === 'overexposure_grid')).toBe(true);
    expect(crossedSim.enemies.some((e) => e.id.startsWith('boss_add_p2_drafting_drone_'))).toBe(true);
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

describe('Act IV Tier 5 Reward Drop Metadata', () => {
  it('validates Tier 5 relic catalog, reward profile bounds, and deterministic rolls', () => {
    expect(ACT4_RELIC_CATALOG).toHaveLength(4);
    for (const relic of ACT4_RELIC_CATALOG) {
      expect(relic.tier).toBe(5);
      expect(relic.name.length).toBeGreaterThan(0);
      expect(relic.summary.length).toBeGreaterThan(0);
    }

    for (const profile of Object.values(ACT4_REWARD_PROFILES)) {
      expect(profile.minItemTier).toBeGreaterThanOrEqual(ACT4_REWARD_DROP_BOUNDS.minTier);
      expect(profile.maxItemTier).toBeLessThanOrEqual(ACT4_REWARD_DROP_BOUNDS.maxTier);
      expect(profile.maxItemTier).toBeGreaterThanOrEqual(profile.minItemTier);
      expect(profile.guaranteedItemCount).toBeLessThanOrEqual(ACT4_REWARD_DROP_BOUNDS.maxGuaranteedItems);
      expect(profile.scripMax).toBeLessThanOrEqual(ACT4_REWARD_DROP_BOUNDS.maxScrip);
      expect(profile.tapeMax).toBeLessThanOrEqual(ACT4_REWARD_DROP_BOUNDS.maxTape);
    }

    const capA = rollAct4RewardDrop('act4_capstone_boss', 42, { bossId: 'ink_colossus' });
    const capB = rollAct4RewardDrop('act4_capstone_boss', 42, { bossId: 'ink_colossus' });
    expect(capA).toEqual(capB);
    expect(capA.items.length).toBeGreaterThanOrEqual(3);
    expect(capA.items.every((item) => item.tier === 5)).toBe(true);
    expect(
      capA.items.some((item) => item.tier === 5 && item.relicId === 'ink_colossus_overexposure_cannon'),
    ).toBe(true);

    const zoneA = rollAct4RewardDrop('act4_zone_boss', 99, { bossId: 'alabaster_coral' });
    const zoneB = rollAct4RewardDrop('act4_zone_boss', 99, { bossId: 'alabaster_coral' });
    expect(zoneA).toEqual(zoneB);
    expect(zoneA.items.some((item) => item.tier === 5 && item.relicId === 'alabaster_coral_aperture')).toBe(
      true,
    );
  });
});

describe('Act IV Deterministic Simulation Compliance', () => {
  it('produces identical enemy positions, HP, resources, and telegraph timers across 1,000 steps with seed 42', () => {
    let runA = createAct4EncounterSim(42);
    let runB = createAct4EncounterSim(42);

    for (let step = 0; step < 1000; step++) {
      const action = {
        moveX: step % 120 < 60 ? 1 : -0.5,
        moveY: step % 90 < 45 ? 0.5 : -1,
        fire: step % 4 === 0,
      };
      runA = stepAct4EncounterSim(runA, action, ACT4_STEP_SECONDS);
      runB = stepAct4EncounterSim(runB, action, ACT4_STEP_SECONDS);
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
