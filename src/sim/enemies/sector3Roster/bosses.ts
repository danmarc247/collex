/** Sector III: boss phases, phase shifts and spawn values. */

import { BOSS_PHASE_THRESHOLDS, type BossPhase } from '../../ai/bossChoreography';
import type { EnemyAffixId } from '../../systems/enemyAffixes';
import type { Act3EnemyKind } from '../act3GalleryRoster';
import type { BossArchetype } from '../ecology';
import {
  SECTOR3_ZONE_BOSS_PROFILES,
  type Sector3BossArenaHazard,
  type Sector3ZoneBossId,
} from './bosses.data';
import type { Sector3ResolvedNameplateEnergy } from './ecology.data';
import {
  type ResolveSector3ActiveLevelOptions,
  resolveSector3ActiveLevel,
  resolveSector3BossSpawnLevel,
} from './zones';
import type { Sector3ZoneId } from './zones.data';

export function resolveSector3BossPhase(hp: number, maxHp: number): BossPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 3;
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 2;
  return 1;
}

export interface Sector3BossPhaseShiftEvaluation {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly previousPhase: BossPhase;
  readonly nextPhase: BossPhase;
  readonly transitioned: boolean;
  readonly invulnTicks: number;
  readonly invulnSeconds: number;
  readonly shockwaveTriggered: boolean;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly arenaHazard: Sector3BossArenaHazard;
  readonly addSpawnCount: number;
  readonly addArchetype: Act3EnemyKind | null;
}

/**
 * Evaluates a Sector 3 Zone Boss HP transition against the 66% and 33% thresholds.
 * Crossing either boundary triggers a 48-tick (0.8 s) invulnerability window and
 * radial shockwave knockback impulse.
 */
export function evaluateSector3BossPhaseShift(
  zoneId: Sector3ZoneId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Sector3BossPhaseShiftEvaluation {
  const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  const previousPhase = resolveSector3BossPhase(prevHp, maxHp);
  const nextPhase = resolveSector3BossPhase(nextHp, maxHp);
  const transitioned = nextHp > 0 && nextPhase > previousPhase;
  const phaseSpec = profile.phases[nextPhase];

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    previousPhase,
    nextPhase,
    transitioned,
    invulnTicks: transitioned ? phaseSpec.invulnTicksOnEntry : 0,
    invulnSeconds: transitioned ? phaseSpec.invulnSecondsOnEntry : 0,
    shockwaveTriggered: transitioned && phaseSpec.emitsShockwaveKnockback,
    shockwaveRadiusMeters: transitioned ? profile.shockwaveRadiusMeters : 0,
    shockwaveKnockbackMeters: transitioned ? profile.shockwaveKnockbackMeters : 0,
    ringAccentHex: profile.ringAccentHex,
    arenaHazard: phaseSpec.arenaHazard,
    addSpawnCount: transitioned ? phaseSpec.addSpawnCount : 0,
    addArchetype: transitioned ? phaseSpec.addArchetype : null,
  };
}

export interface Sector3BossSpawnSpec {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly isBoss: true;
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly affixes: readonly EnemyAffixId[];
  readonly maxHp: number;
  readonly maxShield: number;
  readonly nameplateEnergy: Sector3ResolvedNameplateEnergy;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly deathArchetype: 'chrome_dreadnought';
  readonly lootProfileId: 'act3_zone_boss';
  readonly signatureRelicId: string;
}

/**
 * Builds a complete spawn spec for a Sector 3 Zone Boss:
 * - Spawn level strictly equals `activeLevel + 3` (`playerLevel + 3` when dynamicScaling is enabled).
 * - Affixes strictly `[]` (0-affix Boss exemption in Campaign mode).
 * - Guaranteed `isBoss: true` and `lootProfileId: 'act3_zone_boss'`.
 */
export function createSector3BossSpawnSpec(
  zoneId: Sector3ZoneId,
  options: ResolveSector3ActiveLevelOptions = {},
): Sector3BossSpawnSpec {
  const profile = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  const activeLevel = resolveSector3ActiveLevel(zoneId, options);
  const spawnLevel = resolveSector3BossSpawnLevel(activeLevel);
  const levelScale = 1 + 0.14 * (spawnLevel - 1);
  const maxHp = Math.round(profile.baseHp * levelScale);
  const maxShield = Math.max(1, Math.round(maxHp * profile.nameplateEnergy.shieldRatio));

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    archetype: profile.archetype,
    baseKind: 'understudy',
    isBoss: true,
    spawnLevel,
    frozenAtSpawn: true,
    affixes: [],
    maxHp,
    maxShield,
    nameplateEnergy: {
      ...profile.nameplateEnergy,
      maxShield,
    },
    baseDamage: Math.round(profile.baseDamage * levelScale),
    armor: profile.armor,
    speed: profile.speed,
    radius: profile.radius,
    deathArchetype: profile.deathArchetype,
    lootProfileId: profile.lootProfileId,
    signatureRelicId: profile.signatureRelicId,
  };
}
