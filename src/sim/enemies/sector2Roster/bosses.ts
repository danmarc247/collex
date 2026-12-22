/** Sector II: boss phases, phase shifts and spawn values. */

import { BOSS_PHASE_THRESHOLDS, type BossPhase } from '../../ai/bossChoreography';
import type { EnemyAffixId } from '../../systems/enemyAffixes';
import type { Act2EnemyKind } from '../act2FoundryRoster';
import type { BossArchetype } from '../ecology';
import type { Sector2ZoneBossId } from './bossAliases.data';
import { SECTOR2_ZONE_BOSS_PROFILES, type Sector2BossArenaHazard } from './bosses.data';
import {
  type ResolveSector2ActiveLevelOptions,
  resolveSector2ActiveLevel,
  resolveSector2BossSpawnLevel,
} from './zones';
import type { Sector2ZoneId } from './zones.data';

export function resolveSector2BossPhase(hp: number, maxHp: number): BossPhase {
  if (!Number.isFinite(maxHp) || maxHp <= 0) return 3;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase3MaxRatio) return 3;
  if (ratio <= BOSS_PHASE_THRESHOLDS.phase2MaxRatio) return 2;
  return 1;
}

export interface Sector2BossPhaseShiftEvaluation {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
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
  readonly arenaHazard: Sector2BossArenaHazard;
  readonly addSpawnCount: number;
  readonly addArchetype: Act2EnemyKind | null;
}

/**
 * Evaluates a Sector 2 Zone Boss HP transition against the 66% and 33% thresholds.
 * Crossing either boundary triggers a 48-tick (0.8 s) invulnerability window and
 * radial shockwave knockback impulse.
 */
export function evaluateSector2BossPhaseShift(
  zoneId: Sector2ZoneId,
  prevHp: number,
  nextHp: number,
  maxHp: number,
): Sector2BossPhaseShiftEvaluation {
  const profile = SECTOR2_ZONE_BOSS_PROFILES[zoneId];
  const previousPhase = resolveSector2BossPhase(prevHp, maxHp);
  const nextPhase = resolveSector2BossPhase(nextHp, maxHp);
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

export interface Sector2BossSpawnSpec {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly spawnLevel: number;
  readonly frozenAtSpawn: true;
  readonly affixes: readonly EnemyAffixId[];
  readonly maxHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly deathArchetype: 'cobalt_leviathan';
  readonly signatureRelicId: string;
}

/**
 * Builds a complete spawn spec for a Sector 2 Zone Boss:
 * - Spawn level strictly equals `activeLevel + 3` (`playerLevel + 3` when dynamicScaling is enabled).
 * - Affixes strictly `[]` (0-affix Boss exemption).
 */
export function createSector2BossSpawnSpec(
  zoneId: Sector2ZoneId,
  options: ResolveSector2ActiveLevelOptions = {},
): Sector2BossSpawnSpec {
  const profile = SECTOR2_ZONE_BOSS_PROFILES[zoneId];
  const activeLevel = resolveSector2ActiveLevel(zoneId, options);
  const spawnLevel = resolveSector2BossSpawnLevel(activeLevel);
  const levelScale = 1 + 0.14 * (spawnLevel - 1);

  return {
    zoneId,
    bossId: profile.bossId,
    bossName: profile.bossName,
    archetype: profile.archetype,
    baseKind: 'understudy',
    spawnLevel,
    frozenAtSpawn: true,
    affixes: [],
    maxHp: Math.round(profile.baseHp * levelScale),
    baseDamage: Math.round(profile.baseDamage * levelScale),
    armor: profile.armor,
    speed: profile.speed,
    radius: profile.radius,
    deathArchetype: profile.deathArchetype,
    signatureRelicId: profile.signatureRelicId,
  };
}
