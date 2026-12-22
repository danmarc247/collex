/** Sector III: affix rolls for one enemy and for a pack, within the cluster limits. */

import { createRng, deriveSeed } from '../../rng';
import {
  CAMPAIGN_AFFIX_CLUSTER_RADIUS_M,
  CAMPAIGN_AFFIX_MAX_PER_CLUSTER,
  CAMPAIGN_AFFIX_MIN_SEPARATION_M,
  ENEMY_AFFIX_POOL,
  type EnemyAffixCategory,
  type EnemyAffixDef,
  type EnemyAffixId,
  rollEnemyAffixCount,
} from '../../systems/enemyAffixes';
import { SECTOR3_ZONE_AFFIX_POOLS } from './affixes.data';
import type { Sector3ZoneId } from './zones.data';

export interface RollSector3AffixesInput {
  readonly seed: number;
  readonly enemyId: number | string;
  readonly zoneId: Sector3ZoneId;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

/**
 * Deterministically selects `0..3` unique affixes from the zone's weighted 12-affix pool:
 * - `boss`: ALWAYS `[]` (0-affix Boss exemption in Campaign mode).
 * - `rare`: `0` at Lv <= 9, `1` at Lv 10..19, `1..2` at Lv 20..29, `2..3` at Lv 30+.
 * - `common`: `0` at Lv 1, infrequent `1` at Lv 2..29, rare `2` at Lv 30+.
 */
export function rollSector3EnemyAffixes(input: RollSector3AffixesInput): readonly EnemyAffixId[] {
  if (input.category === 'boss') {
    return [];
  }

  const rng = createRng(deriveSeed(input.seed, `s3_affix:${input.zoneId}:${input.enemyId}`));
  const countRoll = rng.next();
  const count = rollEnemyAffixCount(input.unitLevel, input.category, countRoll);
  if (count <= 0) {
    return [];
  }

  const poolEntries = [...SECTOR3_ZONE_AFFIX_POOLS[input.zoneId].entries];
  const targetCount = Math.min(count, poolEntries.length);
  const picked: EnemyAffixId[] = [];

  for (let i = 0; i < targetCount; i++) {
    let totalWeight = 0;
    for (const entry of poolEntries) {
      totalWeight += entry.weight;
    }
    if (totalWeight <= 0) break;

    let cursor = rng.next() * totalWeight;
    let chosenIdx = poolEntries.length - 1;
    for (let j = 0; j < poolEntries.length; j++) {
      const entry = poolEntries[j];
      if (!entry) continue;
      if (cursor < entry.weight) {
        chosenIdx = j;
        break;
      }
      cursor -= entry.weight;
    }
    const [chosen] = poolEntries.splice(chosenIdx, 1);
    if (chosen) {
      picked.push(chosen.id);
    }
  }

  return picked;
}

export interface Sector3PackSpawnCandidate {
  readonly id: number | string;
  readonly x: number;
  readonly z: number;
  readonly unitLevel: number;
  readonly category: EnemyAffixCategory;
}

export interface Sector3PackAffixAssignment {
  readonly id: number | string;
  readonly category: EnemyAffixCategory;
  readonly affixes: readonly EnemyAffixId[];
  readonly affixDefs: readonly EnemyAffixDef[];
  readonly strippedByAntiClump: boolean;
}

/**
 * Assigns Sector 3 zone-weighted 12-affix rolls across a pack while enforcing
 * spatial anti-clumping (`>= 8.0 m` common separation, `<= 2` per `10.0 m` cluster)
 * and the strict 0-affix Boss exemption.
 */
export function assignSector3PackAffixes(
  zoneId: Sector3ZoneId,
  spawns: readonly Sector3PackSpawnCandidate[],
  seed: number,
): Sector3PackAffixAssignment[] {
  const minSepSq = CAMPAIGN_AFFIX_MIN_SEPARATION_M * CAMPAIGN_AFFIX_MIN_SEPARATION_M;
  const clusterRadiusSq = CAMPAIGN_AFFIX_CLUSTER_RADIUS_M * CAMPAIGN_AFFIX_CLUSTER_RADIUS_M;

  const rolledList = spawns.map((spawn) =>
    rollSector3EnemyAffixes({
      seed,
      enemyId: spawn.id,
      zoneId,
      unitLevel: spawn.unitLevel,
      category: spawn.category,
    }),
  );

  const results: Sector3PackAffixAssignment[] = spawns.map((spawn) => ({
    id: spawn.id,
    category: spawn.category,
    affixes: [],
    affixDefs: [],
    strippedByAntiClump: false,
  }));

  const rareIndices: number[] = [];
  const commonIndices: number[] = [];
  for (let i = 0; i < spawns.length; i++) {
    const spawn = spawns[i];
    const rolled = rolledList[i];
    if (!spawn || !rolled || rolled.length === 0) continue;
    if (spawn.category === 'rare') {
      rareIndices.push(i);
    } else if (spawn.category === 'common') {
      commonIndices.push(i);
    }
  }

  interface AcceptedSpot {
    readonly x: number;
    readonly z: number;
    readonly category: EnemyAffixCategory;
    clusterCount: number;
  }

  const accepted: AcceptedSpot[] = [];

  for (const index of [...rareIndices, ...commonIndices]) {
    const spawn = spawns[index];
    const rolled = rolledList[index];
    if (!spawn || !rolled || rolled.length === 0) continue;

    const cx = Number.isFinite(spawn.x) ? spawn.x : 0;
    const cz = Number.isFinite(spawn.z) ? spawn.z : 0;
    const nearby: AcceptedSpot[] = [];
    let blocked = false;

    for (const existing of accepted) {
      const dx = cx - existing.x;
      const dz = cz - existing.z;
      const distSq = dx * dx + dz * dz;

      if (spawn.category === 'common' && existing.category === 'common' && distSq < minSepSq) {
        blocked = true;
        break;
      }

      if (distSq <= clusterRadiusSq) {
        if (existing.clusterCount >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
          blocked = true;
          break;
        }
        nearby.push(existing);
      }
    }

    if (!blocked && nearby.length >= CAMPAIGN_AFFIX_MAX_PER_CLUSTER) {
      blocked = true;
    }

    if (blocked) {
      results[index] = {
        id: spawn.id,
        category: spawn.category,
        affixes: [],
        affixDefs: [],
        strippedByAntiClump: true,
      };
      continue;
    }

    for (const n of nearby) {
      n.clusterCount += 1;
    }
    accepted.push({
      x: cx,
      z: cz,
      category: spawn.category,
      clusterCount: 1 + nearby.length,
    });

    results[index] = {
      id: spawn.id,
      category: spawn.category,
      affixes: rolled,
      affixDefs: rolled.map((id) => ENEMY_AFFIX_POOL[id]),
      strippedByAntiClump: false,
    };
  }

  return results;
}
