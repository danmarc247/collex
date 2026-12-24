/**
 * The one table from simulation state to animation clip, per actor type (skill game-feel).
 * All nine characters share the 41-joint rig and the 51 clip names of ANIMS.medium.
 * Simulation state selects the clip; clips never drive gameplay.
 */
import type { WeaponClass } from '../../../sim/items';
import type { EnemyKind } from '../../../sim/level';
import { CHASSIS_GAIT, type GaitTable, HOUND_GAIT } from './gait';

export type ClipName = string;

/** Player idle by weapon class: combat-ready stance or an aim hold for guns. */
export const PLAYER_IDLE: Record<WeaponClass, ClipName> = {
  halberd: '2H_Melee_Idle',
  baton: 'Idle_Combat',
  shotgun: '2H_Ranged_Aiming',
  rifle: '2H_Ranged_Aiming',
  proptool: 'Idle_Combat',
};

/** Player attack clip by weapon class and combo index 0..2. */
export const PLAYER_ATTACK: Record<WeaponClass, readonly [ClipName, ClipName, ClipName]> = {
  halberd: ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'],
  baton: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Stab'],
  shotgun: ['2H_Ranged_Shoot', '2H_Ranged_Shoot', '2H_Ranged_Shoot'],
  rifle: ['2H_Ranged_Shoot', '2H_Ranged_Shoot', '2H_Ranged_Shoot'],
  proptool: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Stab'],
};

/** Locomotion by direction of travel relative to facing. */
export const LOCOMOTION = {
  walk: 'Walking_A',
  run: 'Running_A',
  back: 'Walking_Backwards',
  strafeLeft: 'Running_Strafe_Left',
  strafeRight: 'Running_Strafe_Right',
} as const;

/** Dodge by roll direction relative to facing. */
export const DODGE_CLIP = {
  forward: 'Dodge_Forward',
  back: 'Dodge_Backward',
  left: 'Dodge_Left',
  right: 'Dodge_Right',
} as const;

export const HIT_CLIPS = ['Hit_A', 'Hit_B'] as const;
export const DEATH_CLIPS = ['Death_A', 'Death_B'] as const;

export type SkinnedEnemy = Exclude<EnemyKind, 'drone'>;

export interface EnemyAnimSet {
  /** Asleep: bored extras between takes. One is picked per enemy from its seed. */
  asleep: readonly ClipName[];
  /** Awake but not moving. */
  idle: ClipName;
  /** Attack clip by Enemy.attack index (wraps). Wind-up plays its start slowed, strike the rest. */
  attack: readonly ClipName[];
  stagger: ClipName;
  /** Getting up from a lying or sitting pose when the pack wakes. */
  wake: ClipName;
}

export const ENEMY_ANIM: Record<SkinnedEnemy, EnemyAnimSet> = {
  standin: {
    asleep: ['Lie_Idle', 'Sit_Chair_Idle', 'Idle_B', 'Unarmed_Idle'],
    idle: 'Unarmed_Idle',
    attack: ['1H_Melee_Attack_Chop', 'Unarmed_Melee_Attack_Punch_A'],
    stagger: 'Hit_B',
    wake: 'Spawn_Ground',
  },
  runner: {
    asleep: ['Sit_Chair_Idle', 'Lie_Idle', 'Idle_B'],
    idle: 'Idle_Combat',
    attack: ['1H_Melee_Attack_Stab'],
    stagger: 'Hit_A',
    wake: 'Spawn_Ground',
  },
  enforcer: {
    asleep: ['Idle', 'Idle_B'],
    idle: '2H_Melee_Idle',
    attack: ['2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'],
    stagger: 'Block_Hit',
    wake: 'Taunt',
  },
  heretic: {
    asleep: ['Idle_B', 'Spellcast_Long'],
    idle: 'Idle',
    attack: ['Throw', 'Spellcast_Shoot'],
    stagger: 'Hit_B',
    wake: 'Spellcast_Raise',
  },
  understudy: {
    asleep: ['Idle'],
    idle: '2H_Melee_Idle',
    attack: ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', 'Spellcast_Summon'],
    stagger: 'Block_Hit',
    wake: 'Taunt',
  },
};

/** Clips, death and gait of a figure that does not move like the others of its kind. */
export interface EnemyAnimStyle {
  readonly set: EnemyAnimSet;
  readonly death: ClipName;
  readonly gait: GaitTable;
}

/** Four-legged enemies: the clips of anim_hound.glb on the runner's skeleton. */
export const HOUND_STYLE: EnemyAnimStyle = {
  set: {
    asleep: ['Hound_Asleep'],
    idle: 'Hound_Idle',
    attack: ['Hound_Pounce'],
    stagger: 'Hound_Hit',
    wake: 'Hound_Wake',
  },
  death: 'Hound_Death',
  gait: HOUND_GAIT,
};

/** Every clip an enemy kind can play. */
export function enemyClips(kind: SkinnedEnemy): Set<ClipName> {
  const a = ENEMY_ANIM[kind];
  return new Set([
    ...a.asleep,
    a.idle,
    ...CHASSIS_GAIT.gaits.map((g) => g.clip),
    ...a.attack,
    a.stagger,
    a.wake,
    ...HIT_CLIPS,
    ...DEATH_CLIPS,
  ]);
}

/** Asleep clips that need getting up (played as the wake clip when the pack wakes). */
export const LOW_POSES: ReadonlySet<ClipName> = new Set(['Lie_Idle', 'Sit_Chair_Idle']);

/** Hub vendors: how they rest, and what they do `repeat` times in a row while they work. */
export const VENDOR_ANIM: Record<
  'merchant' | 'gaffer' | 'supervisor',
  { loop: ClipName; aside: ClipName; repeat: number }
> = {
  merchant: { loop: 'Idle_B', aside: 'Interact', repeat: 6 },
  gaffer: { loop: 'Idle', aside: 'Use_Item', repeat: 5 },
  supervisor: { loop: 'Idle_B', aside: 'Interact', repeat: 7 },
};

/** Hub extras between scenes, chosen by the prop they settle at. */
export const EXTRA_ANIM = {
  chair: 'Sit_Chair_Idle',
  lying: 'Lie_Idle',
  standing: 'Idle_B',
  cheer: 'Cheer',
} as const;

/**
 * Summary for the report and the README: state -> clip.
 * Player: idle -> PLAYER_IDLE[weapon]; move -> walk/run/back/strafe by speed and direction;
 * attack -> PLAYER_ATTACK[weapon][combo] time-warped to attackSteps; dodge -> DODGE_CLIP by roll
 * direction; hit -> Hit_A/Hit_B; dead -> Death_A/Death_B held on the last frame.
 * Enemy: idle -> asleep pick or idle; chase -> gait by speed (gait.ts); windup -> attack clip start,
 * slowed over the wind-up steps; strike -> the rest of the clip, fast; recover -> idle blend;
 * stagger -> stagger clip; frozen -> pose held; dead/corpse -> Death clip then held, then dissolve.
 */
