import type { BossPhase } from '../bossCadence';
import type { BossPatternId, BossSequencerStatus, BossTelegraphShape } from './patterns';

export interface BossTelegraphSegment {
  readonly kind: 'arc_ribbon' | 'halo_ring' | 'beam_ray' | 'fissure_branch';
  readonly index: number;
  readonly startX: number;
  readonly startZ: number;
  readonly endX: number;
  readonly endZ: number;
  readonly angle: number;
  readonly arcRad: number;
  readonly radiusMeters: number;
  readonly widthMeters: number;
}

export interface BossAttackInstance {
  readonly attackIndex: number;
  readonly pattern: BossPatternId;
  readonly phase: BossPhase;
  readonly callout: string;
  readonly shape: BossTelegraphShape;
  readonly originX: number;
  readonly originZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly angle: number;
  readonly windupTicks: number;
  readonly activeTicks: number;
  readonly recoveryTicks: number;
  readonly arcRad: number;
  readonly rangeMeters: number;
  readonly innerRadiusMeters: number;
  readonly widthMeters: number;
  readonly subCount: number;
  readonly damageMultiplier: number;
  readonly knockbackMeters: number;
  readonly segments: readonly BossTelegraphSegment[];
}

export type BossChoreographyEvent =
  | {
      readonly type: 'phase_transition';
      readonly tick: number;
      readonly from: BossPhase;
      readonly to: BossPhase;
      readonly hpRatio: number;
    }
  | {
      readonly type: 'telegraph_start';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
      readonly attack: BossAttackInstance;
    }
  | {
      readonly type: 'attack_active';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
      readonly attack: BossAttackInstance;
    }
  | {
      readonly type: 'attack_recover';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
    }
  | {
      readonly type: 'attack_end';
      readonly tick: number;
      readonly attackIndex: number;
      readonly pattern: BossPatternId;
      readonly phase: BossPhase;
    };

export interface BossChoreographyStepInput {
  /** Optional cadence selected by a sector-specific fight. */
  readonly phase?: BossPhase;
  readonly hp: number;
  readonly maxHp: number;
  readonly bossX: number;
  readonly bossZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly paused?: boolean;
}

export interface BossChoreographyStepResult {
  readonly tick: number;
  readonly phase: BossPhase;
  readonly status: BossSequencerStatus;
  readonly statusTick: number;
  readonly cooldownRemaining: number;
  readonly activeAttack: BossAttackInstance | null;
  readonly telegraphingAttack: BossAttackInstance | null;
  readonly events: readonly BossChoreographyEvent[];
}

export interface BossChoreographySnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly phase: BossPhase;
  readonly status: BossSequencerStatus;
  readonly statusTick: number;
  readonly cooldownRemaining: number;
  readonly attackCount: number;
  readonly cycleCount: number;
  readonly lastPattern: BossPatternId | null;
  readonly bag: readonly BossPatternId[];
  readonly currentAttack: BossAttackInstance | null;
  readonly phaseTransitions: readonly { tick: number; from: BossPhase; to: BossPhase }[];
}

export interface BossChoreographyState {
  seed: number;
  tick: number;
  phase: BossPhase;
  status: BossSequencerStatus;
  statusTick: number;
  cooldownRemaining: number;
  attackCount: number;
  cycleCount: number;
  lastPattern: BossPatternId | null;
  bag: BossPatternId[];
  currentAttack: BossAttackInstance | null;
  phaseTransitions: { tick: number; from: BossPhase; to: BossPhase }[];
}
