import { describe, expect, test } from 'vitest';
import { TIERS } from '../../../src/sim/items/tuning';
import { createRng } from '../../../src/sim/rng';
import {
  advanceEndlessRun,
  aggregateMutatorModifiers,
  buildEndlessFloorProfile,
  computeElectricalBuildup,
  computeElitePackCount,
  computeEndlessDepthScaling,
  computeEndlessDropCurve,
  computeThermalBurnBuildup,
  computeVisibilityRadius,
  createEndlessRunSession,
  createEndlessStacksState,
  ENDLESS_MAX_DEPTH,
  ENDLESS_MUTATOR_CATALOG,
  ENDLESS_MUTATOR_IDS,
  ENDLESS_T6_HIGH_DEPTH,
  ENDLESS_T6_MIN_DEPTH,
  EndlessStacksSchema,
  isTier6ParadoxEligible,
  migrateEndlessStacksState,
  mutatorCountForDepth,
  normalizeEndlessDepth,
  parseEndlessStacksState,
  recordEndlessClear,
  recordEndlessDepthReached,
  rollEndlessDropTier,
  rollEndlessMutators,
  rollEndlessSectorRewards,
  serializeEndlessStacksState,
} from '../../../src/sim/systems/endlessStacks';

describe('Endless Stacks depth progression and deterministic scaling', () => {
  test('normalizes invalid and out-of-range depths to >= 1', () => {
    expect(normalizeEndlessDepth(0)).toBe(1);
    expect(normalizeEndlessDepth(-12)).toBe(1);
    expect(normalizeEndlessDepth(Number.NaN)).toBe(1);
    expect(normalizeEndlessDepth(Number.NEGATIVE_INFINITY)).toBe(1);
    expect(normalizeEndlessDepth(3.9)).toBe(3);
    expect(normalizeEndlessDepth(Number.POSITIVE_INFINITY)).toBe(ENDLESS_MAX_DEPTH);
    expect(normalizeEndlessDepth(ENDLESS_MAX_DEPTH + 500)).toBe(ENDLESS_MAX_DEPTH);
  });

  test('advancing depth from seed 42 depth 1 to depth 2 scales enemy HP and damage deterministically', () => {
    const persistence0 = createEndlessStacksState();
    const runA = createEndlessRunSession(42, { startDepth: 1, friction: 25 });
    const runB = createEndlessRunSession(42, { startDepth: 1, friction: 25 });

    expect(runA.currentDepth).toBe(1);
    expect(runA.activeFloor.scaling).toEqual(runB.activeFloor.scaling);
    expect(runA.activeFloor.combined).toEqual(runB.activeFloor.combined);

    const nextA = advanceEndlessRun(runA, 1800, persistence0);
    const nextB = advanceEndlessRun(runB, 1800, persistence0);

    expect(nextA.clearedDepth).toBe(1);
    expect(nextA.nextDepth).toBe(2);
    expect(nextA.session.currentDepth).toBe(2);
    expect(nextA.session.clearedDepths).toEqual([1]);

    // Depth 2 increases scaling over Depth 1 and matches identically across runs with seed 42.
    expect(nextA.session.activeFloor.scaling.enemyHpMult).toBeGreaterThan(
      runA.activeFloor.scaling.enemyHpMult,
    );
    expect(nextA.session.activeFloor.scaling.enemyDamageMult).toBeGreaterThan(
      runA.activeFloor.scaling.enemyDamageMult,
    );
    expect(nextA.session.activeFloor.scaling).toEqual(nextB.session.activeFloor.scaling);
    expect(nextA.session.activeFloor.combined).toEqual(nextB.session.activeFloor.combined);
    expect(nextA.session.activeFloor.mutatorIds).toEqual(nextB.session.activeFloor.mutatorIds);
  });

  test('depth scaling curves increase monotonically across depths 1..25', () => {
    let prev = computeEndlessDepthScaling(1);
    expect(prev.enemyHpMult).toBe(1);
    expect(prev.enemyDamageMult).toBe(1);
    expect(prev.hazardDamageMult).toBe(1);
    expect(prev.scripRewardMult).toBe(1);
    expect(prev.xpRewardMult).toBe(1);
    expect(prev.dropRateMult).toBe(1);

    for (let depth = 2; depth <= 25; depth++) {
      const cur = computeEndlessDepthScaling(depth);
      expect(cur.depth).toBe(depth);
      expect(cur.enemyLevel).toBeGreaterThanOrEqual(prev.enemyLevel);
      expect(cur.enemyHpMult).toBeGreaterThan(prev.enemyHpMult);
      expect(cur.enemyDamageMult).toBeGreaterThan(prev.enemyDamageMult);
      expect(cur.hazardDamageMult).toBeGreaterThan(prev.hazardDamageMult);
      expect(cur.scripRewardMult).toBeGreaterThan(prev.scripRewardMult);
      expect(cur.xpRewardMult).toBeGreaterThan(prev.xpRewardMult);
      expect(cur.dropRateMult).toBeGreaterThan(prev.dropRateMult);
      prev = cur;
    }
  });
});

