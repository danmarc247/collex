import type { Entity } from 'koota';
import { describe, expect, it } from 'vitest';
import {
  applyEnemyAilmentBuildup,
  ENEMY_AILMENT_DEFS,
  enemyAilmentStep,
  SHATTER_IMPACT_THRESHOLD,
} from '../../../src/sim/systems/ailmentCombos';
import { applyElementalDamage } from '../../../src/sim/systems/ailmentCombos/damage';
import { AILMENT_DEFS, ailmentStep, applyAilmentBuildup } from '../../../src/sim/systems/ailments';
import { getLiveBossState, registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { setActiveChassisProfile } from '../../../src/sim/systems/chassisProfiles';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { setEnemyLiveState } from '../../../src/sim/systems/combat/enemyState';
import { registerCombatHooks } from '../../../src/sim/systems/combatHooks';
import { projectileStep } from '../../../src/sim/systems/projectiles';
import { addCompliance, addFriction, grantXp, onKill, ratingStep } from '../../../src/sim/systems/rating';
import { getPassiveSkillsState, PASSIVE_DEFS } from '../../../src/sim/systems/survivalPassives';
import { RATING } from '../../../src/sim/tuning';
import {
  Clock,
  Enemy,
  Health,
  Position,
  PrevPosition,
  Projectile,
  Run,
  Velocity,
} from '../../../src/sim/world/traits';
import { actions, hpOf, must, player, refSim, run, runState, spawn } from './helpers';

// Shared test-only immune entity set for combatHooks verification.
const testImmuneEntities = new WeakMap<object, Set<Entity>>();
registerCombatHooks({
  enemyImmune(sim, e) {
    return testImmuneEntities.get(sim.world)?.has(e) ?? false;
  },
});

function markTestImmune(world: object, e: Entity, immune: boolean): void {
  let set = testImmuneEntities.get(world);
  if (!set) {
    set = new Set();
    testImmuneEntities.set(world, set);
  }
  if (immune) set.add(e);
  else set.delete(e);
}

describe('Class/Build Edge-Case Regressions (Collex-c0zf.5b)', () => {
  describe('1. Boss invulnerability & enemy immunity guard elemental damage and ailment buildup', () => {
    it('blocks applyElementalDamage, applyEnemyAilmentBuildup, and DoT ticks during boss phase-shift invulnerability', () => {
      const sim = refSim(7);
      const boss = spawn(sim, 'understudy', 14, 12);
      registerLiveBoss(sim, boss, { zoneId: 'corroded_noir' });

      // Apply burn before invulnerability so DoT is active during phase shift.
      const preRes = applyEnemyAilmentBuildup(sim, boss, 'burn', ENEMY_AILMENT_DEFS.burn.threshold);
      expect(preRes.activated).toBe(true);

      // Activate boss phase-shift invulnerability.
      const bossState = must(getLiveBossState(sim.world, boss));
      bossState.invulnTicks = 48;

      const hpBefore = hpOf(boss);
      sim.events.length = 0;

      // Direct elemental damage must be blocked.
      expect(applyElementalDamage(sim, boss, 25)).toBe(0);
      expect(hpOf(boss)).toBe(hpBefore);

      // New ailment buildup must be blocked.
      const shockRes = applyEnemyAilmentBuildup(sim, boss, 'shock', 60);
      expect(shockRes.applied).toBe(false);
      expect(shockRes.buildup).toBe(0);

      // Stepping through a burn tick while invulnerable must deal 0 and emit no enemyAilmentTick.
      for (let i = 0; i < ENEMY_AILMENT_DEFS.burn.tickIntervalSteps; i++) {
        enemyAilmentStep(sim);
      }
      expect(hpOf(boss)).toBe(hpBefore);
      expect(sim.events.filter((ev) => ev.type === 'enemyAilmentTick')).toHaveLength(0);
    });

    it('blocks applyElementalDamage, applyEnemyAilmentBuildup, and DoT ticks when isEnemyImmune is true', () => {
      const sim = refSim(7);
      const enemy = spawn(sim, 'enforcer', 14, 12);

      // Apply burn before immunity starts.
      expect(applyEnemyAilmentBuildup(sim, enemy, 'burn', ENEMY_AILMENT_DEFS.burn.threshold).activated).toBe(
        true,
      );

      markTestImmune(sim.world, enemy, true);
      const hpBefore = hpOf(enemy);
      sim.events.length = 0;

      expect(applyElementalDamage(sim, enemy, 20)).toBe(0);
      expect(hpOf(enemy)).toBe(hpBefore);

      const cryoRes = applyEnemyAilmentBuildup(sim, enemy, 'cryo', 80);
      expect(cryoRes.applied).toBe(false);
      expect(cryoRes.buildup).toBe(0);

      for (let i = 0; i < ENEMY_AILMENT_DEFS.burn.tickIntervalSteps; i++) {
        enemyAilmentStep(sim);
      }
      expect(hpOf(enemy)).toBe(hpBefore);
      expect(sim.events.filter((ev) => ev.type === 'enemyAilmentTick')).toHaveLength(0);
    });
  });

  describe('2. Shield absorption preserves dealtDamage for downstream procs while hpDamage drives HP/leech', () => {
    it('scales Arc Technician arc chain off full dealtDamage even when primary target shield absorbs 100% of the hit', () => {
      const sim = refSim(7);
      const r = runState(sim);
      r.level = 16;
      sim.world.set(Run, r);
      setActiveChassisProfile(sim, 'arc_technician');

      const primary = spawn(sim, 'enforcer', 14, 12, { level: 16 });
      const neighbor = spawn(sim, 'enforcer', 15.5, 12, { level: 16 });

      // Give primary a large shield that absorbs the entire hit.
      setEnemyLiveState(sim.world, primary, {
        spawnLevel: 16,
        frozenAtSpawn: true,
        role: 'core',
        category: 'common',
        affixes: [],
        strippedByAntiClump: false,
        affixHpMult: 1,
        affixDamageMult: 1,
        affixSpeedMult: 1,
        affixArmorBonus: 0,
        baseHpMult: 1,
        act2Affixes: ['shielded'],
        shieldPool: 200,
        maxShieldPool: 200,
      });

      const primaryHpBefore = hpOf(primary);
      const neighborHpBefore = hpOf(neighbor);
      // Hurt player slightly so we can verify leech uses hpDamage (0) rather than dealtDamage.
      const pe = player(sim);
      const ph = must(pe.get(Health));
      pe.set(Health, { hp: ph.max - 20, max: ph.max });
      sim.p.stats.leechPct = 50;

      damageEnemy(sim, primary, 50, {
        crit: false,
        dirX: 1,
        dirZ: 0,
        knockback: 0,
        stagger: 10,
        leech: true,
      });

      // Primary HP untouched (shield absorbed all 50), player did not leech off 0 hpDamage.
      expect(hpOf(primary)).toBe(primaryHpBefore);
      expect(hpOf(pe)).toBe(ph.max - 20);

      // Neighbor must take chain damage scaled from full dealtDamage (~50 * chainPct), NOT Math.max(1, 0)!
      const neighborLost = neighborHpBefore - hpOf(neighbor);
      expect(neighborLost).toBeGreaterThan(5);
    });
  });

  describe('3. Optic Marksman Zero-Latency Execution handles 2-decimal fractional HP', () => {
    it('executes a non-boss enemy with 10.04 HP cleanly to 0 instead of leaving 0.04 HP', () => {
      const sim = refSim(7);
      const r = runState(sim);
      r.level = 16;
      sim.world.set(Run, r);
      setActiveChassisProfile(sim, 'optic_marksman');

      const enemy = spawn(sim, 'enforcer', 14, 12, { level: 16 });
      enemy.set(Health, { hp: 10.04, max: 100 });

      damageEnemy(sim, enemy, 5, {
        crit: false,
        dirX: 1,
        dirZ: 0,
        knockback: 0,
        stagger: 0,
        leech: false,
      });

      // Enemy must be dead (Health removed -> Corpse), not surviving with 0.04 HP.
      expect(enemy.has(Enemy)).toBe(false);
    });
  });

  describe('4. Load-Bearing Line with same-hit Shatter & blocked 0-damage projectile shots', () => {
    it('draws a Load-Bearing Line on a critical rifle hit even when Shatter detonates on the same hit', () => {
      const sim = refSim(7);
      const r = runState(sim);
      r.level = 10;
      r.scene = 'foundry';
      sim.world.set(Run, r);
      sim.p.effects.add('load_bearing_line');
      sim.p.stats.critPct = 100;

      const enemy = spawn(sim, 'enforcer', 14, 12, { level: 10 });
      enemy.set(Health, { hp: 500, max: 500 });
      // Prime active cryo so high-stagger rifle round triggers Shatter on the same hit.
      expect(applyEnemyAilmentBuildup(sim, enemy, 'cryo', ENEMY_AILMENT_DEFS.cryo.threshold).activated).toBe(
        true,
      );

      const proj = sim.world.spawn(
        Projectile({ kind: 'round', fromPlayer: true, radius: 0.25, damage: 20, ttl: 10 }),
        Position({ x: 13.6, z: 12 }),
        PrevPosition({ x: 13.6, z: 12 }),
        Velocity({ x: 30, z: 0 }),
      );
      sim.projExtra.set(proj, {
        source: player(sim) as number,
        knockback: 0,
        stagger: SHATTER_IMPACT_THRESHOLD + 5,
        pierce: 0,
        hits: [],
        sx: 13.6,
        sz: 12,
        tx: 14,
        tz: 12,
        total: 0.4,
      });

      sim.events.length = 0;
      projectileStep(sim);

      // Confirm Shatter detonated (explosion + follow-up crit:false hit) AND Load-Bearing Line drew!
      const enemyHits = sim.events.filter((ev) => ev.type === 'hit' && ev.target === (enemy as number));
      expect(enemyHits.length).toBeGreaterThanOrEqual(2);
      expect(sim.events.some((ev) => ev.type === 'relic' && ev.effect === 'load_bearing_line')).toBe(true);
    });

    it('skips relicShotHit when a projectile strikes an invulnerable boss (0-damage blocked shot)', () => {
      const sim = refSim(7);
      sim.p.effects.add('load_bearing_line');
      sim.p.effects.add('static_debt');
      sim.p.stats.critPct = 100;

      const boss = spawn(sim, 'understudy', 14, 12);
      registerLiveBoss(sim, boss, { zoneId: 'corroded_noir' });
      must(getLiveBossState(sim.world, boss)).invulnTicks = 48;

      // Seed a prior crit hit event on this boss so a buggy findLast would falsely match it.
      sim.events.push({
        type: 'hit',
        target: boss as number,
        x: 14,
        z: 12,
        amount: 10,
        crit: true,
        player: false,
        killed: false,
      });

      const proj = sim.world.spawn(
        Projectile({ kind: 'round', fromPlayer: true, radius: 0.25, damage: 20, ttl: 10 }),
        Position({ x: 13.6, z: 12 }),
        PrevPosition({ x: 13.6, z: 12 }),
        Velocity({ x: 30, z: 0 }),
      );
      sim.projExtra.set(proj, {
        source: player(sim) as number,
        knockback: 0,
        stagger: 10,
        pierce: 0,
        hits: [],
        sx: 13.6,
        sz: 12,
        tx: 14,
        tz: 12,
        total: 0.4,
      });

      projectileStep(sim);

      expect(sim.events.some((ev) => ev.type === 'relic' && ev.effect === 'load_bearing_line')).toBe(false);
    });
  });

  describe('5. Lethal Burn/Poison DoT ticks respect Emergency Capacitor and Thermal Grounding', () => {
    it('triggers Emergency Capacitor cheat-death on lethal burn tick instead of killing the player', () => {
      const sim = refSim(7);
      const pe = player(sim);
      const ph = must(pe.get(Health));
      pe.set(Health, { hp: 1, max: ph.max });

      const ps = getPassiveSkillsState(sim);
      ps.unlocked.emergency_capacitor = true;
      ps.cooldowns.emergency_capacitor = 0;

      expect(applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold)).toBe(true);
      sim.events.length = 0;

      for (let i = 0; i < AILMENT_DEFS.burn.tickIntervalSteps; i++) {
        ailmentStep(sim);
      }

      const expectedFloor = Math.max(
        1,
        Math.round(ph.max * PASSIVE_DEFS.emergency_capacitor.hpFloorPct * 10) / 10,
      );
      expect(runState(sim).flow).not.toBe('dead');
      expect(hpOf(pe)).toBeCloseTo(expectedFloor, 4);
      expect(ps.cooldowns.emergency_capacitor).toBe(PASSIVE_DEFS.emergency_capacitor.cooldownSteps);
      expect(ps.capacitorShield).toBeGreaterThanOrEqual(PASSIVE_DEFS.emergency_capacitor.minShieldAmount);
      expect(
        sim.events.some(
          (ev) =>
            ev.type === 'passiveProc' && ev.passiveId === 'emergency_capacitor' && ev.phase === 'cheatDeath',
        ),
      ).toBe(true);
    });

    it('preserves Thermal Grounding exact 75% DoT scaling', () => {
      const sim = refSim(7);
      const pe = player(sim);
      const hpBefore = hpOf(pe);
      const ps = getPassiveSkillsState(sim);
      ps.unlocked.thermal_grounding = true;

      expect(applyAilmentBuildup(sim, 'burn', AILMENT_DEFS.burn.threshold * 2)).toBe(true);
      for (let i = 0; i < AILMENT_DEFS.burn.tickIntervalSteps; i++) {
        ailmentStep(sim);
      }

      // 2.5 * 0.75 = 1.875 exact
      expect(hpBefore - hpOf(pe)).toBeCloseTo(1.875, 6);
    });
  });

  describe('6. Kill streak extends at exactly 180 steps (RATING.streakWindow) and expires at 181', () => {
    it('extends streak to 2 on a second kill at exactly T + 180 steps', () => {
      const sim = refSim(7);
      // Step 1: kill 1 happens on tick T, then ratingStep runs on tick T.
      onKill(sim, 1, false, false);
      ratingStep(sim);
      expect(runState(sim).streak).toBe(1);

      // Advance 179 full steps (ticks T+1 .. T+179).
      run(sim, actions(), RATING.streakWindow - 1);

      // Now advance clock to T + 180 (as happens at the start of step T+180 before combat).
      const clk = must(sim.world.get(Clock));
      sim.world.set(Clock, { tick: clk.tick + 1 });

      // Second kill at exactly T + 180 must extend streak to 2.
      onKill(sim, 1, false, false);
      expect(runState(sim).streak).toBe(2);
    });

    it('resets streak to 1 when the second kill occurs at T + 181 steps', () => {
      const sim = refSim(7);
      onKill(sim, 1, false, false);
      ratingStep(sim);

      // Advance 180 full steps (ticks T+1 .. T+180) with no kill.
      run(sim, actions(), RATING.streakWindow);
      expect(runState(sim).streak).toBe(0);

      const clk = must(sim.world.get(Clock));
      sim.world.set(Clock, { tick: clk.tick + 1 });
      onKill(sim, 1, false, false);
      expect(runState(sim).streak).toBe(1);
    });
  });

  describe('8. NaN and Infinity guards in grantXp, addCompliance, and addFriction', () => {
    it('ignores NaN and non-finite inputs without corrupting Run state', () => {
      const sim = refSim(7);
      addCompliance(sim, 10, 'test');
      addFriction(sim, 12, 'test');
      grantXp(sim, 25);

      const before = { ...runState(sim) };

      expect(grantXp(sim, Number.NaN)).toBe(false);
      expect(grantXp(sim, Number.POSITIVE_INFINITY)).toBe(false);
      expect(grantXp(sim, Number.NEGATIVE_INFINITY)).toBe(false);

      addCompliance(sim, Number.NaN, 'nan');
      addCompliance(sim, Number.POSITIVE_INFINITY, 'inf');
      addCompliance(sim, Number.NEGATIVE_INFINITY, '-inf');

      addFriction(sim, Number.NaN, 'nan');
      addFriction(sim, Number.POSITIVE_INFINITY, 'inf');
      addFriction(sim, Number.NEGATIVE_INFINITY, '-inf');

      const after = runState(sim);
      expect(after.xp).toBe(before.xp);
      expect(after.level).toBe(before.level);
      expect(after.compliance).toBe(before.compliance);
      expect(after.friction).toBe(before.friction);
    });
  });
});
