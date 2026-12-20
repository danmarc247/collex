import { describe, expect, test } from 'vitest';
import {
  assignCampaignAffixesWithAntiClumping,
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  type CampaignAffixSpawnInput,
  ENEMY_AFFIX_IDS,
  ENEMY_AFFIX_POOL,
  type EnemyAffixId,
  rollEnemyAffixCount,
  rollEnemyAffixes,
} from '../../../src/sim/systems/enemyAffixes';

function distanceSq2D(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function findAffixedEnemyIds(
  seed: number,
  unitLevel: number,
  category: 'common' | 'rare',
  needed: number,
): string[] {
  const ids: string[] = [];
  for (let i = 0; i < 5000 && ids.length < needed; i++) {
    const id = `${category}-${unitLevel}-${i}`;
    const rolled = rollEnemyAffixes({ seed, enemyId: id, unitLevel, category });
    if (rolled.length > 0) ids.push(id);
  }
  expect(ids.length).toBe(needed);
  return ids;
}

function pickId(ids: readonly string[], index: number): string {
  const id = ids[index];
  if (id === undefined) throw new Error(`Missing test id at index ${index}`);
  return id;
}

describe('enemyAffixes', () => {
  test('defines exactly 12 distinct affixes with complete, valid metadata', () => {
    expect(ENEMY_AFFIX_IDS).toHaveLength(12);
    expect(new Set(ENEMY_AFFIX_IDS).size).toBe(12);

    const poolKeys = Object.keys(ENEMY_AFFIX_POOL) as EnemyAffixId[];
    expect(poolKeys).toHaveLength(12);
    expect(new Set(poolKeys)).toEqual(new Set(ENEMY_AFFIX_IDS));

    const labels = new Set<string>();
    const shortTags = new Set<string>();
    for (const id of ENEMY_AFFIX_IDS) {
      const def = ENEMY_AFFIX_POOL[id];
      expect(def.id).toBe(id);
      expect(def.label.trim().length).toBeGreaterThan(0);
      expect(def.shortTag.trim().length).toBeGreaterThan(0);
      expect(def.accentHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(def.description.trim().length).toBeGreaterThan(0);
      expect(def.hpMult).toBeGreaterThan(0);
      expect(def.damageMult).toBeGreaterThan(0);
      expect(def.speedMult).toBeGreaterThan(0);
      expect(def.armorBonus).toBeGreaterThanOrEqual(0);
      if (def.ailment !== undefined) {
        expect(['burn', 'poison', 'shock']).toContain(def.ailment);
      }
      labels.add(def.label);
      shortTags.add(def.shortTag);
    }

    expect(labels.size).toBe(12);
    expect(shortTags.size).toBe(12);
    expect(CAMPAIGN_AFFIX_MIN_SEPARATION_M).toBe(8.0);
    expect(CAMPAIGN_AFFIX_CLUSTER_RADIUS_M).toBe(10.0);
    expect(CAMPAIGN_AFFIX_MAX_PER_CLUSTER).toBe(2);
  });

  test('campaign bosses ALWAYS receive 0 affixes across all levels and rolls', () => {
    const levels = [1, 10, 20, 30, 45];
    const rolls = [0, 0.001, 0.05, 0.25, 0.5, 0.999, 1];

    for (const level of levels) {
      for (const roll of rolls) {
        expect(rollEnemyAffixCount(level, 'boss', roll)).toBe(0);
      }
      for (let i = 0; i < 100; i++) {
        expect(
          rollEnemyAffixes({
            seed: 100 + i,
            enemyId: `boss-${level}-${i}`,
            unitLevel: level,
            category: 'boss',
          }),
        ).toEqual([]);
      }
    }
  });

  test('rare affix progression bounds: Lv 1-9 (0), Lv 10-19 (1), Lv 20-29 (1..2), Lv 30+ (2..3)', () => {
    const sampleRolls = [0, 0.01, 0.1, 0.24, 0.35, 0.5, 0.75, 0.999];

    for (let lv = 1; lv <= 9; lv++) {
      for (const r of sampleRolls) {
        expect(rollEnemyAffixCount(lv, 'rare', r)).toBe(0);
      }
      for (let i = 0; i < 40; i++) {
        expect(
          rollEnemyAffixes({ seed: 7, enemyId: `r-${lv}-${i}`, unitLevel: lv, category: 'rare' }),
        ).toEqual([]);
      }
    }

    for (let lv = 10; lv <= 19; lv++) {
      for (const r of sampleRolls) {
        expect(rollEnemyAffixCount(lv, 'rare', r)).toBe(1);
      }
      for (let i = 0; i < 40; i++) {
        const affixes = rollEnemyAffixes({
          seed: 7,
          enemyId: `r-${lv}-${i}`,
          unitLevel: lv,
          category: 'rare',
        });
        expect(affixes).toHaveLength(1);
      }
    }

    for (let lv = 20; lv <= 29; lv++) {
      const counts = new Set<number>();
      for (const r of sampleRolls) {
        const c = rollEnemyAffixCount(lv, 'rare', r);
        expect(c).toBeGreaterThanOrEqual(1);
        expect(c).toBeLessThanOrEqual(2);
        counts.add(c);
      }
      expect(counts).toEqual(new Set([1, 2]));

      for (let i = 0; i < 60; i++) {
        const affixes = rollEnemyAffixes({
          seed: 19,
          enemyId: `r-${lv}-${i}`,
          unitLevel: lv,
          category: 'rare',
        });
        expect(affixes.length).toBeGreaterThanOrEqual(1);
        expect(affixes.length).toBeLessThanOrEqual(2);
        expect(new Set(affixes).size).toBe(affixes.length);
      }
    }

    for (const lv of [30, 35, 50]) {
      const counts = new Set<number>();
      for (const r of sampleRolls) {
        const c = rollEnemyAffixCount(lv, 'rare', r);
        expect(c).toBeGreaterThanOrEqual(2);
        expect(c).toBeLessThanOrEqual(3);
        counts.add(c);
      }
      expect(counts).toEqual(new Set([2, 3]));

      for (let i = 0; i < 80; i++) {
        const affixes = rollEnemyAffixes({
          seed: 31,
          enemyId: `r-${lv}-${i}`,
          unitLevel: lv,
          category: 'rare',
        });
        expect(affixes.length).toBeGreaterThanOrEqual(2);
        expect(affixes.length).toBeLessThanOrEqual(3);
        expect(new Set(affixes).size).toBe(affixes.length);
      }
    }
  });

  test('common affix progression bounds: Lv 1 (0), Lv 2-14 (4..9%), Lv 15-29 (10..14%, <=1), Lv 30+ (rare 2)', () => {
    const sampleN = 2000;

    // Lv 1: always 0
    for (let i = 0; i < 200; i++) {
      expect(rollEnemyAffixCount(1, 'common', i / 200)).toBe(0);
      expect(rollEnemyAffixes({ seed: 11, enemyId: i, unitLevel: 1, category: 'common' })).toEqual([]);
    }

    // Lv 2-14: infrequent 1 (4%..9%), never 2
    for (const lv of [2, 8, 14]) {
      let oneCount = 0;
      for (let i = 0; i < sampleN; i++) {
        const affixes = rollEnemyAffixes({
          seed: 42,
          enemyId: `c-${lv}-${i}`,
          unitLevel: lv,
          category: 'common',
        });
        expect(affixes.length).toBeLessThanOrEqual(1);
        if (affixes.length === 1) oneCount++;
      }
      const rate = oneCount / sampleN;
      expect(rate).toBeGreaterThan(0.02);
      expect(rate).toBeLessThan(0.12);
    }

    // Lv 15-29: infrequent 1 (10%..14%), strictly <= 1 (never 2)
    for (const lv of [15, 22, 29]) {
      let oneCount = 0;
      for (let i = 0; i < sampleN; i++) {
        expect(rollEnemyAffixCount(lv, 'common', i / sampleN)).toBeLessThanOrEqual(1);
        const affixes = rollEnemyAffixes({
          seed: 77,
          enemyId: `c-${lv}-${i}`,
          unitLevel: lv,
          category: 'common',
        });
        expect(affixes.length).toBeLessThanOrEqual(1);
        if (affixes.length === 1) oneCount++;
      }
      const rate = oneCount / sampleN;
      expect(rate).toBeGreaterThan(0.075);
      expect(rate).toBeLessThan(0.17);
    }

    // Lv 30+: ~14% 1 affix and ~2.5% 2 affixes, zero duplicates
    let oneCount30 = 0;
    let twoCount30 = 0;
    const sample30 = 4000;
    for (let i = 0; i < sample30; i++) {
      const affixes = rollEnemyAffixes({
        seed: 99,
        enemyId: `c-30-${i}`,
        unitLevel: 30,
        category: 'common',
      });
      expect(affixes.length).toBeLessThanOrEqual(2);
      expect(new Set(affixes).size).toBe(affixes.length);
      if (affixes.length === 1) oneCount30++;
      if (affixes.length === 2) twoCount30++;
    }
    const oneRate = oneCount30 / sample30;
    const twoRate = twoCount30 / sample30;
    expect(oneRate).toBeGreaterThan(0.11);
    expect(oneRate).toBeLessThan(0.17);
    expect(twoRate).toBeGreaterThan(0.014);
    expect(twoRate).toBeLessThan(0.04);
  });

  test('rollEnemyAffixes is strictly deterministic and never emits duplicate affixes', () => {
    for (let i = 0; i < 300; i++) {
      const input = {
        seed: 1337,
        enemyId: i % 2 === 0 ? i : `str-${i}`,
        unitLevel: 32,
        category: 'rare' as const,
      };
      const first = rollEnemyAffixes(input);
      const second = rollEnemyAffixes(input);
      expect(first).toEqual(second);
      expect(new Set(first).size).toBe(first.length);
    }

    const seenFirstAffix = new Set<EnemyAffixId>();
    for (let i = 0; i < 120; i++) {
      const res = rollEnemyAffixes({ seed: 555, enemyId: i, unitLevel: 15, category: 'rare' });
      if (res[0]) seenFirstAffix.add(res[0]);
    }
    expect(seenFirstAffix.size).toBe(12);
  });

  test('spatial anti-clumping enforces min separation between commons, caps clusters at 2, and preserves Rare priority', () => {
    const seed = 2026;
    const rareIds = findAffixedEnemyIds(seed, 30, 'rare', 3);
    const commonIds = findAffixedEnemyIds(seed, 30, 'common', 5);
    const r0 = pickId(rareIds, 0);
    const r1 = pickId(rareIds, 1);
    const c0 = pickId(commonIds, 0);
    const c1 = pickId(commonIds, 1);
    const c2 = pickId(commonIds, 2);
    const c3 = pickId(commonIds, 3);
    const c4 = pickId(commonIds, 4);

    // Put Commons BEFORE Rares in the input list to verify Rares still take priority.
    const spawns: CampaignAffixSpawnInput[] = [
      { id: c0, x: 0, z: 0, category: 'common', unitLevel: 30 },
      { id: c1, x: 2, z: 0, category: 'common', unitLevel: 30 },
      { id: r0, x: 1, z: 1, category: 'rare', unitLevel: 30 },
      { id: r1, x: 3, z: 1, category: 'rare', unitLevel: 30 },
      { id: 'boss-1', x: 1.5, z: 0.5, category: 'boss', unitLevel: 30 },
      // Far away cluster: two commons separated by >= 8.0m (9m apart, <= 10m cluster radius -> both allowed)
      { id: c2, x: 100, z: 0, category: 'common', unitLevel: 30 },
      { id: c3, x: 109, z: 0, category: 'common', unitLevel: 30 },
      // Third common within 10m of c3 (9m away) must be blocked by cluster cap on c3
      { id: c4, x: 118, z: 0, category: 'common', unitLevel: 30 },
    ];

    const assignedA = assignCampaignAffixesWithAntiClumping(spawns, seed);
    const assignedB = assignCampaignAffixesWithAntiClumping(spawns, seed);
    expect(assignedA).toEqual(assignedB);
    expect(assignedA).toHaveLength(spawns.length);

    const byId = new Map(assignedA.map((entry) => [entry.id, entry]));

    // Both Rares in the tight cluster keep their affixes; both nearby commons are stripped.
    expect(byId.get(r0)?.affixes.length).toBeGreaterThanOrEqual(2);
    expect(byId.get(r0)?.strippedByAntiClump).toBe(false);
    expect(byId.get(r1)?.affixes.length).toBeGreaterThanOrEqual(2);
    expect(byId.get(r1)?.strippedByAntiClump).toBe(false);

    expect(byId.get(c0)?.affixes).toEqual([]);
    expect(byId.get(c0)?.strippedByAntiClump).toBe(true);
    expect(byId.get(c1)?.affixes).toEqual([]);
    expect(byId.get(c1)?.strippedByAntiClump).toBe(true);

    // Boss gets 0 affixes and was not stripped by anti-clump.
    expect(byId.get('boss-1')?.affixes).toEqual([]);
    expect(byId.get('boss-1')?.strippedByAntiClump).toBe(false);

    // Distant commons: first two at 9m separation stay affixed; third in chain gets stripped.
    expect(byId.get(c2)?.affixes.length).toBeGreaterThanOrEqual(1);
    expect(byId.get(c2)?.strippedByAntiClump).toBe(false);
    expect(byId.get(c3)?.affixes.length).toBeGreaterThanOrEqual(1);
    expect(byId.get(c3)?.strippedByAntiClump).toBe(false);
    expect(byId.get(c4)?.affixes).toEqual([]);
    expect(byId.get(c4)?.strippedByAntiClump).toBe(true);

    // Global invariant check across all affixed results.
    const affixedSpawns = spawns.filter((s) => (byId.get(s.id)?.affixes.length ?? 0) > 0);
    const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
    const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;

    for (const a of affixedSpawns) {
      let neighborsInRadius = 0;
      for (const b of affixedSpawns) {
        const dSq = distanceSq2D(a.x, a.z, b.x, b.z);
        if (dSq <= clusterRadiusSq) neighborsInRadius++;
        if (a.id !== b.id && a.category === 'common' && b.category === 'common') {
          expect(dSq).toBeGreaterThanOrEqual(minSepSq);
        }
      }
      expect(neighborsInRadius).toBeLessThanOrEqual(CAMPAIGN_AFFIX_MAX_PER_CLUSTER);
    }
  });

  test('spatial anti-clumping strips commons closer than 8.0 m even when cluster has room', () => {
    const seed = 404;
    const commonIds = findAffixedEnemyIds(seed, 25, 'common', 2);
    const c0 = pickId(commonIds, 0);
    const c1 = pickId(commonIds, 1);

    const spawns: CampaignAffixSpawnInput[] = [
      { id: c0, x: 0, z: 0, category: 'common', unitLevel: 25 },
      { id: c1, x: 7.9, z: 0, category: 'common', unitLevel: 25 },
    ];

    const assigned = assignCampaignAffixesWithAntiClumping(spawns, seed);
    expect(assigned[0]?.affixes.length).toBe(1);
    expect(assigned[0]?.strippedByAntiClump).toBe(false);
    expect(assigned[1]?.affixes).toEqual([]);
    expect(assigned[1]?.strippedByAntiClump).toBe(true);
  });
});