describe('Endless Stacks seeded sector mutators', () => {
  test('rolls deterministic unique mutators per (seed, depth) and scales mutator count with depth', () => {
    expect(mutatorCountForDepth(1)).toBe(1);
    expect(mutatorCountForDepth(2)).toBe(1);
    expect(mutatorCountForDepth(3)).toBe(2);
    expect(mutatorCountForDepth(5)).toBe(2);
    expect(mutatorCountForDepth(6)).toBe(3);
    expect(mutatorCountForDepth(9)).toBe(3);
    expect(mutatorCountForDepth(10)).toBe(ENDLESS_MUTATOR_IDS.length);

    for (let depth = 1; depth <= 12; depth++) {
      const rollA = rollEndlessMutators(1337, depth);
      const rollB = rollEndlessMutators(1337, depth);
      expect(rollA).toEqual(rollB);
      const ids = rollA.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBe(mutatorCountForDepth(depth));
    }

    // Across multiple seeds at depth 1, more than one mutator appears.
    const seenAtDepth1 = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const mutators = rollEndlessMutators(seed, 1);
      for (const m of mutators) seenAtDepth1.add(m.id);
    }
    expect(seenAtDepth1.size).toBeGreaterThan(1);
  });

  test('High-Voltage Wet mutator increases electrical buildup deterministically', () => {
    const hwv = ENDLESS_MUTATOR_CATALOG.high_voltage_wet;
    const baseBuildup = 20;

    const dryNormal = computeElectricalBuildup(baseBuildup, [], false);
    const dryMutated = computeElectricalBuildup(baseBuildup, [hwv], false);
    const fluidMutated = computeElectricalBuildup(baseBuildup, [hwv], true);

    expect(dryNormal).toBe(20);
    expect(dryMutated).toBe(30);
    expect(fluidMutated).toBe(37.5);
    expect(dryMutated).toBeCloseTo(baseBuildup * hwv.modifiers.shockBuildupMult, 4);
    expect(fluidMutated).toBeCloseTo(
      baseBuildup * hwv.modifiers.shockBuildupMult * hwv.modifiers.conductiveFluidShockBonus,
      4,
    );
  });

  test('Thermal Overpressure, Double Elite Packs, and Redacted Fog apply deterministic rule modifiers', () => {
    const thermal = ENDLESS_MUTATOR_CATALOG.thermal_overpressure;
    const doubleElite = ENDLESS_MUTATOR_CATALOG.double_elite_packs;
    const fog = ENDLESS_MUTATOR_CATALOG.redacted_fog;

    expect(computeThermalBurnBuildup(16, [thermal], false)).toBe(24);
    expect(computeThermalBurnBuildup(16, [thermal], true)).toBe(32.4);
    expect(computeElitePackCount(3, [doubleElite])).toBe(6);
    expect(computeVisibilityRadius(20, [fog])).toBe(12);

    const combined = aggregateMutatorModifiers([thermal, doubleElite, fog]);
    expect(combined.scripRewardMult).toBeGreaterThan(1);
    expect(combined.paradoxWeightMult).toBeGreaterThan(1);
  });

  test('floor profile combines depth scaling and active mutators deterministically', () => {
    const profileA = buildEndlessFloorProfile(77, 6, 40);
    const profileB = buildEndlessFloorProfile(77, 6, 40);

    expect(profileA).toEqual(profileB);
    expect(profileA.mutators.length).toBe(3);
    expect(profileA.combined.enemyHpMult).toBeCloseTo(
      profileA.scaling.enemyHpMult * profileA.mutatorModifiers.enemyHpMult,
      3,
    );
    expect(profileA.combined.tier6Eligible).toBe(true);
  });
});

