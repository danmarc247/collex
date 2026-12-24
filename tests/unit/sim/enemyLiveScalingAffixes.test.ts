import { getStore } from 'koota';
import { describe, expect, test, vi } from 'vitest';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_IDS,
  ENEMY_AFFIX_POOL,
} from '../../../src/sim/enemies/enemyAffixes';
import { computeLevelDeltaCombatModifiers } from '../../../src/sim/enemies/enemyLevelScaling';
import { step } from '../../../src/sim/step';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import { damageEnemy, enemyMaxHp, killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { getEnemyLiveState, initializeLiveEnemies } from '../../../src/sim/systems/enemies';
import { killXp } from '../../../src/sim/systems/rating';
import { Drop, Enemy, Health, Position, Run, Velocity } from '../../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, refSim, run, runState, spawn } from './helpers';

function setPlayerLevel(sim: ReturnType<typeof makeSim>, level: number, xp = 0): void {
  const r = runState(sim);
  sim.world.set(Run, { ...r, level, xp });
}

describe('Live enemy scaling, affixes, locomotion/roaming, and boss drops', () => {
  test('campaign spawns assign frozen -2..+2 levels for regular/rare and playerLevel+3 for Bosses', () => {
    const sim = makeSim({ seed: 11, scene: 'foundry' });
    setPlayerLevel(sim, 10);
    step(sim, actions());

    const enemies = sim.world.query(Enemy);
    expect(enemies.length).toBeGreaterThan(0);

    const regularLevels: number[] = [];
    const bossLevels: number[] = [];

    for (const e of enemies) {
      const E = must(e.get(Enemy));
      const live = getEnemyLiveState(sim.world, e);
      expect(live).toBeDefined();
      if (!live) continue;
      expect(live.frozenAtSpawn).toBe(true);
      expect(E.level).toBe(live.spawnLevel);

      if (E.kind === 'understudy') {
        bossLevels.push(live.spawnLevel);
        expect(live.spawnLevel).toBe(13);
        expect(live.affixes).toEqual([]);
      } else {
        regularLevels.push(live.spawnLevel);
        expect(live.spawnLevel).toBeGreaterThanOrEqual(8);
        expect(live.spawnLevel).toBeLessThanOrEqual(12);
      }
    }

    expect(bossLevels.length).toBeGreaterThan(0);
    expect(new Set(regularLevels).size).toBeGreaterThan(1);

    // Mid-zone player level-up never mutates frozen spawnLevel.
    const snapshotLevels = enemies.map((e) => ({
      e,
      level: must(e.get(Enemy)).level,
      spawnLevel: must(getEnemyLiveState(sim.world, e)).spawnLevel,
    }));
    setPlayerLevel(sim, 15);
    run(sim, actions(), 5);
    for (const row of snapshotLevels) {
      if (!sim.world.has(row.e) || !row.e.has(Enemy)) continue;
      expect(must(row.e.get(Enemy)).level).toBe(row.level);
      expect(must(getEnemyLiveState(sim.world, row.e)).spawnLevel).toBe(row.spawnLevel);
    }
  });

  test('campaign 12-affix progression respects rare Lv 10/20/30 schedule, Boss 0 affixes, and anti-clumping', () => {
    // Lv 5: rares get 0 affixes, boss gets 0 affixes.
    const lowSim = refSim(21);
    setPlayerLevel(lowSim, 5);
    const lowRare = spawn(lowSim, 'enforcer', 4, 4, { elite: true });
    const lowBoss = spawn(lowSim, 'understudy', 18, 18, { elite: true });
    step(lowSim, actions());
    expect(getEnemyLiveState(lowSim.world, lowRare)?.affixes).toEqual([]);
    expect(getEnemyLiveState(lowSim.world, lowBoss)?.affixes).toEqual([]);

    // Lv 12: rares get 1 affix, boss still gets 0 affixes.
    const midSim = refSim(22);
    setPlayerLevel(midSim, 12);
    const midRare = spawn(midSim, 'enforcer', 4, 4, { elite: true });
    const midBoss = spawn(midSim, 'understudy', 18, 18, { elite: true });
    step(midSim, actions());
    expect(getEnemyLiveState(midSim.world, midRare)?.affixes).toHaveLength(1);
    expect(getEnemyLiveState(midSim.world, midBoss)?.affixes).toEqual([]);

    // Lv 32: rares get 2..3 affixes, boss still gets 0 affixes; all ids come from 12-affix pool.
    const highSim = refSim(23);
    setPlayerLevel(highSim, 32);
    const highBoss = spawn(highSim, 'understudy', 20, 20, { elite: true });
    const highRares = Array.from({ length: 8 }, (_, i) =>
      spawn(highSim, 'enforcer', 2 + i * 2.5, 4, { elite: true }),
    );
    step(highSim, actions());
    expect(getEnemyLiveState(highSim.world, highBoss)?.affixes).toEqual([]);
    const observed = new Set<string>();
    for (const r of highRares) {
      const live = must(getEnemyLiveState(highSim.world, r));
      if (!live.strippedByAntiClump) {
        expect(live.affixes.length).toBeGreaterThanOrEqual(2);
        expect(live.affixes.length).toBeLessThanOrEqual(3);
        for (const id of live.affixes) {
          expect(ENEMY_AFFIX_IDS).toContain(id);
          observed.add(id);
        }
      }
    }
    expect(observed.size).toBeGreaterThanOrEqual(4);

    // Spatial anti-clumping on tightly packed commons + rares at Lv 35.
    const clumpSim = refSim(33);
    setPlayerLevel(clumpSim, 35);
    const rares = [
      spawn(clumpSim, 'enforcer', 10, 10, { elite: true }),
      spawn(clumpSim, 'enforcer', 11, 10, { elite: true }),
      spawn(clumpSim, 'enforcer', 12, 10, { elite: true }),
    ];
    const commons = Array.from({ length: 30 }, (_, i) =>
      spawn(clumpSim, 'standin', 10 + (i % 6) * 0.5, 10 + Math.floor(i / 6) * 0.5, { elite: false }),
    );
    initializeLiveEnemies(clumpSim);

    const affixed = [...rares, ...commons].filter(
      (e) => (getEnemyLiveState(clumpSim.world, e)?.affixes.length ?? 0) > 0,
    );
    const affixedCommons = affixed.filter((e) => !must(e.get(Enemy)).elite);

    // Every affixed common pair respects >= 8.0 m separation.
    for (let i = 0; i < affixedCommons.length; i++) {
      for (let j = i + 1; j < affixedCommons.length; j++) {
        const a = must(affixedCommons[i]?.get(Position));
        const b = must(affixedCommons[j]?.get(Position));
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(
          CAMPAIGN_AFFIX_MIN_SEPARATION_M - 1e-6,
        );
      }
    }

    // No 10.0 m neighborhood exceeds 2 affixed enemies.
    for (const anchor of affixed) {
      const ap = must(anchor.get(Position));
      const inRadius = affixed.filter((other) => {
        const bp = must(other.get(Position));
        return Math.hypot(ap.x - bp.x, ap.z - bp.z) <= CAMPAIGN_AFFIX_CLUSTER_RADIUS_M + 1e-6;
      });
      expect(inRadius.length).toBeLessThanOrEqual(CAMPAIGN_AFFIX_MAX_PER_CLUSTER);
    }
  });

  test('live combat applies level-delta damageTakenMult and xpMult, and updates dynamically on player level-up', () => {
    // Same-seed comparison with player at Lv 10 vs a Boss frozen at spawnLevel 13 (+3 delta).
    const sim = refSim(7);
    setPlayerLevel(sim, 10, 0);
    const boss = spawn(sim, 'understudy', 12, 16, { elite: true });
    const lowStandin = spawn(sim, 'standin', 6, 6, { elite: false });
    step(sim, actions());

    const bossLive = must(getEnemyLiveState(sim.world, boss));
    expect(bossLive.spawnLevel).toBe(13);

    // Force deterministic non-crit hit on boss at player Lv 10 (delta = +3 -> 0.8x damageTakenMult).
    const armorBoss = 6; // ENEMY_STATS.understudy.armor
    const rawHit = 100;
    const expectedAt10 =
      Math.round((rawHit - armorBoss) * computeLevelDeltaCombatModifiers(13, 10).damageTakenMult * 10) / 10;
    const dealtAt10 = damageEnemy(sim, boss, rawHit, {
      crit: false,
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    expect(dealtAt10).toBeCloseTo(expectedAt10, 5);
    expect(dealtAt10).toBeCloseTo((100 - 6) * 0.8, 1);

    // Player levels up to 13 mid-zone: boss remains frozen at 13 -> delta shifts to 0 -> 1.0x damageTakenMult.
    setPlayerLevel(sim, 13, 0);
    const expectedAt13 =
      Math.round((rawHit - armorBoss) * computeLevelDeltaCombatModifiers(13, 13).damageTakenMult * 10) / 10;
    const dealtAt13 = damageEnemy(sim, boss, rawHit, {
      crit: false,
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    expect(dealtAt13).toBeCloseTo(expectedAt13, 5);
    expect(dealtAt13).toBeGreaterThan(dealtAt10);

    // Lower-level standin (frozen at 8..11 while player is now 13) takes > 100% damage and gives reduced XP.
    const lowLive = must(getEnemyLiveState(sim.world, lowStandin));
    const lowMods = computeLevelDeltaCombatModifiers(lowLive.spawnLevel, 13);
    expect(lowMods.delta).toBeLessThan(0);
    expect(lowMods.damageTakenMult).toBeGreaterThan(1);
    expect(lowMods.xpMult).toBeLessThan(1);

    const lowDealt = damageEnemy(sim, lowStandin, 50, {
      crit: false,
      dirX: 0,
      dirZ: 1,
      knockback: 0,
      stagger: 0,
    });
    expect(lowDealt).toBeCloseTo(Math.round(50 * lowMods.damageTakenMult * 10) / 10, 5);

    // Verify kill XP scaling for lower-level enemy vs +3 Boss.
    const xpSimLow = refSim(15);
    setPlayerLevel(xpSimLow, 15, 0);
    const mob = spawn(xpSimLow, 'standin', 14, 14, { elite: false });
    initializeLiveEnemies(xpSimLow);
    const mobLvl = must(getEnemyLiveState(xpSimLow.world, mob)).spawnLevel;
    setPlayerLevel(xpSimLow, 20, 0); // mob is now -5..-3 below player
    const mobMods = computeLevelDeltaCombatModifiers(mobLvl, 20);
    const expectedMobXp = killXp(mobLvl, false, false) * mobMods.xpMult;
    killEnemy(xpSimLow, mob, false);
    expect(runState(xpSimLow).xp).toBe(expectedMobXp);

    const xpSimBoss = refSim(16);
    setPlayerLevel(xpSimBoss, 15, 0);
    const bossForXp = spawn(xpSimBoss, 'understudy', 14, 14, { elite: true });
    initializeLiveEnemies(xpSimBoss);
    const bossMods = computeLevelDeltaCombatModifiers(18, 15);
    expect(bossMods.xpMult).toBe(1.45);
    const expectedBossXp = killXp(18, true, true) * 1.45;
    // Give huge xpNext via high level so xp doesn't wrap into a level-up before assertion.
    const rBoss = runState(xpSimBoss);
    xpSimBoss.world.set(Run, { ...rBoss, xp: 0, xpNext: 100_000 });
    killEnemy(xpSimBoss, bossForXp, false);
    expect(runState(xpSimBoss).xp).toBe(expectedBossXp);
  });

  test('boss death passes boss tier weights while strictly respecting character-level rarity cap (Collex-453)', () => {
    // At character level 1, boss spawns at Lv 4, yet dropped item tiers are strictly capped to Tier 1 Common.
    const lv1Sim = refSim(7);
    setPlayerLevel(lv1Sim, 1);
    const rLv1 = runState(lv1Sim);
    lv1Sim.world.set(Run, { ...rLv1, xpNext: 1_000_000 });
    for (let i = 0; i < 40; i++) {
      const b = spawnEnemy(lv1Sim, 'understudy', 12, 16, { pack: i + 1, elite: true, level: 1 });
      initializeLiveEnemies(lv1Sim);
      expect(must(b.get(Enemy)).level).toBe(4);
      killEnemy(lv1Sim, b, false);
    }
    const lv1Items = lv1Sim.world
      .query(Drop)
      .map((d) => must(d.get(Drop)).item)
      .filter((it): it is NonNullable<typeof it> => it !== null);
    expect(lv1Items.length).toBe(40);
    for (const item of lv1Items) {
      expect(item.tier).toBe(1);
      expect(item.level).toBe(4);
    }

    // At character level 25, boss kills use boss tier weights (higher Tier >= 3 rate than regular mob).
    const bossSim = refSim(42);
    setPlayerLevel(bossSim, 25);
    const rB = runState(bossSim);
    bossSim.world.set(Run, { ...rB, xpNext: 1_000_000 });
    for (let i = 0; i < 400; i++) {
      const b = spawnEnemy(bossSim, 'understudy', 12, 16, { pack: i + 1, elite: true, level: 1 });
      initializeLiveEnemies(bossSim);
      killEnemy(bossSim, b, false);
    }
    const bossItems = bossSim.world
      .query(Drop)
      .map((d) => must(d.get(Drop)).item)
      .filter((it): it is NonNullable<typeof it> => it !== null);
    const bossHighTierShare = bossItems.filter((it) => it.tier >= 3).length / bossItems.length;
    const bossNonCommonShare = bossItems.filter((it) => it.tier >= 2).length / bossItems.length;

    const mobSim = refSim(42);
    setPlayerLevel(mobSim, 25);
    const rM = runState(mobSim);
    mobSim.world.set(Run, { ...rM, xpNext: 1_000_000 });
    for (let i = 0; i < 3000; i++) {
      const m = spawnEnemy(mobSim, 'standin', 12, 16, { pack: i + 1, elite: false, level: 1 });
      initializeLiveEnemies(mobSim);
      killEnemy(mobSim, m, false);
    }
    const mobItems = mobSim.world
      .query(Drop)
      .map((d) => must(d.get(Drop)).item)
      .filter((it): it is NonNullable<typeof it> => it !== null);
    const mobHighTierShare = mobItems.filter((it) => it.tier >= 3).length / mobItems.length;
    const mobNonCommonShare = mobItems.filter((it) => it.tier >= 2).length / mobItems.length;

    expect(bossNonCommonShare).toBeGreaterThan(mobNonCommonShare * 1.4);
    expect(bossHighTierShare).toBeGreaterThan(mobHighTierShare * 1.4);
  });

  test('affixed enemies apply HP/armor/ailment effects and move with logarithmic inertia and roaming', () => {
    // 1. Verify affixed enemy HP, armor, and ailment buildup on hit.
    const sim = refSim(101);
    setPlayerLevel(sim, 35);
    // Spawn candidates with distinct entity ids far apart so anti-clumping doesn't strip them.
    const cands = Array.from({ length: 12 }, (_, i) =>
      spawn(sim, 'standin', 3 + (i % 4) * 12, 3 + Math.floor(i / 4) * 12, { elite: true, awake: true }),
    );
    initializeLiveEnemies(sim);
    const targetEnemy =
      cands.find((c) =>
        getEnemyLiveState(sim.world, c)?.affixes.some((id) => ENEMY_AFFIX_POOL[id].ailment !== undefined),
      ) ?? null;
    for (const c of cands) {
      if (c !== targetEnemy) c.destroy();
    }
    expect(targetEnemy).not.toBeNull();
    if (targetEnemy) {
      targetEnemy.set(Position, { x: 12, z: 13.1 });
      const E = must(targetEnemy.get(Enemy));
      const live = must(getEnemyLiveState(sim.world, targetEnemy));
      const expectedMax = Math.max(
        1,
        Math.round(enemyMaxHp(E.kind, E.level, E.elite) * live.baseHpMult * live.affixHpMult),
      );
      expect(must(targetEnemy.get(Health)).max).toBe(expectedMax);

      // Stand still in melee range so the affixed enemy strikes the player and applies ailment buildup.
      placePlayer(sim, 12, 14.1);
      run(sim, actions(), 45);
      const ailments = getAilmentState(sim);
      const totalBuildup =
        ailments.burn.buildup +
        ailments.poison.buildup +
        ailments.shock.buildup +
        (ailments.burn.active ? 100 : 0) +
        (ailments.poison.active ? 100 : 0) +
        (ailments.shock.active ? 100 : 0);
      expect(totalBuildup).toBeGreaterThan(0);
    }

    // 2. Verify concave logarithmic acceleration ramp on awake enemy locomotion.
    const locoSim = refSim(7);
    placePlayer(locoSim, 21, 12);
    const runner = spawn(locoSim, 'runner', 3, 12, { awake: true });
    const speeds: number[] = [];
    for (let i = 0; i < 15; i++) {
      step(locoSim, actions());
      const v = must(runner.get(Velocity));
      speeds.push(Math.hypot(v.x, v.z));
    }
    expect(speeds[0]).toBeGreaterThan(0);
    expect(speeds[0]).toBeLessThan(2.0);
    for (let i = 1; i < 8; i++) {
      expect(speeds[i]).toBeGreaterThan(speeds[i - 1] ?? 0);
    }

    // 3. Verify sleeping campaign enemies run roaming behaviors while respecting entry safe buffer.
    const roamSim = makeSim({ seed: 7, scene: 'tenement' });
    const start = roamSim.level.start;
    run(roamSim, actions(), 30);
    for (const e of roamSim.world.query(Enemy, Position)) {
      const p = must(e.get(Position));
      expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeGreaterThanOrEqual(8.0);
    }
  });
});

test('affix clustering reads existing positions only on spawn and uses their current location', () => {
  const sim = refSim(23);
  setPlayerLevel(sim, 30);
  const a = spawn(sim, 'enforcer', 4, 4, { elite: true });
  const b = spawn(sim, 'enforcer', 7, 4, { elite: true });
  initializeLiveEnemies(sim);
  const first = must(getEnemyLiveState(sim.world, a));
  const second = must(getEnemyLiveState(sim.world, b));
  expect(first.affixes.length).toBeGreaterThan(0);
  expect(second.affixes.length).toBeGreaterThan(0);
  // Count actual column reads, including those which avoid copying a Position trait.
  const positions = getStore(sim.world, Position);
  const x = positions.x;
  const read = vi.fn(Reflect.get);
  positions.x = new Proxy<number[]>(x, { get: read });
  try {
    for (let i = 0; i < 60; i++) initializeLiveEnemies(sim, false);
    expect(read).not.toHaveBeenCalled();
    a.set(Position, { x: 16, z: 16 });
    b.set(Position, { x: 19, z: 16 });
    const newcomer = spawn(sim, 'enforcer', 17, 16, { elite: true });
    read.mockClear();
    initializeLiveEnemies(sim, false);
    expect(read).toHaveBeenCalledTimes(3);
    expect(getEnemyLiveState(sim.world, newcomer)?.strippedByAntiClump).toBe(true);
  } finally {
    positions.x = x;
  }
});

test('batch initialization preserves existing enemy fields, health shares and recycled rows', () => {
  const sim = refSim();
  setPlayerLevel(sim, 12);
  const old = spawn(sim, 'runner', 12, 14);
  old.destroy();
  const first = spawn(sim, 'heretic', 10, 11, { awake: true, elite: true, pack: 42 });
  const second = spawn(sim, 'drone', 8, 10);
  first.set(Health, { hp: 3, max: 10 });
  second.set(Health, { hp: 0, max: 10 });
  const before = must(first.get(Enemy));
  initializeLiveEnemies(sim);
  const live = must(getEnemyLiveState(sim.world, first));
  expect(first.get(Enemy)).toEqual({ ...before, level: live.spawnLevel });
  const health = must(first.get(Health));
  expect(health.hp).toBe(Math.round(health.max * 0.3));
  expect(second.get(Health)?.hp).toBe(0);
  expect(getEnemyLiveState(sim.world, old)).toBeUndefined();
});
