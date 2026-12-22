import { afterEach, describe, expect, it } from 'vitest';
import {
  createSector1EnemySim,
  damageEnemy,
  destroySector1EnemySim,
  type Sector1EnemyEvent,
  type Sector1EnemySim,
  snapshot,
  spawnEnemy,
  step,
  stepMany,
} from '../../../src/sim/enemies/enemySystem';
import {
  AFFIX_DEFS,
  AFFIX_IDS,
  ELITE_STAT_MULTIPLIERS,
  ENEMY_ROSTER,
  ENEMY_STAT_BOUNDS,
  resolveAffix,
  SECTOR1_ENEMY_KINDS,
} from '../../../src/sim/enemies/roster';

const liveSims: Sector1EnemySim[] = [];

function makeSim(options: Parameters<typeof createSector1EnemySim>[0] = {}): Sector1EnemySim {
  const sim = createSector1EnemySim(options);
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) {
    destroySector1EnemySim(sim);
  }
});

describe('Sector 01 Enemy Roster & Affixes', () => {
  it('defines five common Sector 01 enemy types with valid bounded stats', () => {
    expect(SECTOR1_ENEMY_KINDS).toEqual(['standin', 'runner', 'drone', 'enforcer', 'heretic']);

    for (const kind of SECTOR1_ENEMY_KINDS) {
      const def = ENEMY_ROSTER[kind];
      expect(def.id).toBe(kind);
      expect(def.hp).toBeGreaterThan(0);
      expect(def.speed).toBeGreaterThan(0);
      expect(def.damage).toBeGreaterThan(0);
      expect(def.attackRange).toBeGreaterThan(0);
      expect(def.attackCooldown).toBeGreaterThan(0);
      expect(def.aggroRadius).toBeGreaterThan(0);
      expect(def.telegraphSteps).toBeGreaterThan(0);
      expect(def.radius).toBeGreaterThan(0);

      expect(def.hp).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minHp);
      expect(def.hp).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxHp);
      expect(def.speed).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minSpeed);
      expect(def.speed).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxSpeed);
      expect(def.damage).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minDamage);
      expect(def.damage).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxDamage);
      expect(def.attackRange).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minRange);
      expect(def.attackRange).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxRange);
      expect(def.attackCooldown).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minCooldown);
      expect(def.attackCooldown).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxCooldown);
      expect(def.aggroRadius).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minAggroRadius);
      expect(def.aggroRadius).toBeLessThanOrEqual(ENEMY_STAT_BOUNDS.maxAggroRadius);

      if (def.role === 'ranged') {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minRangedTelegraphSteps);
      } else {
        expect(def.telegraphSteps).toBeGreaterThanOrEqual(ENEMY_STAT_BOUNDS.minTelegraphSteps);
      }
    }
  });

  it('defines rare/elite affixes with expected multipliers and metadata', () => {
    expect(AFFIX_IDS).toContain('thermal_slag');
    expect(AFFIX_IDS).toContain('arc_conductor');
    expect(AFFIX_IDS).toContain('armored_bulwark');
    expect(AFFIX_IDS).toContain('volatile_sump');

    for (const id of AFFIX_IDS) {
      const affix = AFFIX_DEFS[id];
      expect(affix.hpMult).toBe(ELITE_STAT_MULTIPLIERS.hp);
      expect(affix.damageMult).toBe(ELITE_STAT_MULTIPLIERS.damage);
      expect(affix.radiusMult).toBe(ELITE_STAT_MULTIPLIERS.radius);
      expect(affix.rimColor.length).toBeGreaterThan(0);
      expect(affix.icon.length).toBeGreaterThan(0);
      expect(affix.lootTierBonus).toBeGreaterThan(0);
      expect(affix.scripBonus).toBeGreaterThan(0);
    }

    expect(resolveAffix('Thermal Slag')?.id).toBe('thermal_slag');
    expect(resolveAffix('Arc-Charged')?.id).toBe('arc_conductor');
    expect(resolveAffix('Armored Carapace')?.id).toBe('armored_bulwark');
    expect(resolveAffix('volatile_sump')?.name).toBe('Volatile Sump');
  });

  it('standin enemy executes melee pursuit and attack loop from distance 15', () => {
    const sim = makeSim({ seed: 7, player: { x: 0, z: 0, hp: 100 } });
    spawnEnemy(sim, { kind: 'standin', x: 15, z: 0, awake: true });
    const attackRange = ENEMY_ROSTER.standin.attackRange;

    let enteredRange = false;
    for (let i = 0; i < 400; i++) {
      step(sim);
      const snap = snapshot(sim);
      const enemy = snap.enemies[0];
      expect(enemy).toBeDefined();
      if (!enemy) break;
      const dist = Math.hypot(enemy.x - snap.player.x, enemy.z - snap.player.z);
      if (dist <= attackRange) {
        enteredRange = true;
        expect(enemy.vx).toBe(0);
        expect(enemy.vz).toBe(0);
        expect(enemy.state).toBe('windup');
        expect(enemy.telegraphing).toBe(true);
        break;
      }
    }
    expect(enteredRange).toBe(true);

    // Finish windup -> first melee attack event
    const windupEvents: Sector1EnemyEvent[] = [];
    for (let i = 0; i < ENEMY_ROSTER.standin.telegraphSteps + 2; i++) {
      step(sim);
      windupEvents.push(...sim.events);
    }
    const firstMelee = windupEvents.filter((ev) => ev.type === 'melee_attack');
    expect(firstMelee).toHaveLength(1);
    expect(firstMelee[0]).toMatchObject({
      type: 'melee_attack',
      kind: 'standin',
      hitPlayer: true,
      damage: ENEMY_ROSTER.standin.damage,
    });

    // Wait through attackCooldown + second windup -> second melee attack event
    const loopEvents = stepMany(
      sim,
      ENEMY_ROSTER.standin.attackCooldown + ENEMY_ROSTER.standin.telegraphSteps + 2,
    );
    const secondMelee = loopEvents.filter((ev) => ev.type === 'melee_attack');
    expect(secondMelee.length).toBeGreaterThanOrEqual(1);
  });

  it('spawns elite enemy with Thermal Slag 2.6x HP, 1.4x damage, 1.2x radius, and metadata', () => {
    const sim = makeSim({ seed: 11, player: { x: 0, z: 0 } });
    const base = ENEMY_ROSTER.standin;
    spawnEnemy(sim, { kind: 'standin', x: 5, z: 0, elite: true, affix: 'Thermal Slag' });

    const snap = snapshot(sim);
    expect(snap.enemies).toHaveLength(1);
    const elite = snap.enemies[0];
    expect(elite).toBeDefined();
    if (!elite) return;

    expect(elite.elite).toBe(true);
    expect(elite.hp).toBe(2.6 * base.hp);
    expect(elite.maxHp).toBe(2.6 * base.hp);
    expect(elite.damage).toBe(1.4 * base.damage);
    expect(elite.radius).toBe(1.2 * base.radius);
    expect(elite.affix).toBe('Thermal Slag');
    expect(elite.affixId).toBe('thermal_slag');
    expect(elite.rimColor).toBe(AFFIX_DEFS.thermal_slag.rimColor);
    expect(elite.icon).toBe(AFFIX_DEFS.thermal_slag.icon);
    expect(elite.lootTierBonus).toBeGreaterThan(0);
    expect(elite.scripBonus).toBeGreaterThan(0);
  });

  it('Thermal Slag elite applies thermal burn buildup on proximity and hit scaled by elite multiplier', () => {
    const sim = makeSim({ seed: 19, player: { x: 0, z: 0, hp: 200 } });
    spawnEnemy(sim, { kind: 'standin', x: 1.4, z: 0, elite: true, affix: 'Thermal Slag', awake: true });
    const slag = AFFIX_DEFS.thermal_slag;
    const expectedProximityPerStep = (slag.ailment?.proximityBuildupPerStep ?? 0) * slag.damageMult;
    const expectedHitBuildup = (slag.ailment?.hitBuildup ?? 0) * slag.damageMult;

    // Step once while in proximity (before melee windup finishes)
    step(sim);
    const afterOneStep = snapshot(sim);
    expect(afterOneStep.player.ailments.thermalBurn).toBeCloseTo(expectedProximityPerStep, 6);
    expect(sim.events.some((ev) => ev.type === 'ailment_buildup' && ev.trigger === 'proximity')).toBe(true);

    // Step through full melee windup so elite lands a melee hit
    const events = stepMany(sim, ENEMY_ROSTER.standin.telegraphSteps);
    const hitAilment = events.find((ev) => ev.type === 'ailment_buildup' && ev.trigger === 'hit');
    expect(hitAilment).toBeDefined();
    if (hitAilment && hitAilment.type === 'ailment_buildup') {
      expect(hitAilment.ailment).toBe('thermal_burn');
      expect(hitAilment.amount).toBeCloseTo(expectedHitBuildup, 6);
    }

    const totalSteps = 1 + ENEMY_ROSTER.standin.telegraphSteps;
    const expectedTotal = expectedProximityPerStep * totalSteps + expectedHitBuildup;
    expect(snapshot(sim).player.ailments.thermalBurn).toBeCloseTo(expectedTotal, 5);
  });

  it('propagates aggro across dormant squad members within one fixed step on proximity', () => {
    const sim = makeSim({ seed: 23, player: { x: 0, z: 0 } });
    // standin is within aggroRadius (9), while runner (12) and drone (13.15) are outside player's direct aggroRadius
    spawnEnemy(sim, { kind: 'standin', x: 8, z: 0, squadId: 1 });
    spawnEnemy(sim, { kind: 'runner', x: 12, z: 0, squadId: 1 });
    spawnEnemy(sim, { kind: 'drone', x: 13, z: 2, squadId: 1 });
    // Distant enemy well outside aggroRadius must stay idle
    spawnEnemy(sim, { kind: 'standin', x: 40, z: 0, squadId: 2 });

    const before = snapshot(sim);
    expect(before.enemies.every((e) => e.state === 'idle')).toBe(true);

    step(sim);

    const after = snapshot(sim);
    expect(after.enemies[0]?.state).toBe('pursuing');
    expect(after.enemies[1]?.state).toBe('pursuing');
    expect(after.enemies[2]?.state).toBe('pursuing');
    expect(after.enemies[3]?.state).toBe('idle');
  });

  it('propagates aggro across dormant squad members within one fixed step on damage', () => {
    const sim = makeSim({ seed: 29, player: { x: 0, z: 0 } });
    const standin = spawnEnemy(sim, { kind: 'standin', x: 20, z: 0, squadId: 3 });
    spawnEnemy(sim, { kind: 'runner', x: 23, z: 0, squadId: 3 });
    spawnEnemy(sim, { kind: 'drone', x: 24, z: 2, squadId: 3 });

    damageEnemy(sim, standin, 5);
    step(sim);

    const after = snapshot(sim);
    expect(after.enemies).toHaveLength(3);
    for (const enemy of after.enemies) {
      expect(enemy.state).toBe('pursuing');
      expect(enemy.awake).toBe(true);
    }
  });

  it('ranged heretic telegraphs for at least 30 fixed steps before spawning projectile or dealing damage', () => {
    const sim = makeSim({ seed: 31, player: { x: 0, z: 0, hp: 100 } });
    spawnEnemy(sim, { kind: 'heretic', x: 10, z: 0, awake: true });

    let telegraphStepsObserved = 0;
    let projectileSpawnedStep = -1;

    for (let s = 1; s <= 50; s++) {
      step(sim);
      const snap = snapshot(sim);
      const heretic = snap.enemies[0];
      expect(heretic).toBeDefined();
      if (!heretic) break;

      if (snap.projectiles.length === 0) {
        if (heretic.telegraphing) {
          telegraphStepsObserved += 1;
        }
        expect(snap.player.hp).toBe(100);
      } else if (projectileSpawnedStep === -1) {
        projectileSpawnedStep = s;
        expect(heretic.telegraphing).toBe(false);
        break;
      }
    }

    expect(telegraphStepsObserved).toBeGreaterThanOrEqual(30);
    expect(projectileSpawnedStep).toBeGreaterThan(30);

    // Advance until projectile travels 10m to hit player
    const travelEvents = stepMany(sim, 90);
    expect(travelEvents.some((ev) => ev.type === 'player_hit')).toBe(true);
    expect(snapshot(sim).player.hp).toBe(100 - ENEMY_ROSTER.heretic.damage);
  });

  it('is strictly deterministic for identical seeds and supports affix mechanics', () => {
    const runScenario = () => {
      const sim = makeSim({ seed: 42, player: { x: 0, z: 0, hp: 200 } });
      const commander = spawnEnemy(sim, {
        kind: 'enforcer',
        x: 7,
        z: 0,
        squadId: 1,
        elite: true,
        affix: 'Pack Commander',
      });
      const ally = spawnEnemy(sim, { kind: 'standin', x: 9, z: 0, squadId: 1 });
      const volatile = spawnEnemy(sim, {
        kind: 'runner',
        x: 2,
        z: 0,
        elite: true,
        affix: 'volatile_sump',
        awake: true,
      });

      stepMany(sim, 20);
      damageEnemy(sim, volatile, 500);
      damageEnemy(sim, commander, 20);
      stepMany(sim, 25);

      const snap = snapshot(sim);
      return { snap, allyId: ally as number };
    };

    const runA = runScenario();
    const runB = runScenario();
    expect(runA.snap).toEqual(runB.snap);
    expect(runA.snap.player.hp).toBeLessThan(200);
    expect(runA.snap.enemies.some((e) => e.state === 'dead' && e.affix === 'Volatile Sump')).toBe(true);
  });
});