describe('Friction-gated Tier 6 Unredacted Paradox drop curves', () => {
  test('enforces depth >= 5 and friction > 0 gate for Tier 6 eligibility', () => {
    expect(isTier6ParadoxEligible(1, 100)).toBe(false);
    expect(isTier6ParadoxEligible(ENDLESS_T6_MIN_DEPTH - 1, 80)).toBe(false);
    expect(isTier6ParadoxEligible(ENDLESS_T6_MIN_DEPTH, 0)).toBe(false);
    expect(isTier6ParadoxEligible(25, 0)).toBe(false);
    expect(isTier6ParadoxEligible(25, -10)).toBe(false);
    expect(isTier6ParadoxEligible(Number.NaN, 50)).toBe(false);
    expect(isTier6ParadoxEligible(ENDLESS_T6_MIN_DEPTH, Number.NaN)).toBe(false);

    expect(isTier6ParadoxEligible(ENDLESS_T6_MIN_DEPTH, 1)).toBe(true);
    expect(isTier6ParadoxEligible(ENDLESS_T6_HIGH_DEPTH, 50)).toBe(true);
  });

  test('zeroes Tier 6 drop weight and never rolls Tier 6 when depth < 5 or friction <= 0', () => {
    const shallowCurve = computeEndlessDropCurve(4, 100);
    expect(shallowCurve.tier6Eligible).toBe(false);
    expect(shallowCurve.weights[6]).toBe(0);
    expect(shallowCurve.probabilities[6]).toBe(0);

    const zeroFrictionCurve = computeEndlessDropCurve(12, 0);
    expect(zeroFrictionCurve.tier6Eligible).toBe(false);
    expect(zeroFrictionCurve.weights[6]).toBe(0);
    expect(zeroFrictionCurve.probabilities[6]).toBe(0);

    const rng = createRng(901);
    for (let i = 0; i < 500; i++) {
      expect(rollEndlessDropTier(rng, 4, 100)).not.toBe(6);
      expect(rollEndlessDropTier(rng, 12, 0)).not.toBe(6);
    }
  });

  test('high depth (depth >= 10) with active friction scales Tier 6 Paradox drop curve deterministically', () => {
    const depth5 = computeEndlessDropCurve(5, 60);
    const depth10 = computeEndlessDropCurve(10, 60);
    const depth10Boss = computeEndlessDropCurve(10, 60, {
      boss: true,
      mutators: [ENDLESS_MUTATOR_CATALOG.double_elite_packs],
    });

    expect(depth5.tier6Eligible).toBe(true);
    expect(depth10.tier6Eligible).toBe(true);
    expect(depth5.weights[6]).toBeGreaterThan(0);
    expect(depth10.paradoxChance).toBeGreaterThan(depth5.paradoxChance);
    expect(depth10Boss.paradoxChance).toBeGreaterThan(depth10.paradoxChance);

    let sumProb = 0;
    for (const tier of TIERS) sumProb += depth10.probabilities[tier];
    expect(sumProb).toBeCloseTo(1, 4);

    // Deterministic sector reward rolls at depth 10 with friction > 0.
    const rewardA = rollEndlessSectorRewards(42, 10, 80);
    const rewardB = rollEndlessSectorRewards(42, 10, 80);
    expect(rewardA).toEqual(rewardB);
    expect(rewardA.tier6Eligible).toBe(true);
    expect(rewardA.redactions).toBeGreaterThanOrEqual(2);

    // High depth + max friction boss rolls produce Tier 6 Paradox drops deterministically.
    const rng = createRng(2026);
    let tier6Count = 0;
    for (let i = 0; i < 500; i++) {
      const tier = rollEndlessDropTier(rng, 15, 100, {
        boss: true,
        mutators: [ENDLESS_MUTATOR_CATALOG.double_elite_packs, ENDLESS_MUTATOR_CATALOG.redacted_fog],
      });
      if (tier === 6) tier6Count++;
    }
    expect(tier6Count).toBeGreaterThan(0);
  });
});

