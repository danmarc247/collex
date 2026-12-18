/**
 * Every number of the actors view in one place: scales, blend times, locomotion speeds, crowd
 * limits, label lifetimes. Times are in seconds unless the name ends in Steps (60 per second).
 * Changing a value here is a feel change (skill game-feel): it needs a clip and the owner's eye.
 */
import type { CharacterId } from '../../../engine/assets/manifest';
import type { TierName } from '../../../engine/quality';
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
  enforcer: 1.15,
  heretic: 1.0,
  understudy: 1.9,
};

/** Which character mesh each enemy kind wears. The understudy borrows the enforcer's costume. */
export const ENEMY_MESH: Record<Exclude<EnemyKind, 'drone'>, CharacterId> = {
  standin: 'standin',
  runner: 'runner',
  enforcer: 'enforcer',
  heretic: 'heretic',
  understudy: 'enforcer',
};

export const ELITE_SCALE = 1.12;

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
/** Dissolve level a Second Take stand-in is drawn at (0 solid .. 1 gone): visibly full of holes. */
export const STAND_IN_DISSOLVE = 0.38;
/** Procedural flinch on hits that do not stagger: lean (radians) and recovery time. */
export const FLINCH = { lean: 0.22, time: 0.16 } as const;
/** Corpses dissolve into grey foam over their last this-many steps. */
export const DISSOLVE_STEPS = 60;

export const CROWD = {
  /** Beyond this distance from the focus, mixers update every `farEvery` frames. */
  farDistance: 22,
  farEvery: 3,
  /** Drones beyond this distance from the focus are not drawn. */
  hideDistance: 40,
} as const;

/**
 * What the camera can see: an actor is drawn when its bounding sphere is inside the camera
 * frustum and within `enter` metres of the focus; it stays drawn until it leaves the frustum
 * inflated by `margin` or goes beyond `leave` metres (hysteresis, so figures do not flicker
 * at the edges). Hidden actors have no rig and run no mixer.
 */
export const VIEW_CULL = { enter: 34, leave: 40, radius: 1.2, margin: 3 } as const;

/**
 * Per tier: skinned figures drawn at full detail (nearest first, the player always), further
 * skinned figures on the decimated mesh, and how many of them cast real shadows. Everything
 * visible beyond full + lod is drawn as an instanced impostor in its idle pose.
 * Budget (GAME.md): this view's share is about 60 draw calls and 80k triangles on low.
 */
export const DETAIL: Record<TierName, { full: number; lod: number; shadows: number }> = {
  low: { full: 4, lod: 22, shadows: 2 },
  mid: { full: 12, lod: 36, shadows: 6 },
  high: { full: 24, lod: 48, shadows: 12 },
};

/** Grid cell of the vertex-clustering LOD, as a fraction of figure height. */
export const LOD_CELL = 0.065;

/** Contact shadow blob under each figure and the player's ground ring. */
export const GROUND = {
  blobRadius: 0.62,
  blobAlpha: 0.5,
  ringRadius: 0.95,
  ringColor: 0x18e0d0,
  ringGain: 0.9,
  capacity: 160,
} as const;

/** Procedural body motion on top of the clips. */
export const MOTION = {
  /** Forward lean per m/s of ground speed (radians), and its cap. */
  leanPerSpeed: 0.035,
  leanMax: 0.2,
  /** Roll into turns per rad/s of yaw rate, and its cap. */
  rollPerTurn: 0.035,
  rollMax: 0.16,
  /** Turn smoothing rates (1/s): how fast the drawn facing follows the simulated one. */
  turnPlayer: 28,
  turnEnemy: 12,
  /** Lean follows its target at this rate (1/s). */
  leanRate: 10,
  /** Squash on a hit: vertical squash and sideways bulge at the start of the flinch. */
  squash: 0.12,
  bulge: 0.07,
  /** A dissolving corpse slumps into a foam heap: final height and spread. */
  slumpHeight: 0.25,
  slumpSpread: 0.35,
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

/** Body albedo limits: figures keep a dark body under strong scene light (linear, after wetness). */
export const ALBEDO = { dim: 0.8, cap: 0.085, rimPower: 4.5, rimScale: 0.7, metalScale: 0.6 } as const;
