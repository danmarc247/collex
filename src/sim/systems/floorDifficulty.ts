import { hashString } from '../core';
import { round3 } from '../math/rounding';
import { SECTOR1_PACING, type Sector1PacingBand } from '../tuning';
import type {
  BossLootPayout,
  BossSpawnSelection,
  HostileTrackingInput,
  SectorClearanceEvent,
  SectorClearanceHudSnapshot,
  SectorClearanceState,
  WalkableTileCandidate,
  WorldPoint,
} from './sectorClearance';

export const MIN_SECTOR_FLOORS = 3;
export const MAX_SECTOR_FLOORS = 5;
export const DEFAULT_SECTOR_FLOORS = 4;

export const SECTOR1_FIXED_FLOORS = {
  corroded_noir: SECTOR1_PACING.corroded_noir.floors,
  subdeck_media: SECTOR1_PACING.subdeck_media.floors,
  cyanotype_vault: SECTOR1_PACING.cyanotype_vault.floors,
} as const;

export type Sector1PacingZoneId = keyof typeof SECTOR1_PACING;

export const FLOOR_DESCENT_GATE_ALERT = 'FLOOR CLEARED — DESCENT GATE OPEN';
export const FINAL_FLOOR_ALERT = 'FINAL DECK — CLEAR HOSTILES TO SUMMON LOCAL BOSS';
export const FLOOR_DESCENT_FOLEY_CUE = 'sector_floor_descent_gate_open';

export type SectorFloorStatus =
  'clearing' | 'descent_gate_open' | 'boss_telegraphing' | 'boss_active' | 'zone_cleared';

export type FloorTransitionDirection = 'cw' | 'ccw';

export interface FloorDifficultyProfile {
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly enemyHpMultiplier: number;
  readonly enemyDamageMult: number;
  readonly bossHpMultiplier: number;
  readonly bossDamageMult: number;
  readonly lootTierBonus: number;
}

export interface Sector1PacingProfile extends FloorDifficultyProfile {
  readonly zoneId: string;
  readonly campaignFloorIndex: number;
  readonly pacingBand: Sector1PacingBand;
  readonly isZone3BossFloor: boolean;
}

export type SectorFloorDescentEvent =
  | {
      readonly type: 'floorDescentGateOpened';
      readonly tick: number;
      readonly floorIndex: number;
      readonly nextFloorIndex: number;
      readonly totalFloors: number;
      readonly alert: string;
      readonly foleyCue: string;
    }
  | {
      readonly type: 'floorDescended';
      readonly tick: number;
      readonly fromFloor: number;
      readonly toFloor: number;
      readonly totalFloors: number;
      readonly floorSeed: number;
      readonly tilesetId: string;
      readonly sealedFloors: readonly number[];
      readonly transitionDirection: FloorTransitionDirection;
      readonly difficultyProfile: FloorDifficultyProfile;
    }
  | {
      readonly type: 'finalFloorBossTelegraphStarted';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly alert: string;
      readonly foleyCue: string;
      readonly telegraphSteps: number;
      readonly spawnTile: BossSpawnSelection;
      readonly clearanceEvent: SectorClearanceEvent;
    }
  | {
      readonly type: 'finalFloorBossSummoned';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly spawnTile: BossSpawnSelection;
      readonly clearanceEvent: SectorClearanceEvent;
    }
  | {
      readonly type: 'zoneBossDefeatedAndExtractionUnlocked';
      readonly tick: number;
      readonly floorIndex: number;
      readonly totalFloors: number;
      readonly extractionGateOpen: true;
      readonly guaranteedBossLoot: BossLootPayout | null;
      readonly clearanceEvents: readonly SectorClearanceEvent[];
    };

export interface SectorFloorDescentState {
  readonly zoneId: string;
  readonly tilesetId: string;
  readonly zoneSeed: number;
  readonly totalFloors: number;
  currentFloor: number;
  currentFloorSeed: number;
  sealedFloors: number[];
  floorStatus: SectorFloorStatus;
  descentGateOpen: boolean;
  extractionGateOpen: boolean;
  activeClearance: SectorClearanceState;
  totalHostilesDefeatedAcrossFloors: number;
  tick: number;
  hudAlert: string | null;
  foleyCue: string | null;
  difficultyProfile: FloorDifficultyProfile;
  readonly telegraphSteps: number;
  readonly minSpawnDistanceM: number | undefined;
  events: SectorFloorDescentEvent[];
}

export interface CreateSectorFloorDescentOptions {
  readonly zoneId: string;
  readonly tilesetId?: string;
  readonly zoneSeed: number;
  readonly totalFloors?: number;
  readonly initialFloor?: number;
  readonly initialHostiles?: number;
  readonly hostiles?: readonly HostileTrackingInput[];
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
}

export interface DescendToNextFloorOptions {
  readonly playerPos?: WorldPoint;
  readonly walkableTiles?: readonly WalkableTileCandidate[];
  readonly telegraphSteps?: number;
  readonly minSpawnDistanceM?: number;
}

export interface BacktrackAttemptResult {
  readonly allowed: boolean;
  readonly targetFloor: number;
  readonly currentFloor: number;
  readonly reason: 'NO_BACKTRACKING_SEALED_FLOOR' | 'FLOOR_NOT_REACHED' | null;
}

export interface SectorFloorDescentHudSnapshot {
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly floorLabel: string;
  readonly statusBanner: string;
  readonly descentGateOpen: boolean;
  readonly extractionGateOpen: boolean;
  readonly sealedFloorsCount: number;
  readonly clearance: SectorClearanceHudSnapshot;
}

function lerpRange(range: readonly [number, number], progress: number): number {
  return round3(range[0] + (range[1] - range[0]) * progress);
}