describe('EndlessStacksSchema and telemetry persistence', () => {
  test('validates valid payloads and rejects malformed persistence data', () => {
    const valid = createEndlessStacksState({
      highestDepth: 7,
      bestClearTicksByDepth: { '1': 1200, '7': 3600 },
      totalClears: 9,
    });
    expect(EndlessStacksSchema.safeParse(valid).success).toBe(true);

    expect(
      EndlessStacksSchema.safeParse({ highestDepth: -1, bestClearTicksByDepth: {}, totalClears: 0 }).success,
    ).toBe(false);
    expect(
      EndlessStacksSchema.safeParse({ highestDepth: 1, bestClearTicksByDepth: {}, totalClears: -2 }).success,
    ).toBe(false);
    expect(
      EndlessStacksSchema.safeParse({
        highestDepth: 1,
        bestClearTicksByDepth: { '0': 100 },
        totalClears: 1,
      }).success,
    ).toBe(false);
    expect(
      EndlessStacksSchema.safeParse({
        highestDepth: 1,
        bestClearTicksByDepth: { '1': 0 },
        totalClears: 1,
      }).success,
    ).toBe(false);
  });

  test('achieving a higher depth updates highestDepth telemetry and persists cleanly', () => {
    const existing = createEndlessStacksState({
      highestDepth: 5,
      bestClearTicksByDepth: { '5': 2400 },
      totalClears: 5,
    });

    const reached8 = recordEndlessDepthReached(existing, 8);
    expect(reached8.updated).toBe(true);
    expect(reached8.highestDepth).toBe(8);
    expect(reached8.state.highestDepth).toBe(8);

    const reached3 = recordEndlessDepthReached(reached8.state, 3);
    expect(reached3.updated).toBe(false);
    expect(reached3.highestDepth).toBe(8);

    const serialized = serializeEndlessStacksState(reached3.state);
    const parsed = parseEndlessStacksState(JSON.parse(JSON.stringify(serialized)));
    expect(parsed).toEqual({
      highestDepth: 8,
      bestClearTicksByDepth: { '5': 2400 },
      totalClears: 5,
    });
  });

  test('recordEndlessClear tracks totalClears, highestDepth, and fastest clear ticks per depth', () => {
    const initial = createEndlessStacksState();
    const first = recordEndlessClear(initial, 3, 2100);
    expect(first.newBestDepth).toBe(true);
    expect(first.newBestTime).toBe(true);
    expect(first.bestClearTicks).toBe(2100);
    expect(first.state.totalClears).toBe(1);
    expect(first.state.highestDepth).toBe(3);

    // Slower clear at same depth increments totalClears without overwriting best time.
    const slower = recordEndlessClear(first.state, 3, 2500);
    expect(slower.newBestTime).toBe(false);
    expect(slower.bestClearTicks).toBe(2100);
    expect(slower.state.totalClears).toBe(2);

    // Faster clear at same depth updates bestClearTicksByDepth.
    const faster = recordEndlessClear(slower.state, 3, 1750);
    expect(faster.newBestTime).toBe(true);
    expect(faster.bestClearTicks).toBe(1750);
    expect(faster.state.bestClearTicksByDepth['3']).toBe(1750);
    expect(faster.state.totalClears).toBe(3);
  });

  test('migrates legacy bestDepth and partial payloads safely', () => {
    const migrated = migrateEndlessStacksState({
      bestDepth: 5,
      totalClears: 4,
      bestClearTicksByDepth: { '1': 900, badKey: 100, '2': -5 },
    });
    expect(migrated).toEqual({
      highestDepth: 5,
      bestClearTicksByDepth: { '1': 900 },
      totalClears: 4,
    });

    expect(migrateEndlessStacksState(null)).toEqual(createEndlessStacksState());
  });
});
