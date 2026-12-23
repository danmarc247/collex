import type { Entity } from 'koota';
import type {
  BossAttackInstance,
  BossChoreographyState,
  BossPatternId,
  BossPhase,
} from '../../ai/bossChoreography';
import type { Act2BossPatternId, Act2EnemyKind } from '../../enemies/act2FoundryRoster';
import type { LateBossZoneId } from '../../enemies/lateZoneBosses';
import type { Sector2ZoneId } from '../../enemies/sector2Roster';
import type { Sector1ZoneBossId, Sector2CapstonePatternId } from './specs';

export interface Sector2BossAddSpawnRequest {
  readonly bossEntity: number;
  readonly zoneId: Sector2ZoneId;
  readonly addKind: Act2EnemyKind;
  readonly count: number;
  readonly originX: number;
  readonly originZ: number;
  readonly level: number;
}

/** A live boss attack that hits this step; `enemies.ts` drains and applies them for every sector. */
export interface BossAttackEffect {
  readonly bossEntity: number;
  readonly bossArchetype: string;
  readonly capstonePattern: Sector2CapstonePatternId | BossPatternId;
  readonly attack: BossAttackInstance;
  readonly damage: number;
  readonly knockbackMeters: number;
  readonly ailment: 'burn' | 'shock' | null;
  readonly isVortexPull: boolean;
  readonly firstActiveStep: boolean;
}

export interface PhaseShiftKnockbackImpulse {
  readonly tick: number;
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId | Sector2ZoneId | LateBossZoneId;
  readonly bossArchetype?: string;
  readonly bossName: string;
  readonly fromPhase: BossPhase;
  readonly toPhase: BossPhase;
  readonly originX: number;
  readonly originZ: number;
  readonly radiusMeters: number;
  readonly knockbackMeters: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly invulnTicks: number;
  readonly hpRatio: number;
}

export interface PhaseShiftRingTelegraph {
  readonly kind: 'phase_shift_ring';
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId;
  readonly sector2ZoneId?: Sector2ZoneId;
  readonly bossArchetype?: string;
  readonly ringAccentHex?: number;
  readonly phase: BossPhase;
  readonly originX: number;
  readonly originZ: number;
  readonly radiusMeters: number;
  readonly remainingTicks: number;
  readonly totalTicks: number;
  readonly progress: number;
  readonly active: boolean;
}

export interface LiveBossAttackTelegraph {
  readonly kind: 'boss_attack';
  readonly entity: number;
  readonly zoneId: Sector1ZoneBossId;
  readonly sector2ZoneId?: Sector2ZoneId;
  readonly bossArchetype?: string;
  readonly capstonePattern?: Sector2CapstonePatternId;
  readonly phase: BossPhase;
  readonly attack: BossAttackInstance;
  readonly progress: number;
  readonly active: boolean;
}

export interface LiveBossChoreographyState {
  /** See `RegisterLiveBossOptions.external`. */
  external?: boolean;
  readonly entity: Entity;
  sector: 1 | 2 | 3 | 4 | 5;
  /** False when nothing named the zone and `zoneId` is only the fallback. */
  zoneKnown: boolean;
  zoneId: Sector1ZoneBossId;
  sector2ZoneId: Sector2ZoneId | null;
  lateZoneId: LateBossZoneId | null;
  bossArchetype: string;
  bossName: string;
  isCapstone: boolean;
  shockwaveRadiusMeters: number;
  shockwaveKnockbackMeters: number;
  ringAccentHex: number;
  phase: BossPhase;
  invulnTicks: number;
  phase2Triggered: boolean;
  phase3Triggered: boolean;
  sequencer: BossChoreographyState;
  activeCapstonePattern: Sector2CapstonePatternId | null;
  activeAct2Pattern: Act2BossPatternId | null;
  lastPhaseShiftKnockback: PhaseShiftKnockbackImpulse | null;
  phaseShiftHistory: PhaseShiftKnockbackImpulse[];
  activePhaseShiftRing: PhaseShiftRingTelegraph | null;
  activeAttackTelegraph: LiveBossAttackTelegraph | null;
}
