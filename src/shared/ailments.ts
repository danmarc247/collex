/** Ailments on enemies: names, flags and the events that report them. No dependencies. */

export type EnemyAilmentId = 'burn' | 'poison' | 'shock' | 'cryo';

/** One flag per ailment. A frame and the shaders of the bodies carry the active ones as their sum. */
export const AILMENT_BIT = { burn: 1, poison: 2, shock: 4, cryo: 8 } as const satisfies Record<
  EnemyAilmentId,
  number
>;

/** What can set off a combo. */
export type ComboTriggerKind = EnemyAilmentId | 'impact';

export type ComboDetonationId = 'thermal_shock' | 'overload' | 'volatile_slag' | 'corrosive_melt' | 'shatter';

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
  affectedEntities: readonly number[];
  cooldownSteps: number;
  cloudEntity?: number;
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
  | { type: 'enemyAilmentExpire'; entity: number; ailment: EnemyAilmentId }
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
      affectedEntities: readonly number[];
    }
  | { type: 'slagCloudExpire'; cloudEntity: number; x: number; z: number };
