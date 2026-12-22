/** Sector III: builds a pack with levels, affixes and archetypes, deterministic per seed. */

import type { EnemyKind } from '../../level';
import { createRng, deriveSeed } from '../../rng';
import type { EnemyAffixCategory, EnemyAffixId } from '../../systems/enemyAffixes';
import { rollEnemySpawnLevel } from '../../systems/enemyLevelScaling';
import type { Act3EnemyKind } from '../act3GalleryRoster';
import type { ScaleTier, SpeciesSpec } from '../ecology';
import { scaleTierToLevelRole } from '../scaleTiers';
import { assignSector3PackAffixes } from './affixes';
import { resolveSector3DeathChoreography, type Sector3ResolvedDeathChoreography } from './deathChoreography';
import {
  resolveGalleryArchetypeForSpecies,
  resolveSector3AttackRole,
  resolveSector3NameplateEnergy,
} from './ecology';
import {
  SECTOR3_GALLERY_ARCHETYPES,
  SECTOR3_ZONE_ECOLOGIES,
  type Sector3AttackRole,
  type Sector3ResolvedNameplateEnergy,
} from './ecology.data';
import { resolveSector3ActiveLevel } from './zones';
import type { Sector3ZoneId } from './zones.data';

export interface BuildSector3PackInput {
  readonly seed: number;
  readonly zoneId: Sector3ZoneId;
  readonly floorIndex: number;
  readonly packIndex?: number;
  readonly originX?: number;
  readonly originZ?: number;
  readonly dynamicScaling?: boolean;
  readonly playerLevel?: number;
}

export interface Sector3PackMemberSpec {
  readonly memberId: string;
  readonly species: SpeciesSpec;
  readonly galleryArchetype: Act3EnemyKind;
  readonly silhouette: string;
  readonly attackRole: Sector3AttackRole;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly tier: Exclude<ScaleTier, 'boss'>;
  readonly category: Exclude<EnemyAffixCategory, 'boss'>;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly maxHp: number;
  readonly nameplateEnergy: Sector3ResolvedNameplateEnergy;
  readonly x: number;
  readonly z: number;
  readonly affixes: readonly EnemyAffixId[];
  readonly strippedByAntiClump: boolean;
  readonly deathChoreography: Sector3ResolvedDeathChoreography;
}

export interface Sector3GeneratedPack {
  readonly zoneId: Sector3ZoneId;
  readonly floorIndex: number;
  readonly packIndex: number;
  readonly activeZoneLevel: number;
  readonly members: readonly Sector3PackMemberSpec[];
}

/**
 * Deterministically builds a Sector 3 Zone enemy pack combining:
 * - Regional tileset ecology species (`Bloom_*` / `Triptych_*` / `Prism_*`)
 * - Gallery tactical archetype bridge (`refractive_sentinel`, `prism_caster`, `optic_stalker`, `monolith_warden`)
 * - Distinct silhouettes, attack roles (`melee`, `ranged_optic`, `flanker`, `suppressor`, `elite`), and nameplate shield metadata
 * - Canonical zone level + frozen `-2..+2` variance
 * - Level-appropriate 12-affix rolls with spatial anti-clumping
 * - Gallery death choreography metadata
 */
export function buildSector3ZonePack(input: BuildSector3PackInput): Sector3GeneratedPack {
  const roster = SECTOR3_ZONE_ECOLOGIES[input.zoneId];
  const floorIndex = Math.max(1, Math.floor(input.floorIndex));
  const packIndex = Math.max(0, Math.floor(input.packIndex ?? 0));
  const activeZoneLevel = resolveSector3ActiveLevel(input.zoneId, {
    dynamicScaling: input.dynamicScaling,
    playerLevel: input.playerLevel,
  });

  const rng = createRng(deriveSeed(input.seed, `s3_pack:${input.zoneId}:f${floorIndex}:p${packIndex}`));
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
    galleryArchetype: Act3EnemyKind;
    silhouette: string;
    attackRole: Sector3AttackRole;
    baseKind: Exclude<EnemyKind, 'understudy'>;
    tier: Exclude<ScaleTier, 'boss'>;
    category: Exclude<EnemyAffixCategory, 'boss'>;
    spawnLevel: number;
    maxHp: number;
    nameplateEnergy: Sector3ResolvedNameplateEnergy;
    x: number;
    z: number;
  }[] = [];

  for (let i = 0; i < packSize; i++) {
    const tier: Exclude<ScaleTier, 'boss'> = i === 0 && hasEliteLeader ? 'elite' : pickWeightedTier();
    const pool = roster.ecology[tier];
    const species = rng.pick(pool);
    const galleryArchetype = resolveGalleryArchetypeForSpecies(species);
    const bridge = SECTOR3_GALLERY_ARCHETYPES[galleryArchetype];
    const attackRole = resolveSector3AttackRole(galleryArchetype, tier);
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

    const levelScale = 1 + 0.14 * (levelRoll.level - 1);
    const maxHp = Math.max(1, Math.round(bridge.stats.hp * species.hpMult * levelScale));
    const nameplateEnergy = resolveSector3NameplateEnergy(galleryArchetype, tier, maxHp);

    const angle = rng.range(0, Math.PI * 2);
    const dist = i === 0 ? 0 : rng.range(1.2, 5.5);
    const x = Number((originX + Math.cos(angle) * dist).toFixed(3));
    const z = Number((originZ + Math.sin(angle) * dist).toFixed(3));

    preMembers.push({
      memberId,
      species,
      galleryArchetype,
      silhouette: bridge.silhouette,
      attackRole,
      baseKind,
      tier,
      category,
      spawnLevel: levelRoll.level,
      maxHp,
      nameplateEnergy,
      x,
      z,
    });
  }

  const affixAssignments = assignSector3PackAffixes(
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

  const members: Sector3PackMemberSpec[] = preMembers.map((m, idx) => {
    const assigned = affixAssignments[idx];
    return {
      memberId: m.memberId,
      species: m.species,
      galleryArchetype: m.galleryArchetype,
      silhouette: m.silhouette,
      attackRole: m.attackRole,
      baseKind: m.baseKind,
      tier: m.tier,
      category: m.category,
      spawnLevel: m.spawnLevel,
      frozenAtSpawn: true,
      maxHp: m.maxHp,
      nameplateEnergy: m.nameplateEnergy,
      x: m.x,
      z: m.z,
      affixes: assigned?.affixes ?? [],
      strippedByAntiClump: assigned?.strippedByAntiClump ?? false,
      deathChoreography: resolveSector3DeathChoreography({
        category: m.category,
        zoneId: input.zoneId,
        galleryArchetype: m.galleryArchetype,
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
