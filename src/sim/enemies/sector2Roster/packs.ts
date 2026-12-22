/** Sector II: builds a pack with levels, affixes and archetypes, deterministic per seed. */

import type { EnemyKind } from '../../level';
import { createRng, deriveSeed } from '../../rng';
import type { EnemyAffixCategory, EnemyAffixId } from '../../systems/enemyAffixes';
import { rollEnemySpawnLevel } from '../../systems/enemyLevelScaling';
import type { Act2EnemyKind } from '../act2FoundryRoster';
import type { ScaleTier, SpeciesSpec } from '../ecology';
import { scaleTierToLevelRole } from '../scaleTiers';
import { assignSector2PackAffixes } from './affixes';
import { resolveSector2DeathChoreography, type Sector2ResolvedDeathChoreography } from './deathChoreography';
import { resolveFoundryArchetypeForSpecies } from './ecology';
import { SECTOR2_ZONE_ECOLOGIES } from './ecology.data';
import { resolveSector2ActiveLevel } from './zones';
import type { Sector2ZoneId } from './zones.data';

export interface BuildSector2PackInput {
  readonly seed: number;
  readonly zoneId: Sector2ZoneId;
  readonly floorIndex: number;
  readonly packIndex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector2PackMemberSpec {
  readonly memberId: string;
  readonly species: SpeciesSpec;
  readonly foundryArchetype: Act2EnemyKind;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly tier: Exclude<ScaleTier, 'boss'>;
  readonly category: Exclude<EnemyAffixCategory, 'boss'>;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly x: number;
  readonly z: number;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly deathChoreography: Sector2ResolvedDeathChoreography;
}

export interface Sector2GeneratedPack {
  readonly zoneId: Sector2ZoneId;
  readonly floorIndex: number;
  readonly packIndex: number;
  readonly activeZoneLevel: number;
  readonly members: readonly Sector2PackMemberSpec[];
}

/**
 * Deterministically builds a Sector 2 Zone enemy pack combining:
 * - Regional tileset ecology species (`Scanline_*` / `Ferro_*` / `Spore_*`)
 * - Foundry tactical archetype bridge (`foundry_smelter`, `ferrofluid_hound`, `sodium_arc_drone`, `slag_brute`)
 * - Canonical zone level + frozen `-2..+2` variance
 * - Level-appropriate 12-affix rolls (Rare Lv 10+ unlock) with spatial anti-clumping
 * - Foundry death choreography metadata
 */
export function buildSector2ZonePack(input: BuildSector2PackInput): Sector2GeneratedPack {
  const roster = SECTOR2_ZONE_ECOLOGIES[input.zoneId];
  const floorIndex = Math.max(1, Math.floor(input.floorIndex));
  const packIndex = Math.max(0, Math.floor(input.packIndex ?? 0));
  const activeZoneLevel = resolveSector2ActiveLevel(input.zoneId, {
    dynamicScaling: input.dynamicScaling,
    playerLevel: input.playerLevel,
  });

  const rng = createRng(deriveSeed(input.seed, `s2_pack:${input.zoneId}:f${floorIndex}:p${packIndex}`));
  const packSize = rng.int(roster.packSizeRange[0], roster.packSizeRange[1]);
  const originX = input.originX ?? 0;
  const originZ = input.originZ ?? 0;
  const hasEliteLeader = rng.chance(roster.eliteLeaderChance);

  const pickWeightedTier = (): Exclude<ScaleTier, 'boss'> => {
    const entries: { tier: Exclude<ScaleTier, 'boss'>; weight: number }[] = [
      { tier: 'swarm', weight: roster.tierWeights.swarm },
      { tier: 'core', weight: roster.tierWeights.core },
      { tier: 'heavy', weight: roster.tierWeights.heavy },
      { tier: 'elite', weight: roster.tierWeights.elite },
    ];
    return rng.weighted(entries, (e) => e.weight).tier;
  };

  const preMembers: {
    memberId: string;
    species: SpeciesSpec;
    foundryArchetype: Act2EnemyKind;
    baseKind: Exclude<EnemyKind, 'understudy'>;
    tier: Exclude<ScaleTier, 'boss'>;
    category: Exclude<EnemyAffixCategory, 'boss'>;
    spawnLevel: number;
    x: number;
    z: number;
  }[] = [];

  for (let i = 0; i < packSize; i++) {
    const tier: Exclude<ScaleTier, 'boss'> = i === 0 && hasEliteLeader ? 'elite' : pickWeightedTier();
    const pool = roster.ecology[tier];
    const species = rng.pick(pool);
    const foundryArchetype = resolveFoundryArchetypeForSpecies(species);
    const baseKind = (species.baseKind === 'understudy' ? 'enforcer' : species.baseKind) as Exclude<
      EnemyKind,
      'understudy'
    >;
    const category: Exclude<EnemyAffixCategory, 'boss'> = tier === 'elite' ? 'rare' : 'common';
    const memberId = `${input.zoneId}:f${floorIndex}:p${packIndex}:m${i}`;

    const levelRoll = rollEnemySpawnLevel({
      seed: input.seed,
      zoneId: input.zoneId,
      floorIndex,
      enemyId: memberId,
      characterLevel: activeZoneLevel,
      role: scaleTierToLevelRole(tier),
    });

    const angle = rng.range(0, Math.PI * 2);
    const dist = i === 0 ? 0 : rng.range(1.2, 5.5);
    const x = Number((originX + Math.cos(angle) * dist).toFixed(3));
    const z = Number((originZ + Math.sin(angle) * dist).toFixed(3));

    preMembers.push({
      memberId,
      species,
      foundryArchetype,
      baseKind,
      tier,
      category,
      spawnLevel: levelRoll.level,
      x,
      z,
    });
  }

  const affixAssignments = assignSector2PackAffixes(
    input.zoneId,
    preMembers.map((m) => ({
      id: m.memberId,
      x: m.x,
      z: m.z,
      unitLevel: m.spawnLevel,
      category: m.category,
    })),
    input.seed,
  );

  const members: Sector2PackMemberSpec[] = preMembers.map((m, idx) => {
    const assigned = affixAssignments[idx];
    return {
      memberId: m.memberId,
      species: m.species,
      foundryArchetype: m.foundryArchetype,
      baseKind: m.baseKind,
      tier: m.tier,
      category: m.category,
      spawnLevel: m.spawnLevel,
      frozenAtSpawn: true,
      x: m.x,
      z: m.z,
      affixes: assigned?.affixes ?? [],
      strippedByAntiClump: assigned?.strippedByAntiClump ?? false,
      deathChoreography: resolveSector2DeathChoreography({
        category: m.category,
        zoneId: input.zoneId,
        foundryArchetype: m.foundryArchetype,
        baseKind: m.baseKind,
      }),
    };
  });

  return {
    zoneId: input.zoneId,
    floorIndex,
    packIndex,
    activeZoneLevel,
    members,
  };
}
