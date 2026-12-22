/** Zone data, spawn candidates and the result of the spawn check. */

import type { EnemyKind } from '../../level';
import type { EnemyRarity, RareSpawnPolicy, RoamingBehavior, Vec2XZ } from './types';

export type ZoneKind = 'entry' | 'hub' | 'combat' | 'corridor' | 'elite' | 'boss' | 'safe';

export interface ZoneSpawnMetadata {
  readonly zoneId?: string;
  readonly mapId?: string;
  readonly zoneKind?: ZoneKind;
  readonly isEntryZone?: boolean;
  readonly isHub?: boolean;
  readonly allowRareSpawns?: boolean;
  readonly rareSpawnPolicy?: RareSpawnPolicy;
  readonly entryPoint: Vec2XZ;
  readonly entrySafeBufferM?: number;
  readonly entryPerimeterRadiusM?: number;
  readonly entryPerimeterMaxScouts?: number;
}

export interface SpawnCandidate {
  readonly id: string;
  readonly kind: EnemyKind | string;
  readonly x: number;
  readonly z: number;
  readonly rarity?: EnemyRarity;
  readonly elite?: boolean;
  readonly rare?: boolean;
  readonly isScout?: boolean;
  readonly zoneId?: string;
  readonly isEntryZone?: boolean;
  readonly allowRareSpawns?: boolean;
  readonly roamingBehavior?: RoamingBehavior;
}

export type SpawnViolationReason =
  'entry_safe_buffer' | 'entry_perimeter_scout_cap' | 'entry_perimeter_non_scout' | 'rare_spawn_forbidden';

export interface RejectedSpawnRecord {
  readonly candidate: SpawnCandidate;
  readonly reason: SpawnViolationReason;
  readonly action: 'dropped' | 'substituted';
}

export interface SubstitutedSpawnRecord {
  readonly original: SpawnCandidate;
  readonly replacement: SpawnCandidate;
  readonly reason: SpawnViolationReason;
}

export interface SpawnValidationStats {
  readonly totalInput: number;
  readonly acceptedCount: number;
  readonly droppedCount: number;
  readonly substitutedCount: number;
  readonly safeBufferCount: number;
  readonly perimeterScoutCount: number;
  readonly rareOrEliteCount: number;
}

export interface SpawnEvaluationResult {
  readonly valid: boolean;
  readonly rareSpawnPolicy: RareSpawnPolicy;
  readonly accepted: readonly SpawnCandidate[];
  readonly rejected: readonly RejectedSpawnRecord[];
  readonly substitutions: readonly SubstitutedSpawnRecord[];
  readonly stats: SpawnValidationStats;
}

export interface SpawnEnforcementOptions {
  readonly substituteRareWithCommon?: boolean;
  readonly fallbackCommonKind?: EnemyKind | string;
}
