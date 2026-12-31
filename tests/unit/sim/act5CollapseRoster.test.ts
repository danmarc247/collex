import { describe, expect, it } from 'vitest';
import {
  ACT5_BOSS_STAT_BOUNDS,
  ACT5_ENEMY_ROSTER,
  ACT5_FINALE_ATTACK_SPECS,
  ACT5_FINALE_BOSS_ID,
  ACT5_FINALE_BOSS_SPEC,
  ACT5_RELIC_CATALOG,
  ACT5_REWARD_DROP_BOUNDS,
  ACT5_REWARD_PROFILES,
  ACT5_STAT_CATALYST_CATALOG,
  ACT5_ZONE_BOSS_IDS,
  ACT5_ZONE_BOSS_SPECS,
  computeAct5PlayerSpeedWithDistortion,
  createAct5ResonanceShockwave,
  createAct5SweepingLaser,
  evaluateAct5ArbiterShieldHit,
  evaluateAct5HoundPounce,
  evaluateAct5WeaverBlinkAndTether,
  resolveAct5FinaleVictoryPayout,
  rollAct5RewardDrop,
  stepAct5ResonanceShockwave,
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

describe('Sector V Signal Collapse Enemy Roster', () => {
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
});

describe('Sector V Friction-Gated Tier 5-6 Paradox Reward Drop Metadata', () => {
  it('validates relic and catalyst catalogs and awards the story pair at every Friction', () => {
    expect(ACT5_RELIC_CATALOG.length).toBeGreaterThanOrEqual(7);
    expect(ACT5_STAT_CATALYST_CATALOG.length).toBeGreaterThanOrEqual(3);

    for (const profile of Object.values(ACT5_REWARD_PROFILES)) {
      expect(profile.minItemTier).toBeGreaterThanOrEqual(ACT5_REWARD_DROP_BOUNDS.minTier);
      expect(profile.frictionGatedMaxTier).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxTier);
      expect(profile.guaranteedItemCount).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxGuaranteedItems);
      expect(profile.scripMax).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxScrip);
      expect(profile.tapeMax).toBeLessThanOrEqual(ACT5_REWARD_DROP_BOUNDS.maxTape);
    }

    const noFriction = resolveAct5FinaleVictoryPayout(42, 0);
    expect(noFriction.tier6Unlocked).toBe(true);
    expect(noFriction.paradoxGateReason).toBeNull();
    for (const friction of [0, 50, 100]) {
      const results = Array.from(
        { length: 128 },
        (_, seed) => resolveAct5FinaleVictoryPayout(seed, friction).items,
      );
      expect(results.every((items) => items.some((i) => i.tier === 5))).toBe(true);
      for (const bonus of results) expect(bonus.map((i) => i.tier)).toEqual([6, 5]);
    }
    expect(noFriction.catalysts.every((c) => c.minFriction === 0)).toBe(true);
    expect(noFriction.triggersEndingTransition).toBe(true);

    // With Friction > 0 (friction = 50): Tier 6 Unredacted Paradox items and Paradox catalysts unlock
    const withFrictionA = resolveAct5FinaleVictoryPayout(42, 50);
    const withFrictionB = resolveAct5FinaleVictoryPayout(42, 50);
    expect(withFrictionA).toEqual(withFrictionB);
    expect(withFrictionA.tier6Unlocked).toBe(true);
    expect(withFrictionA.paradoxGateReason).toBeNull();
    expect(withFrictionA.items.every((item) => item.paradox === (item.tier === 6))).toBe(true);
    expect(withFrictionA.items.some((item) => item.tier === 5)).toBe(true);
    expect(withFrictionA.catalysts.some((c) => c.minFriction > 0)).toBe(true);
    expect(withFrictionA.triggersEndingTransition).toBe(true);

    const eliteWithFriction = rollAct5RewardDrop('act5_elite', 99, { friction: 60 });
    expect(eliteWithFriction.tier6Unlocked).toBe(true);
    expect(eliteWithFriction.triggersEndingTransition).toBe(false);
  });
});
