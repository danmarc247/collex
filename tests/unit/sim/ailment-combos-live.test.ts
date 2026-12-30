import { describe, expect, it } from 'vitest';
import {
  AILMENT_COMBO_UNLOCK_LEVEL,
  areAilmentCombosUnlocked,
  COMBO_DETONATION_DEFS,
  SHATTER_IMPACT_THRESHOLD,
  summarizeEnemyAilments,
} from '../../../src/sim/systems/ailmentCombos';
import { applyCombatAilmentToEnemy, damageEnemy } from '../../../src/sim/systems/combat';
import { Enemy, Health, Run } from '../../../src/sim/world/traits';
import { hpOf, makeSim, must, spawn } from './helpers';

function setRunContext(
  sim: ReturnType<typeof makeSim>,
  level: number,
  scene: 'tenement' | 'foundry' | 'stacks' | 'hub' | 'reference',
): void {
  const r = must(sim.world.get(Run));
  sim.world.set(Run, { ...r, level, scene });
}

// Scenario: Locked at the start
describe('live combat cross-ailment combo gating & detonation', () => {
  it('gates areAilmentCombosUnlocked to Unit Level >= 3 or Sector 2+ combat zones', () => {
    expect(AILMENT_COMBO_UNLOCK_LEVEL).toBe(3);

    // Locked at Lv 1–2 in Sector 1 and non-Sector-2 scenes.
    for (let lv = 1; lv <= 2; lv++) {
      expect(areAilmentCombosUnlocked(lv, 'tenement', 'corroded_noir')).toBe(false);
      expect(areAilmentCombosUnlocked(lv, 'tenement', 'subdeck_media')).toBe(false);
      expect(areAilmentCombosUnlocked(lv, 'tenement', 'cyanotype_vault')).toBe(false);
      expect(areAilmentCombosUnlocked(lv, 'hub')).toBe(false);
      expect(areAilmentCombosUnlocked(lv, 'reference')).toBe(false);
      expect(areAilmentCombosUnlocked(lv)).toBe(false);
    }

    // Unlocked at Lv 3+ everywhere.
    expect(areAilmentCombosUnlocked(3, 'tenement', 'corroded_noir')).toBe(true);
    expect(areAilmentCombosUnlocked(12, 'hub')).toBe(true);
    expect(areAilmentCombosUnlocked(3)).toBe(true);

    // Unlocked in Sector 2+ scenes or tilesets even at Lv 1–2.
    expect(areAilmentCombosUnlocked(1, 'foundry', 'sodium_lightbox')).toBe(true);
    expect(areAilmentCombosUnlocked(4, 'foundry')).toBe(true);
    expect(areAilmentCombosUnlocked(2, undefined, 'sodium_lightbox')).toBe(true);
    expect(areAilmentCombosUnlocked(3, undefined, 'ferrofluid_forge')).toBe(true);
    expect(areAilmentCombosUnlocked(5, undefined, 'amber_dew')).toBe(true);
    expect(areAilmentCombosUnlocked(1, 'stacks')).toBe(true);
  });

  it('keeps cross-ailment combos locked at Lv 1–2 in Sector 1 (tenement / corroded_noir)', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement' });
    setRunContext(sim, 2, 'tenement');

    const host = spawn(sim, 'enforcer', 10, 10);
    const nearby = spawn(sim, 'enforcer', 12, 10);
    host.set(Health, { hp: 300, max: 300 });
    nearby.set(Health, { hp: 300, max: 300 });

    // Prime with burn, then apply shock via live combat hit in corroded_noir at Lv 2.
    damageEnemy(sim, host, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      ailments: { burn: 100 },
      tilesetId: 'corroded_noir',
    });
    const hostHpAfterPrime = hpOf(host);
    const nearbyHpBefore = hpOf(nearby);
    sim.events.length = 0;

    const dealt = damageEnemy(sim, host, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      ailments: { shock: 100 },
      tilesetId: 'corroded_noir',
    });

    // Both ailments activate individually, but no cross-ailment detonation occurs.
    const snap = summarizeEnemyAilments(sim, host);
    expect(snap.ailments.burn.active).toBe(true);
    expect(snap.ailments.shock.active).toBe(true);
    expect(snap.comboCooldowns.overload).toBe(0);

    expect(hpOf(host)).toBeCloseTo(hostHpAfterPrime - dealt, 6);
    expect(hpOf(nearby)).toBe(nearbyHpBefore);
    expect(sim.events.some((ev) => (ev as { type: string }).type === 'ailmentCombo')).toBe(false);
    expect(sim.events.some((ev) => ev.type === 'explosion')).toBe(false);

    // Cryo + heavy impact also stays locked at Lv 2 in Sector 1.
    const cryoTarget = spawn(sim, 'enforcer', 15, 10);
    cryoTarget.set(Health, { hp: 300, max: 300 });
    applyCombatAilmentToEnemy(sim, cryoTarget, 'cryo', 100, { tilesetId: 'corroded_noir' });
    sim.events.length = 0;
    const hpBeforeImpact = hpOf(cryoTarget);
    const impactDealt = damageEnemy(sim, cryoTarget, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: SHATTER_IMPACT_THRESHOLD + 10,
      tilesetId: 'corroded_noir',
    });
    expect(hpOf(cryoTarget)).toBeCloseTo(hpBeforeImpact - impactDealt, 6);
    expect(summarizeEnemyAilments(sim, cryoTarget).ailments.cryo.active).toBe(true);
    expect(sim.events.some((ev) => ev.type === 'explosion')).toBe(false);
  });

  it('unlocks Volatile Slag mid-floor when the player reaches level 3', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement' });
    const opts = { tilesetId: 'corroded_noir' };
    for (const level of [2, 3]) {
      setRunContext(sim, level, 'tenement');
      const target = spawn(sim, 'enforcer', 10 * level, 10);
      sim.events.length = 0;
      applyCombatAilmentToEnemy(sim, target, 'poison', 100, opts);
      const result = applyCombatAilmentToEnemy(sim, target, 'burn', 100, opts);
      expect(result.combo?.combo).toBe(level === 3 ? 'volatile_slag' : undefined);
      expect(sim.events.filter((ev) => ev.type === 'slagCloudSpawn')).toHaveLength(level === 3 ? 1 : 0);
    }
  });

  it('detonates cross-ailment combos at Lv 3+ even in Sector 1', () => {
    const sim = makeSim({ seed: 7, scene: 'tenement' });
    setRunContext(sim, 3, 'tenement');
    for (const enemy of [...sim.world.query(Enemy)]) enemy.destroy();

    const def = COMBO_DETONATION_DEFS.overload;
    const host = spawn(sim, 'enforcer', 10, 10);
    const nearby = spawn(sim, 'enforcer', 10 + def.aoeRadius - 0.5, 10);
    const far = spawn(sim, 'enforcer', 10 + def.aoeRadius + 2, 10);
    host.set(Health, { hp: 300, max: 300 });
    nearby.set(Health, { hp: 300, max: 300 });
    far.set(Health, { hp: 300, max: 300 });

    damageEnemy(sim, host, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      ailments: { burn: 100 },
      tilesetId: 'corroded_noir',
    });
    const hostHpAfterPrime = hpOf(host);
    const nearbyHpBefore = hpOf(nearby);
    const farHpBefore = hpOf(far);
    sim.events.length = 0;

    const directDealt = damageEnemy(sim, host, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      ailments: { shock: 100 },
      tilesetId: 'corroded_noir',
    });

    expect(hpOf(host)).toBeCloseTo(hostHpAfterPrime - directDealt - def.baseDamage, 6);
    expect(hpOf(nearby)).toBeCloseTo(nearbyHpBefore - def.baseDamage, 6);
    expect(hpOf(far)).toBe(farHpBefore);

    const snap = summarizeEnemyAilments(sim, host);
    expect(snap.ailments.burn.active).toBe(false);
    expect(snap.ailments.shock.active).toBe(false);
    expect(snap.comboCooldowns.overload).toBe(def.cooldownSteps);

    expect(sim.events).toContainEqual(
      expect.objectContaining({
        type: 'ailmentCombo',
        combo: 'overload',
        entity: host as number,
        radius: def.aoeRadius,
      }),
    );
    expect(sim.events).toContainEqual(
      expect.objectContaining({
        type: 'explosion',
        radius: def.aoeRadius,
      }),
    );
    const comboHitEvents = sim.events.filter(
      (ev) => ev.type === 'hit' && ev.amount === def.baseDamage && !ev.player,
    );
    expect(comboHitEvents).toHaveLength(2);
  });

  it('detonates cross-ailment combos in Sector 2 (foundry / sodium_lightbox) even at Lv 1', () => {
    const sim = makeSim({ seed: 7, scene: 'foundry' });
    setRunContext(sim, 1, 'foundry');

    const overloadDef = COMBO_DETONATION_DEFS.overload;
    const host = spawn(sim, 'enforcer', 10, 10);
    const nearby = spawn(sim, 'enforcer', 12, 10);
    host.set(Health, { hp: 300, max: 300 });
    nearby.set(Health, { hp: 300, max: 300 });

    applyCombatAilmentToEnemy(sim, host, 'burn', 100, { tilesetId: 'sodium_lightbox' });
    const hostStart = hpOf(host);
    const nearbyStart = hpOf(nearby);
    sim.events.length = 0;

    const res = applyCombatAilmentToEnemy(sim, host, 'shock', 100, { tilesetId: 'sodium_lightbox' });
    expect(res.combo?.combo).toBe('overload');
    expect(hpOf(host)).toBeCloseTo(hostStart - overloadDef.baseDamage, 6);
    expect(hpOf(nearby)).toBeCloseTo(nearbyStart - overloadDef.baseDamage, 6);
    expect(sim.events).toContainEqual(
      expect.objectContaining({ type: 'explosion', radius: overloadDef.aoeRadius }),
    );

    // Cryo + heavy impact Shatter also unlocks in Sector 2.
    const shatterDef = COMBO_DETONATION_DEFS.shatter;
    const frozen = spawn(sim, 'enforcer', 18, 10);
    frozen.set(Health, { hp: 200, max: 200 });
    applyCombatAilmentToEnemy(sim, frozen, 'cryo', 100, { tilesetId: 'sodium_lightbox' });
    sim.events.length = 0;

    const directHit = damageEnemy(sim, frozen, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: SHATTER_IMPACT_THRESHOLD + 5,
      tilesetId: 'sodium_lightbox',
    });
    const hpAfterDirect = 200 - directHit;
    const expectedShatter =
      Math.round((shatterDef.baseDamage + hpAfterDirect * shatterDef.healthScalePct) * 100) / 100;
    expect(hpOf(frozen)).toBeCloseTo(hpAfterDirect - expectedShatter, 6);
    expect(sim.events).toContainEqual(expect.objectContaining({ type: 'ailmentCombo', combo: 'shatter' }));
    expect(sim.events).toContainEqual(
      expect.objectContaining({ type: 'explosion', radius: shatterDef.aoeRadius }),
    );
  });

  it('guards secondary hits against recursive combo detonations', () => {
    const sim = makeSim({ seed: 7, scene: 'foundry' });
    setRunContext(sim, 10, 'foundry');

    const host = spawn(sim, 'enforcer', 10, 10);
    const primedNeighbor = spawn(sim, 'enforcer', 12, 10);
    host.set(Health, { hp: 300, max: 300 });
    primedNeighbor.set(Health, { hp: 300, max: 300 });

    applyCombatAilmentToEnemy(sim, host, 'burn', 100, { tilesetId: 'sodium_lightbox' });
    applyCombatAilmentToEnemy(sim, primedNeighbor, 'burn', 100, { tilesetId: 'sodium_lightbox' });
    sim.events.length = 0;

    // Secondary hit must NOT detonate combos even in Sector 2 at Lv 10.
    const secRes = applyCombatAilmentToEnemy(sim, host, 'shock', 100, {
      secondary: true,
      tilesetId: 'sodium_lightbox',
    });
    expect(secRes.combo).toBeNull();
    expect(sim.events.some((ev) => (ev as { type: string }).type === 'ailmentCombo')).toBe(false);
    expect(sim.events.some((ev) => ev.type === 'explosion')).toBe(false);

    // Secondary damageEnemy hit also suppresses combo detonation.
    const hostHpBefore = hpOf(host);
    const dealt = damageEnemy(sim, host, 10, {
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
      secondary: true,
      ailments: { poison: 100 },
      tilesetId: 'sodium_lightbox',
    });
    expect(hpOf(host)).toBeCloseTo(hostHpBefore - dealt, 6);
    expect(sim.events.some((ev) => ev.type === 'explosion')).toBe(false);

    // A primary detonation on host splashes damage to primedNeighbor without triggering a second combo.
    sim.events.length = 0;
    const primaryRes = applyCombatAilmentToEnemy(sim, host, 'cryo', 100, {
      tilesetId: 'sodium_lightbox',
    });
    expect(primaryRes.combo).not.toBeNull();
    const comboEvents = sim.events.filter((ev) => (ev as { type: string }).type === 'ailmentCombo');
    const explosionEvents = sim.events.filter((ev) => ev.type === 'explosion');
    expect(comboEvents).toHaveLength(1);
    expect(explosionEvents).toHaveLength(1);
    expect(summarizeEnemyAilments(sim, primedNeighbor).ailments.burn.active).toBe(true);
  });

  it('produces strictly deterministic live combo outcomes across identical runs', () => {
    const runOnce = () => {
      const sim = makeSim({ seed: 42, scene: 'foundry' });
      setRunContext(sim, 7, 'foundry');
      const a = spawn(sim, 'enforcer', 10, 10);
      const b = spawn(sim, 'enforcer', 12, 10);
      a.set(Health, { hp: 400, max: 400 });
      b.set(Health, { hp: 400, max: 400 });

      sim.events.length = 0;
      damageEnemy(sim, a, 12, {
        dirX: 1,
        dirZ: 0,
        knockback: 0,
        stagger: 0,
        ailments: { burn: 100 },
        tilesetId: 'sodium_lightbox',
      });
      damageEnemy(sim, a, 12, {
        dirX: 1,
        dirZ: 0,
        knockback: 0,
        stagger: 0,
        ailments: { shock: 100 },
        tilesetId: 'sodium_lightbox',
      });

      return {
        hpA: hpOf(a),
        hpB: hpOf(b),
        ailmentsA: summarizeEnemyAilments(sim, a),
        ailmentsB: summarizeEnemyAilments(sim, b),
        eventTypes: sim.events.map((ev) => (ev as { type: string }).type),
      };
    };

    expect(runOnce()).toEqual(runOnce());
  });
});
