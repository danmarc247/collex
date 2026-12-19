/**
 * Every number of the actors view in one place: scales, blend times, locomotion speeds, crowd
 * limits, label lifetimes. Times are in seconds unless the name ends in Steps (60 per second).
 * Changing a value here is a feel change (skill game-feel): it needs a clip and the owner's eye.
 */
import type { CharacterId } from '../../../engine/assets/manifest';
import type { EnemyKind } from '../../../sim/level/schema';

/** Height the player stands at, in metres (GAME.md, Look, Scale). */
export const PLAYER_HEIGHT = 1.7;

/**
 * Size of each enemy kind relative to the player's 1.7 m. The final scale of a model is
 * PLAYER_HEIGHT / CHARACTERS[mesh].height * this factor (* ELITE_SCALE for elites).
 */
export const ENEMY_SIZE: Record<Exclude<EnemyKind, 'drone'>, number> = {
  standin: 0.9,
  runner: 0.95,
  enforcer: 1.24,
  heretic: 1.04,
  understudy: 2.45,
};

/** Which character mesh each enemy kind wears. The understudy borrows the enforcer's costume. */
export const ENEMY_MESH: Record<Exclude<EnemyKind, 'drone'>, CharacterId> = {
  standin: 'standin',
  runner: 'runner',
  enforcer: 'enforcer',
  heretic: 'heretic',
  understudy: 'enforcer',
};

export const ELITE_SCALE = 1.52;

export const BLEND = {
  /** Default cross-fade between two states. GAME.md asks 0.15 to 0.25; snappy states go lower. */
  base: 0.18,
  /** Into an attack or a dodge: the input must show within two frames. */
  snap: 0.08,
  /** Into a hit reaction or stagger. */
  hit: 0.06,
  /** Into death. */
  death: 0.12,
  /** Between locomotion clips (walk, run, strafe). */
  loco: 0.2,
  /** Waking up from a lying or sitting pose. */
  wake: 0.25,
} as const;

export const LOCO = {
  /** Below this speed (m/s) the walk cycle plays, above it the run cycle. */
  walkRunSplit: 2.5,
  /** Below this speed (m/s) an actor counts as standing. */
  still: 0.15,
  /**
   * Ground speed each clip covers at timeScale 1 for a 1.7 m figure, in m/s. Clip speed is
   * actual speed / this * (1.7 / figure height), so feet do not slide.
   */
  clipSpeed: {
    Walking_A: 1.75,
    Walking_B: 1.6,
    Walking_Backwards: 1.4,
    Running_A: 5.2,
    Running_B: 5.0,
    Running_Strafe_Left: 4.4,
    Running_Strafe_Right: 4.4,
  } as Record<string, number>,
  /** Clip speed is clamped to this range so a slow shuffle still animates. */
  minScale: 0.55,
  maxScale: 1.7,
} as const;

/**
 * Fraction (0..1) of each attack clip at which the blow lands. Attack clips are time-warped so
 * this frame coincides with the simulation's first active step.
 */
export const IMPACT_AT: Record<string, number> = {
  '2H_Melee_Attack_Slice': 0.42,
  '2H_Melee_Attack_Chop': 0.45,
  '2H_Melee_Attack_Spin': 0.4,
  '1H_Melee_Attack_Slice_Diagonal': 0.38,
  '1H_Melee_Attack_Chop': 0.42,
  '1H_Melee_Attack_Stab': 0.36,
  '2H_Ranged_Shoot': 0.18,
  '1H_Ranged_Shoot': 0.18,
  Unarmed_Melee_Attack_Punch_A: 0.4,
  Unarmed_Melee_Attack_Kick: 0.45,
  Spellcast_Shoot: 0.45,
  Spellcast_Summon: 0.5,
  Spellcast_Long: 0.55,
  Throw: 0.45,
};
export const IMPACT_DEFAULT = 0.4;

/** Death clips play at this speed from the death step, then hold their last frame. */
export const DEATH_SPEED = 1.15;

/** Hit flash on a struck actor: starts at 1 and fades over this many seconds. */
export const FLASH_TIME = 0.12;
/** Procedural flinch on hits that do not stagger: lean (radians) and recovery time. */
export const FLINCH = { lean: 0.22, time: 0.16 } as const;
/** Corpses dissolve into grey foam over their last this-many steps. */
export const DISSOLVE_STEPS = 60;

export const CROWD = {
  /**
   * Characters on screen beyond the tier's `crowdFull` nearest advance their animation every
   * `farEvery` frames (30 poses a second at 60 fps). It was every 4th frame for everything past
   * the nearest 40, which showed as 15 fps stutter in any larger fight.
   */
  farEvery: 2,
  /** Characters outside the camera's view advance every `offscreenEvery` frames. */
  offscreenEvery: 6,
  /** Radius of the sphere tested against the view, in metres (covers weapon reach and shadow). */
  viewRadius: 2.5,
  /** Beyond this distance actors are hidden. */
  hideDistance: 30,
} as const;

/** Hub vendors stand this far behind their station, facing out of it. */
export const VENDOR_BACK = 0.9;
/** Vendors turn to face the player within this range (m). */
export const VENDOR_NOTICE = 4.5;
/** Extras in the hub: how many, and how far from their prop they settle. */
export const EXTRAS = { min: 3, max: 5, offset: 0.6, cheerPeriod: [21, 37] as const } as const;

/** Floating texts: lifetime in seconds and rise in CSS pixels over that time. */
export const FLOATS = {
  life: 50 / 60,
  rise: 46,
  /** Height above the ground where a number starts (m). */
  height: 2.0,
  /** At most this many alive; the oldest give way. */
  max: 48,
} as const;
/** Loot labels for item drops within this distance of the focus. */
export const LOOT_LABEL_RANGE = 12;
export const LOOT_LABEL_HEIGHT = 1.1;

/** Dodge afterimages (mid and high tier): ghost copies left along the roll. */
export const AFTERIMAGE = { count: 3, everySteps: 4, life: 0.22, color: 0x18e0d0 } as const;