function isSector1PacingZoneId(zoneId: string): zoneId is Sector1PacingZoneId {
  return Object.hasOwn(SECTOR1_PACING, zoneId);
}

function clampFloorCount(floors: number): number {
  return Math.max(MIN_SECTOR_FLOORS, Math.min(MAX_SECTOR_FLOORS, Math.floor(floors)));
}

/**
 * Returns fixed floor counts (`3 / 4 / 5`) for Sector 1 zones (`corroded_noir`, `subdeck_media`,
 * `cyanotype_vault`), or deterministically picks 3..5 sequential floors for other zones from
 * `(seed, zoneId)` using a pure 32-bit integer hash, or clamps `overrideFloors` into `[3, 5]`.
 */
export function resolveZoneFloorCount(seed: number, zoneId: string, overrideFloors?: number): number {
  if (overrideFloors !== undefined && Number.isFinite(overrideFloors)) {
    return clampFloorCount(overrideFloors);
  }

  if (Object.hasOwn(SECTOR1_FIXED_FLOORS, zoneId)) {
    return SECTOR1_FIXED_FLOORS[zoneId as keyof typeof SECTOR1_FIXED_FLOORS];
  }

  let h = (seed | 0) ^ hashString(zoneId);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;

  const span = MAX_SECTOR_FLOORS - MIN_SECTOR_FLOORS + 1;
  return MIN_SECTOR_FLOORS + (h % span);
}

/**
 * Deterministically derives a distinct 32-bit unsigned seed for 1-based `floorIndex`
 * from `zoneSeed` so every sub-level generates a distinct layout with the same tileset.
 */
export function deriveFloorSeed(zoneSeed: number, floorIndex: number): number {
  const floor = Math.max(1, Math.floor(floorIndex)) | 0;
  let h = ((zoneSeed | 0) + Math.imul(floor, 0x9e3779b1)) | 0;
  h ^= floor << 16;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Computes the campaign-paced Sector 1 difficulty profile for `(zoneId, floorIndex)`.
 * Uses `SECTOR1_PACING` curves for `corroded_noir` (3 floors), `subdeck_media` (4 floors),
 * and `cyanotype_vault` (5 floors + Zone 3 Boss).
 */
export function computeSector1PacingProfile(
  zoneId: Sector1PacingZoneId | (string & {}),
  floorIndex: number,
  totalFloorsOverride?: number,
): Sector1PacingProfile {
  if (!isSector1PacingZoneId(zoneId)) {
    const safeTotal =
      totalFloorsOverride !== undefined && Number.isFinite(totalFloorsOverride)
        ? Math.max(1, Math.floor(totalFloorsOverride))
        : DEFAULT_SECTOR_FLOORS;
    const base = computeGenericFloorDifficultyProfile(floorIndex, safeTotal);
    return {
      ...base,
      zoneId,
      campaignFloorIndex: base.floorIndex,
      pacingBand: 'tactical_ramp',
      isZone3BossFloor: false,
    };
  }

  const curve = SECTOR1_PACING[zoneId];
  const safeTotal =
    totalFloorsOverride !== undefined && Number.isFinite(totalFloorsOverride)
      ? Math.max(1, Math.floor(totalFloorsOverride))
      : curve.floors;
  const safeFloor = Number.isFinite(floorIndex)
    ? Math.max(1, Math.min(safeTotal, Math.floor(floorIndex)))
    : 1;
  const progress = safeTotal > 1 ? (safeFloor - 1) / (safeTotal - 1) : 1;
  const isFinalFloor = safeFloor === safeTotal;

  return {
    zoneId,
    floorIndex: safeFloor,
    totalFloors: safeTotal,
    campaignFloorIndex: curve.campaignFloorOffset + safeFloor,
    pacingBand: curve.pacingBand,
    isFinalFloor,
    isZone3BossFloor: zoneId === 'cyanotype_vault' && isFinalFloor,
    enemyHpMultiplier: lerpRange(curve.enemyHpRange, progress),
    enemyDamageMult: lerpRange(curve.enemyDamageRange, progress),
    bossHpMultiplier: lerpRange(curve.bossHpRange, progress),
    bossDamageMult: lerpRange(curve.bossDamageRange, progress),
    lootTierBonus: curve.lootTierOffset + (safeFloor - 1),
  };
}

function computeGenericFloorDifficultyProfile(
  floorIndex: number,
  totalFloors: number,
): FloorDifficultyProfile {
  const safeTotal = Math.max(1, Math.floor(totalFloors));
  const safeFloor = Number.isFinite(floorIndex)
    ? Math.max(1, Math.min(safeTotal, Math.floor(floorIndex)))
    : 1;
  const progress = safeTotal > 1 ? (safeFloor - 1) / (safeTotal - 1) : 1;

  return {
    floorIndex: safeFloor,
    totalFloors: safeTotal,
    isFinalFloor: safeFloor === safeTotal,
    enemyHpMultiplier: round3(1 + progress * 0.5),
    enemyDamageMult: round3(0.9 + progress * 0.3),
    bossHpMultiplier: round3(1 + progress * 0.5),
    bossDamageMult: round3(1 + progress * 0.35),
    lootTierBonus: safeFloor - 1,
  };
}

/**
 * Computes the monotonic per-floor escalation curve from floor `1` to `totalFloors`.
 * When `zoneId` is a Sector 1 zone, applies the campaign-paced Sector 1 curve.
 */
export function computeFloorDifficultyProfile(
  floorIndex: number,
  totalFloors: number,
  zoneId?: string,
): FloorDifficultyProfile {
  if (zoneId !== undefined && isSector1PacingZoneId(zoneId)) {
    return computeSector1PacingProfile(zoneId, floorIndex, totalFloors);
  }
  return computeGenericFloorDifficultyProfile(floorIndex, totalFloors);
}
