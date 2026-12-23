/** Enemy elemental ailment identifiers. */
export type EnemyAilmentId = 'burn' | 'poison' | 'shock' | 'cryo';

export const ENEMY_AILMENT_IDS: readonly EnemyAilmentId[] = ['burn', 'poison', 'shock', 'cryo'] as const;

/** Trigger kinds capable of participating in elemental combo detonations. */
export type ComboTriggerKind = EnemyAilmentId | 'impact';

/** Cross-elemental combo detonation identifiers. */
export type ComboDetonationId = 'thermal_shock' | 'overload' | 'volatile_slag' | 'corrosive_melt' | 'shatter';

export const COMBO_DETONATION_IDS: readonly ComboDetonationId[] = [
  'overload',
  'volatile_slag',
  'thermal_shock',
  'corrosive_melt',
  'shatter',
] as const;

export interface EnemyAilmentDef {
  readonly id: EnemyAilmentId;
  readonly threshold: number;
  readonly decayPerStep: number;
  readonly decayDelaySteps: number;
  readonly durationSteps: number;
  readonly maxStacks: number;
  readonly tickIntervalSteps: number;
  readonly dotPerStack: number;
  readonly moveSpeedMult: number;
  readonly actionSpeedMult: number;
  readonly incomingDamageMultPerStack: number;
  readonly incomingDamageMultCap: number;
  readonly immunitySteps: number;
}

export interface ComboDetonationDef {
  readonly id: ComboDetonationId;
  readonly label: string;
  readonly pair: readonly [EnemyAilmentId, ComboTriggerKind];
  readonly aoeRadius: number;
  readonly cooldownSteps: number;
  readonly baseDamage: number;
  readonly healthScalePct: number;
  readonly secondaryShare: number;
  readonly cloudDurationSteps: number;
  readonly cloudTickIntervalSteps: number;
  readonly cloudDamagePerTick: number;
  readonly vulnerabilityBonus: number;
  readonly vulnerabilityDurationSteps: number;
}

export interface EnemyAilmentSlot {
  buildup: number;
  active: boolean;
  stacks: number;
  remainingSteps: number;
  tickTimer: number;
  immunitySteps: number;
  sinceBuildupSteps: number;
}

export interface EnemyAilmentRecord {
  slots: Record<EnemyAilmentId, EnemyAilmentSlot>;
  resists: Record<EnemyAilmentId, number>;
  comboCooldowns: Record<ComboDetonationId, number>;
  corrosiveMeltSteps: number;
  corrosiveMeltBonus: number;
}

export interface EnemyAilmentSnapshotEntry {
  active: boolean;
  buildup: number;
  threshold: number;
  stacks: number;
  remainingSteps: number;
  immunitySteps: number;
}

export interface EnemyAilmentsSnapshot {
  ailments: Record<EnemyAilmentId, EnemyAilmentSnapshotEntry>;
  comboCooldowns: Record<ComboDetonationId, number>;
  moveSpeedMult: number;
  actionSpeedMult: number;
  incomingDamageMult: number;
  corrosiveMeltSteps: number;
}

export interface ComboDetonationResult {
  combo: ComboDetonationId;
  label: string;
  entity: number;
  trigger: ComboTriggerKind;
  consumed: readonly EnemyAilmentId[];
  x: number;
  z: number;
  radius: number;
  damage: number;
  affectedEntities: number[];
  cooldownSteps: number;
  cloudEntity?: number;
}

export interface ApplyEnemyAilmentResult {
  applied: boolean;
  activated: boolean;
  buildup: number;
  stacks: number;
  combo: ComboDetonationResult | null;
}

export interface VolatileSlagCloudSnapshot {
  entity: number;
  x: number;
  z: number;
  radius: number;
  remainingSteps: number;
  tickTimer: number;
  damagePerTick: number;
  sourceEntity: number;
}

export type EnemyAilmentSimEvent =
  | {
      type: 'enemyAilmentBuildup';
      entity: number;
      ailment: EnemyAilmentId;
      buildup: number;
      threshold: number;
      source?: string;
    }
  | {
      type: 'enemyAilmentApply';
      entity: number;
      ailment: EnemyAilmentId;
      stacks: number;
      durationSteps: number;
    }
  | {
      type: 'enemyAilmentTick';
      entity: number;
      ailment: EnemyAilmentId;
      stacks: number;
      damage: number;
    }
  | {
      type: 'enemyAilmentExpire';
      entity: number;
      ailment: EnemyAilmentId;
    }
  | ({ type: 'ailmentCombo' } & ComboDetonationResult)
  | {
      type: 'slagCloudSpawn';
      cloudEntity: number;
      sourceEntity: number;
      x: number;
      z: number;
      radius: number;
      durationSteps: number;
      damagePerTick: number;
    }
  | {
      type: 'slagCloudTick';
      cloudEntity: number;
      x: number;
      z: number;
      radius: number;
      damage: number;
      affectedEntities: number[];
    }
  | {
      type: 'slagCloudExpire';
      cloudEntity: number;
      x: number;
      z: number;
    };

/** Persistent corrosive/thermal AoE hazard spawned by Poison + Burn Volatile Slag combos. */
