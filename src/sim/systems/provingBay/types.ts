/** State, input, events and snapshots of the bay. */

import type { ProvingAilment, ProvingMode, ProvingVec2 } from './modes.data';

export interface ProvingBayBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ProvingTarget {
  readonly id: string;
  readonly entityId: number;
  readonly index: number;
  readonly mode: ProvingMode;
  readonly elite: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hp: number;
  readonly maxHp: number;
  shield: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  hitFlashSteps: number;
  lastHitTick: number;
  defeated: boolean;
  ailmentBuildup: Record<ProvingAilment, number>;
  ailmentActiveSteps: Record<ProvingAilment, number>;
  ailmentProcs: Record<ProvingAilment, number>;
}

export interface ProvingDamageSample {
  readonly tick: number;
  readonly amount: number;
  readonly crit: boolean;
  readonly targetId: string;
}

export interface ProvingTelemetry {
  readonly rollingDps: number;
  readonly windowDamage: number;
  readonly peakCrit: number;
  readonly totalHits: number;
  readonly totalCritHits: number;
  readonly totalDamage: number;
  readonly activeAilments: readonly ProvingAilment[];
  readonly ailmentBuildup: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentProcs: Readonly<Record<ProvingAilment, number>>;
  readonly totalAilmentProcs: number;
}

export interface ProvingBaySafetyFlags {
  readonly inBay: boolean;
  readonly noStimConsumption: boolean;
  readonly noDeathPenalty: boolean;
  readonly noScripLoss: boolean;
  readonly rapidEnergyRestore: boolean;
}

export type ProvingResetReason = 'idle_timeout' | 'console_reset' | 'mode_change';

export type ProvingSafetyReason = 'fatal_hp_prevented' | 'stim_preserved' | 'energy_restored';

export type ProvingBayEvent =
  | {
      readonly type: 'provingModeChanged';
      readonly tick: number;
      readonly mode: ProvingMode;
      readonly targetCount: number;
    }
  | {
      readonly type: 'provingHit';
      readonly tick: number;
      readonly targetId: string;
      readonly amount: number;
      readonly shieldAbsorbed: number;
      readonly hpDamage: number;
      readonly crit: boolean;
      readonly killed: boolean;
    }
  | {
      readonly type: 'provingAilmentProc';
      readonly tick: number;
      readonly targetId: string;
      readonly ailment: ProvingAilment;
      readonly procCount: number;
    }
  | {
      readonly type: 'provingReset';
      readonly tick: number;
      readonly reason: ProvingResetReason;
      readonly mode: ProvingMode;
    }
  | {
      readonly type: 'provingTelemetry';
      readonly tick: number;
      readonly mode: ProvingMode;
      readonly rollingDps: number;
      readonly peakCrit: number;
      readonly totalHits: number;
      readonly totalAilmentProcs: number;
      readonly activeAilments: readonly ProvingAilment[];
    }
  | {
      readonly type: 'provingSafetyTrigger';
      readonly tick: number;
      readonly reason: ProvingSafetyReason;
    };

export interface ProvingBayOptions {
  readonly seed?: number;
  readonly initialMode?: ProvingMode;
  readonly center?: ProvingVec2;
  readonly halfExtents?: ProvingVec2;
  readonly entrance?: ProvingVec2;
  readonly bounds?: ProvingBayBounds;
}

export interface ProvingBayState {
  readonly seed: number;
  tick: number;
  mode: ProvingMode;
  readonly center: ProvingVec2;
  readonly bounds: ProvingBayBounds;
  readonly entrance: ProvingVec2;
  targets: ProvingTarget[];
  idleSteps: number;
  damageSamples: ProvingDamageSample[];
  /** Frozen readout published by the last hit, step, mode change or reset. */
  telemetry?: ProvingTelemetry;
  peakCrit: number;
  totalHits: number;
  totalCritHits: number;
  totalDamage: number;
  ailmentProcs: Record<ProvingAilment, number>;
  totalAilmentProcs: number;
  wasInsideBay: boolean;
  rapidEnergyRestore: boolean;
  safety: ProvingBaySafetyFlags;
  pendingEvents: ProvingBayEvent[];
  events: ProvingBayEvent[];
}

export interface ProvingHitInput {
  readonly amount: number;
  readonly crit?: boolean;
  readonly critMult?: number;
  readonly ignoreArmor?: boolean;
  readonly ailments?: Partial<Record<ProvingAilment, number>>;
}

export interface ProvingHitResult {
  readonly targetId: string;
  readonly effectiveDamage: number;
  readonly shieldAbsorbed: number;
  readonly hpDamage: number;
  readonly crit: boolean;
  readonly killed: boolean;
  readonly proccedAilments: readonly ProvingAilment[];
  readonly telemetry: ProvingTelemetry;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingPlayerInput {
  readonly x: number;
  readonly z: number;
  readonly energy?: number;
  readonly energyMax?: number;
}

export interface ProvingStepInput {
  readonly player?: ProvingPlayerInput;
  readonly hits?: ReadonlyArray<{ readonly targetId: string; readonly hit: ProvingHitInput }>;
}

export interface ProvingStepResult {
  readonly tick: number;
  readonly mode: ProvingMode;
  readonly resetTriggered: boolean;
  readonly telemetry: ProvingTelemetry;
  readonly safety: ProvingBaySafetyFlags;
  readonly playerEnergy: number | null;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingPlayerState {
  readonly x: number;
  readonly z: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly scrip: number;
  readonly stims: number;
  readonly dead: boolean;
}

export interface ProvingPlayerDamageResult {
  readonly player: ProvingPlayerState;
  readonly damageTaken: number;
  readonly deathPrevented: boolean;
  readonly scripLost: number;
  readonly teleportedToEntrance: boolean;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingStimResult {
  readonly player: ProvingPlayerState;
  readonly used: boolean;
  readonly consumed: boolean;
  readonly healed: number;
  readonly events: readonly ProvingBayEvent[];
}

export interface ProvingTargetSnapshot {
  readonly id: string;
  readonly entityId: number;
  readonly index: number;
  readonly mode: ProvingMode;
  readonly elite: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  readonly hitFlashSteps: number;
  readonly hitFlashIntensity: number;
  readonly lastHitTick: number;
  readonly defeated: boolean;
  readonly ailmentBuildup: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentActiveSteps: Readonly<Record<ProvingAilment, number>>;
  readonly ailmentProcs: Readonly<Record<ProvingAilment, number>>;
}

export interface ProvingBaySnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly mode: ProvingMode;
  readonly idleSteps: number;
  readonly idleResetSteps: number;
  readonly center: ProvingVec2;
  readonly bounds: ProvingBayBounds;
  readonly entrance: ProvingVec2;
  readonly targets: readonly ProvingTargetSnapshot[];
  readonly telemetry: ProvingTelemetry;
  readonly safety: ProvingBaySafetyFlags;
}
