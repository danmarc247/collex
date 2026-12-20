import { describe, expect, it } from 'vitest';
import {
  applyEnemyAilmentBuildup,
  applyEnemyImpact,
  COMBO_DETONATION_DEFS,
  COMBO_DETONATION_IDS,
  ENEMY_AILMENT_DEFS,
  ENEMY_AILMENT_IDS,
  enemyActionSpeedMult,
  enemyAilmentStep,
  enemyIncomingDamageMult,
  enemyMoveSpeedMult,
  getVolatileSlagClouds,
  resetEnemyAilments,
  SHATTER_IMPACT_THRESHOLD,
  setEnemyAilmentResists,
  summarizeEnemyAilments,
  VolatileSlagCloud,
} from '../../../src/sim/systems/ailmentCombos';
import { Corpse, Enemy, Health } from '../../../src/sim/traits';
import { hpOf, refSim, spawn } from './helpers';

describe('enemy ailment combos & status tracker', () => {
  it('defines burn, poison, shock, and cryo ailments and all combo detonations with positive bounds', () => {
    expect(ENEMY_AILMENT_IDS).toEqual(['burn', 'poison', 'shock', 'cryo']);
    expect(COMBO_DETONATION_IDS).toEqual([
      'overload',
      'volatile_slag',
      'thermal_shock',
      'corrosive_melt',
      'shatter',
    ]);

    for (const id of ENEMY_AILMENT_IDS) {
      const def = ENEMY_AILMENT_DEFS[id];
      expect(def.threshold).toBe(100);
      expect(def.decayPerStep).toBeGreaterThan(0);
      expect(def.decayDelaySteps).toBeGreaterThanOrEqual(0);
      expect(def.durationSteps).toBeGreaterThan(0);
      expect(def.tickIntervalSteps).toBeGreaterThan(0);
    }

    for (const comboId of COMBO_DETONATION_IDS) {
      const def = COMBO_DETONATION_DEFS[comboId];
      expect(def.aoeRadius).toBeGreaterThan(0);
      expect(def.cooldownSteps).toBeGreaterThan(0);
      expect(def.baseDamage).toBeGreaterThan(0);
    }
  });

  it('increases shock buildup gauge by weapon elemental power and scales by enemy resistance', () => {
    const sim = refSim(7);
    const enemy = spawn(sim, 'standin', 10, 10);

    // Spec scenario: hitting an enemy with shock power 25 sets gauge to 25.
    const res = applyEnemyAilmentBuildup(sim, enemy, 'shock', 25, 'weapon_hit');
    expect(res.applied).toBe(true);
    expect(res.activated).toBe(false);
    expect(res.buildup).toBe(25);
    expect(summarizeEnemyAilments(sim, enemy).ailments.shock.buildup).toBe(25);

    // Resistance scaling: 50% resist halves buildup; extreme values clamp to [0.1, 1.5].
    setEnemyAilmentResists(sim, enemy, { burn: 50, poison: 200, cryo: -100 });
    applyEnemyAilmentBuildup(sim, enemy, 'burn', 40);
    applyEnemyAilmentBuildup(sim, enemy, 'poison', 50);
    applyEnemyAilmentBuildup(sim, enemy, 'cryo', 40);

    const snap = summarizeEnemyAilments(sim, enemy);
    expect(snap.ailments.burn.buildup).toBe(20);
    expect(snap.ailments.poison.buildup).toBe(5);
    expect(snap.ailments.cryo.buildup).toBe(60);
  });

  it('decays partial buildup after decayDelaySteps without re-application', () => {
    const sim = refSim(7);
    const enemy = spawn(sim, 'enforcer', 10, 10);
    const def = ENEMY_AILMENT_DEFS.poison;
    const initialBuildup = 50;

    applyEnemyAilmentBuildup(sim, enemy, 'poison', initialBuildup);
    expect(summarizeEnemyAilments(sim, enemy).ailments.poison.buildup).toBe(initialBuildup);

    // Spec scenario: decayDelaySteps + 10 steps leaves gauge strictly lower than initial value.
    for (let i = 0; i < def.decayDelaySteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(summarizeEnemyAilments(sim, enemy).ailments.poison.buildup).toBe(initialBuildup);

    for (let i = 0; i < 10; i++) {
      enemyAilmentStep(sim);
    }
    const afterTen = summarizeEnemyAilments(sim, enemy).ailments.poison.buildup;
    expect(afterTen).toBeLessThan(initialBuildup);
    expect(afterTen).toBeCloseTo(initialBuildup - 10 * def.decayPerStep, 6);

    // Continues decaying cleanly to 0.
    const remainingSteps = Math.ceil(afterTen / def.decayPerStep);
    for (let i = 0; i < remainingSteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(summarizeEnemyAilments(sim, enemy).ailments.poison.buildup).toBe(0);
  });

  it('activates burn DoT at 100% threshold and deals deterministic periodic damage', () => {
    const sim = refSim(7);
    const enemy = spawn(sim, 'enforcer', 10, 10);
    const def = ENEMY_AILMENT_DEFS.burn;
    const startHp = hpOf(enemy);

    const res = applyEnemyAilmentBuildup(sim, enemy, 'burn', def.threshold);
    expect(res.activated).toBe(true);
    expect(res.stacks).toBe(1);
    expect(summarizeEnemyAilments(sim, enemy).ailments.burn.active).toBe(true);

    for (let i = 0; i < def.tickIntervalSteps * 2; i++) {
      enemyAilmentStep(sim);
    }

    expect(hpOf(enemy)).toBeCloseTo(startHp - def.dotPerStack * 2, 6);
    const tickEvents = sim.events.filter((e) => (e as { type: string }).type === 'enemyAilmentTick');
    expect(tickEvents).toHaveLength(2);
  });

  it('reduces movement and action speed by 50% when cryo buildup reaches threshold', () => {
    const sim = refSim(7);
    const enemy = spawn(sim, 'runner', 10, 10);

    expect(enemyMoveSpeedMult(sim, enemy)).toBe(1);
    expect(enemyActionSpeedMult(sim, enemy)).toBe(1);

    applyEnemyAilmentBuildup(sim, enemy, 'cryo', ENEMY_AILMENT_DEFS.cryo.threshold);

    expect(enemyMoveSpeedMult(sim, enemy)).toBeCloseTo(0.5, 6);
    expect(enemyActionSpeedMult(sim, enemy)).toBeCloseTo(0.5, 6);
    const snap = summarizeEnemyAilments(sim, enemy);
    expect(snap.ailments.cryo.active).toBe(true);
    expect(snap.moveSpeedMult).toBeCloseTo(0.5, 6);
    expect(snap.actionSpeedMult).toBeCloseTo(0.5, 6);
  });

  it('detonates Burn + Shock into Overload AoE blast affecting nearby enemies within radius', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.overload;
    const host = spawn(sim, 'enforcer', 10, 10);
    const nearby = spawn(sim, 'enforcer', 10 + def.aoeRadius - 0.5, 10);
    const far = spawn(sim, 'enforcer', 10 + def.aoeRadius + 1.5, 10);

    const hostStart = hpOf(host);
    const nearbyStart = hpOf(nearby);
    const farStart = hpOf(far);

    applyEnemyAilmentBuildup(sim, host, 'burn', 100);
    sim.events.length = 0;
    const res = applyEnemyAilmentBuildup(sim, host, 'shock', 100);

    expect(res.combo).not.toBeNull();
    expect(res.combo?.combo).toBe('overload');
    expect(res.combo?.radius).toBe(def.aoeRadius);
    expect(res.combo?.affectedEntities).toEqual([host as number, nearby as number].sort((a, b) => a - b));

    expect(hpOf(host)).toBeCloseTo(hostStart - def.baseDamage, 6);
    expect(hpOf(nearby)).toBeCloseTo(nearbyStart - def.baseDamage, 6);
    expect(hpOf(far)).toBe(farStart);

    // Triggering pair is consumed and cooldown is set.
    const snap = summarizeEnemyAilments(sim, host);
    expect(snap.ailments.burn.active).toBe(false);
    expect(snap.ailments.shock.active).toBe(false);
    expect(snap.comboCooldowns.overload).toBe(def.cooldownSteps);

    expect(sim.events).toContainEqual(
      expect.objectContaining({
        type: 'ailmentCombo',
        combo: 'overload',
        label: 'Overload',
        entity: host as number,
        radius: def.aoeRadius,
      }),
    );
  });

  it('detonates Poison + Burn into a persistent Volatile Slag cloud entity', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.volatile_slag;
    const host = spawn(sim, 'enforcer', 12, 12);
    const bystander = spawn(sim, 'enforcer', 14, 12);

    applyEnemyAilmentBuildup(sim, host, 'poison', 100);
    sim.events.length = 0;
    const res = applyEnemyAilmentBuildup(sim, host, 'burn', 100);

    expect(res.combo?.combo).toBe('volatile_slag');
    expect(res.combo?.cloudEntity).toBeDefined();

    const clouds = getVolatileSlagClouds(sim);
    expect(clouds).toHaveLength(1);
    expect(clouds[0]).toMatchObject({
      x: 12,
      z: 12,
      radius: def.aoeRadius,
      remainingSteps: def.cloudDurationSteps,
      damagePerTick: def.cloudDamagePerTick,
    });
    expect(sim.world.query(VolatileSlagCloud)).toHaveLength(1);

    const bystanderHpBefore = hpOf(bystander);
    for (let i = 0; i < def.cloudTickIntervalSteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(hpOf(bystander)).toBeCloseTo(bystanderHpBefore - def.cloudDamagePerTick, 6);
    expect(sim.events.some((e) => (e as { type: string }).type === 'slagCloudTick')).toBe(true);

    // Advance until cloud expires and destroys its ECS entity.
    for (let i = 0; i < def.cloudDurationSteps - def.cloudTickIntervalSteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(getVolatileSlagClouds(sim)).toHaveLength(0);
    expect(sim.world.query(VolatileSlagCloud)).toHaveLength(0);
    expect(sim.events.some((e) => (e as { type: string }).type === 'slagCloudExpire')).toBe(true);
  });

  it('detonates Burn + Cryo into Thermal Shock regardless of application order', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.thermal_shock;
    const host = spawn(sim, 'enforcer', 8, 8);
    const neighbor = spawn(sim, 'enforcer', 10, 8);

    const hostStart = hpOf(host);
    const neighborStart = hpOf(neighbor);

    // Apply cryo first, then burn.
    applyEnemyAilmentBuildup(sim, host, 'cryo', 100);
    sim.events.length = 0;
    const res = applyEnemyAilmentBuildup(sim, host, 'burn', 100);

    expect(res.combo?.combo).toBe('thermal_shock');
    expect(res.combo?.label).toBe('Thermal Shock');
    expect(hpOf(host)).toBeCloseTo(hostStart - def.baseDamage, 6);
    expect(hpOf(neighbor)).toBeCloseTo(neighborStart - def.baseDamage * def.secondaryShare, 6);
    expect(summarizeEnemyAilments(sim, host).comboCooldowns.thermal_shock).toBe(def.cooldownSteps);
  });

  it('detonates Poison + Shock into Corrosive Melt with AoE vulnerability debuff', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.corrosive_melt;
    const host = spawn(sim, 'enforcer', 10, 10);
    const nearby = spawn(sim, 'enforcer', 12, 10);

    applyEnemyAilmentBuildup(sim, host, 'poison', 100);
    sim.events.length = 0;
    const res = applyEnemyAilmentBuildup(sim, host, 'shock', 100);

    expect(res.combo?.combo).toBe('corrosive_melt');
    expect(res.combo?.label).toBe('Corrosive Melt');
    expect(enemyIncomingDamageMult(sim, host)).toBeCloseTo(1 + def.vulnerabilityBonus, 6);
    expect(enemyIncomingDamageMult(sim, nearby)).toBeCloseTo(1 + def.vulnerabilityBonus, 6);

    for (let i = 0; i < def.vulnerabilityDurationSteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(enemyIncomingDamageMult(sim, host)).toBe(1);
    expect(enemyIncomingDamageMult(sim, nearby)).toBe(1);
  });

  it('detonates Cryo + heavy impact into Shatter scaled to enemy health', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.shatter;
    const enemy = spawn(sim, 'enforcer', 10, 10);
    enemy.set(Health, { hp: 200, max: 200 });

    applyEnemyAilmentBuildup(sim, enemy, 'cryo', 100);

    // Light hit below threshold does not shatter.
    expect(applyEnemyImpact(sim, enemy, SHATTER_IMPACT_THRESHOLD - 1)).toBeNull();
    expect(summarizeEnemyAilments(sim, enemy).ailments.cryo.active).toBe(true);

    // Heavy impact triggers Shatter scaled to current HP.
    sim.events.length = 0;
    const combo = applyEnemyImpact(sim, enemy, SHATTER_IMPACT_THRESHOLD + 10);
    const expectedDamage = def.baseDamage + 200 * def.healthScalePct;

    expect(combo).not.toBeNull();
    expect(combo?.combo).toBe('shatter');
    expect(combo?.trigger).toBe('impact');
    expect(combo?.damage).toBeCloseTo(expectedDamage, 6);
    expect(hpOf(enemy)).toBeCloseTo(200 - expectedDamage, 6);
    expect(summarizeEnemyAilments(sim, enemy).ailments.cryo.active).toBe(false);
    expect(sim.events).toContainEqual(
      expect.objectContaining({
        type: 'ailmentCombo',
        combo: 'shatter',
        damage: expectedDamage,
      }),
    );
  });

  it('enforces per-combo cooldowns on an enemy and allows re-triggering after expiry', () => {
    const sim = refSim(7);
    const def = COMBO_DETONATION_DEFS.overload;
    const enemy = spawn(sim, 'enforcer', 10, 10);
    enemy.set(Health, { hp: 500, max: 500 });

    applyEnemyAilmentBuildup(sim, enemy, 'burn', 100);
    const first = applyEnemyAilmentBuildup(sim, enemy, 'shock', 100);
    expect(first.combo?.combo).toBe('overload');
    expect(summarizeEnemyAilments(sim, enemy).comboCooldowns.overload).toBe(def.cooldownSteps);

    // While on cooldown, applying both ailments activates statuses without detonating.
    applyEnemyAilmentBuildup(sim, enemy, 'burn', 100);
    const blocked = applyEnemyAilmentBuildup(sim, enemy, 'shock', 100);
    expect(blocked.activated).toBe(true);
    expect(blocked.combo).toBeNull();
    expect(summarizeEnemyAilments(sim, enemy).ailments.shock.active).toBe(true);

    // Wait out cooldown, then re-apply burn (which meets the still-active shock) to detonate again.
    for (let i = 0; i < def.cooldownSteps; i++) {
      enemyAilmentStep(sim);
    }
    expect(summarizeEnemyAilments(sim, enemy).comboCooldowns.overload).toBe(0);
    const retriggered = applyEnemyAilmentBuildup(sim, enemy, 'burn', 100);
    expect(retriggered.combo?.combo).toBe('overload');
  });

  it('handles fatal DoT kills and resetEnemyAilments cleanly', () => {
    const sim = refSim(7);
    const victim = spawn(sim, 'standin', 10, 10);
    victim.set(Health, { hp: 3, max: 25 });

    applyEnemyAilmentBuildup(sim, victim, 'burn', 100);
    for (let i = 0; i < ENEMY_AILMENT_DEFS.burn.tickIntervalSteps; i++) {
      enemyAilmentStep(sim);
    }

    expect(victim.has(Enemy)).toBe(false);
    expect(victim.has(Corpse)).toBe(true);
    expect(sim.events.some((e) => e.type === 'death')).toBe(true);

    const other = spawn(sim, 'enforcer', 12, 12);
    applyEnemyAilmentBuildup(sim, other, 'poison', 100);
    applyEnemyAilmentBuildup(sim, other, 'burn', 100);
    expect(getVolatileSlagClouds(sim)).toHaveLength(1);

    resetEnemyAilments(sim);
    expect(getVolatileSlagClouds(sim)).toHaveLength(0);
    expect(summarizeEnemyAilments(sim, other).ailments.poison.active).toBe(false);
  });

  it('is strictly deterministic across identical seeds and action sequences', () => {
    const localId = (id: number) => id & 0x0fffffff;
    const normalizeEvent = (ev: Record<string, unknown>) => ({
      ...ev,
      ...(typeof ev.entity === 'number' ? { entity: localId(ev.entity) } : {}),
      ...(typeof ev.target === 'number' ? { target: localId(ev.target) } : {}),
      ...(typeof ev.cloudEntity === 'number' ? { cloudEntity: localId(ev.cloudEntity) } : {}),
      ...(typeof ev.sourceEntity === 'number' ? { sourceEntity: localId(ev.sourceEntity) } : {}),
      ...(Array.isArray(ev.affectedEntities)
        ? { affectedEntities: ev.affectedEntities.map((id) => localId(id as number)) }
        : {}),
    });

    const runSequence = () => {
      const sim = refSim(7);
      const a = spawn(sim, 'enforcer', 10, 10);
      const b = spawn(sim, 'enforcer', 12, 10);
      a.set(Health, { hp: 400, max: 400 });
      b.set(Health, { hp: 400, max: 400 });
      const log: unknown[] = [];

      for (let i = 0; i < 160; i++) {
        sim.events.length = 0;
        if (i === 0) applyEnemyAilmentBuildup(sim, a, 'burn', 100, 'test');
        if (i === 10) applyEnemyAilmentBuildup(sim, a, 'shock', 100, 'test');
        if (i === 25) applyEnemyAilmentBuildup(sim, a, 'poison', 100, 'test');
        if (i === 35) applyEnemyAilmentBuildup(sim, a, 'burn', 100, 'test');
        if (i === 60) applyEnemyAilmentBuildup(sim, b, 'cryo', 100, 'test');
        if (i === 75) applyEnemyImpact(sim, b, 30);
        enemyAilmentStep(sim);
        if (sim.events.length > 0) {
          log.push({
            step: i,
            events: sim.events.map((ev) => normalizeEvent(ev as unknown as Record<string, unknown>)),
          });
        }
      }

      return {
        a: summarizeEnemyAilments(sim, a),
        b: summarizeEnemyAilments(sim, b),
        hpA: hpOf(a),
        hpB: hpOf(b),
        clouds: getVolatileSlagClouds(sim).map((c) => ({
          ...c,
          entity: localId(c.entity),
          sourceEntity: localId(c.sourceEntity),
        })),
        log,
      };
    };

    expect(runSequence()).toEqual(runSequence());
  });
});
