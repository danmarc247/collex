/**
 * Every number of the actors view in one place: scales, blend times, locomotion speeds, crowd
 * limits, label lifetimes. Times are in seconds unless the name ends in Steps (60 per second).
 * Changing a value here is a feel change (skill game-feel): it needs a clip and the owner's eye.
 */
import type { CharacterId } from '../../../engine/assets/manifest';
import { ELITE_SIZE, KIND_SIZE } from '../../../sim/enemies/speciesBody';
import type { EnemyKind } from '../../../sim/level';

/** Height the player stands at, in metres (GAME.md, Look, Scale). */
export const PLAYER_HEIGHT = 1.7;

/**
 * Size of each enemy kind relative to the player's 1.7 m. The final scale of a model is
 * PLAYER_HEIGHT / CHARACTERS[mesh].height * this factor (* ELITE_SCALE for elites).
 */
export const ENEMY_SIZE: Readonly<Record<Exclude<EnemyKind, 'drone'>, number>> = KIND_SIZE;

/** Which character mesh each enemy kind wears. The understudy borrows the enforcer's costume. */
export const ENEMY_MESH: Record<Exclude<EnemyKind, 'drone'>, CharacterId> = {
  standin: 'standin',
  runner: 'runner',
  enforcer: 'enforcer',
  heretic: 'heretic',
  understudy: 'enforcer',
};

export const ELITE_SCALE = ELITE_SIZE;
/** How large a boss is drawn, as a share of the height in its file: at the end of a Zone, and as the guard of a floor. */
export const BOSS_SIZE = { zone: 1.25, floor: 1.2 } as const;

/** Size factor of an enemy figure. The sim calls the guard of a floor an elite boss. */
export function figureSize(kind: Exclude<EnemyKind, 'drone'>, elite: boolean): number {
  if (kind === 'understudy') return ENEMY_SIZE.understudy * (elite ? BOSS_SIZE.floor : BOSS_SIZE.zone);
  return ENEMY_SIZE[kind] * (elite ? ELITE_SCALE : 1);
}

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

/** Locomotion speeds of a figure: clip ground speeds and the time-scale range. */
export interface LocoTable {
  readonly walkRunSplit: number;
  readonly clipSpeed: Readonly<Record<string, number>>;
  readonly minScale: number;
  readonly maxScale: number;
}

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
 * K-04's locomotion (animate.ts, hero-rig.ts): ground speed each clip covers at timeScale 1 on the
 * hero's long legs with the stride warped by `stride`, measured from the stance foot's speed in
 * the hero capture harness. Clip speed = actual speed / this, so the planted foot does not slide.
 */
export const HERO_LOCO = {
  walkRunSplit: 2.5,
  /** Stride warp for walking (and backing up) and for running and strafing. */
  stride: { walk: 0.85, back: 2.2, run: 1 },
  clipSpeed: {
    Walking_A: 1.45,
    Walking_Backwards: 1.75,
    Running_A: 5.2,
    Running_Strafe_Left: 4.25,
    Running_Strafe_Right: 4.25,
  } as Record<string, number>,
  minScale: 0.6,
  maxScale: 2.0,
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
  /**
   * Enemy and corpse figures are built only within `buildDistance` of the focus and go back to the
   * rig pool beyond `releaseDistance` (hysteresis), so the scene holds the visible crowd, not the
   * level's population. Between the two a figure is kept but out of the scene graph.
   */
  buildDistance: 30,
  releaseDistance: 36,
  /** Figures of each kind built while loading: a crowd of 50 appears without cloning any. */
  prewarm: 16,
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
  max: 24,
} as const;
/** Loot labels for item drops within this distance of the focus. */
export const LOOT_LABEL_RANGE = 12;
export const LOOT_LABEL_HEIGHT = 1.1;

/**
 * Unit K-04's body (hero-rig.ts), in metres, T-pose bind: lean 7.5-head proportions for a 1.7 m
 * figure (head unit 0.227 m; the bubble helmet is a little larger). Lengths are bone to child bone.
 */
export const HERO_BODY = {
  /** Pelvis height; hip joints sit `hip` from it. */
  hipsY: 0.95,
  spine: 0.1,
  chest: 0.2,
  /** Chest to the base of the skull (helmet pivot). */
  neck: 0.215,
  /** Shoulder joint from the chest bone: [out, up]. */
  shoulder: [0.172, 0.165] as const,
  upperArm: 0.28,
  foreArm: 0.255,
  wrist: 0.035,
  /** Weapon slot offset from the hand, as a share of the source rig's offset. */
  slotScale: 0.6,
  /** Hip joint from the pelvis: [out, up]. */
  hip: [0.09, -0.045] as const,
  thigh: 0.425,
  shin: 0.395,
  toe: 0.1,
  /** Boot sole: height of the sole under heel and toe tip, heel behind the ankle, tip past the toes joint. */
  sole: 0.0,
  heel: 0.065,
  toeTip: 0.1,
  /**
   * Body contacts with the floor (lying, kneeling): radius around each joint (m). The soles are
   * contacts too. Helmet centre is given in the head bone's bind frame [x, up, forward].
   */
  contact: { hips: 0.11, chest: 0.12, helmet: 0.135, knee: 0.06, elbow: 0.05, hand: 0.045 },
  helmet: [0, 0.118, 0.012] as const,
  /** The source counts as standing (foot lifts apply) while its pelvis is above this share of rest. */
  standingHips: 0.6,
  /** Source pelvis height share (of rest) below which the body tilts to lie flat (full below the first). */
  lying: [0.45, 0.62] as const,
  /**
   * Foot lift (both feet off the floor) in metres per source-rig unit, and its cap (m). The source
   * clips bounce like a cartoon; a lean figure keeps a short flight phase.
   */
  liftScale: 0.45,
  maxLift: 0.12,
  /** Stride warping (leg IK reach scaled fore-aft and sideways): blend time (s) toward the locomotion state's value. */
  strideBlend: 0.12,
  /**
   * Two-handed grip: distance (source-rig units) of the clip's left palm from the weapon axis at
   * which the left hand is fully on the fore-grip, and at which it lets go.
   */
  gripHold: [0.36, 0.6] as const,
} as const;

/** K-04's coat-tails: panel shape (heroCoat.ts coatPoint) and the verlet rope that swings it. */
export const HERO_COAT = {
  /** Waist height of the panel's top edge and its length down to the hem (m). */
  top: 1.045,
  length: 0.64,
  /** Panel spans this arc around the body, from the back seam to the side (radians from -Z). */
  arc: [0.2, 1.38] as const,
  /** Ellipse half sizes around the body at the waist [side, back] and their growth to the hem. */
  radius: [0.178, 0.142] as const,
  flare: [0.06, 0.075] as const,
  /** Extra sweep backward at the hem (m, quadratic down the panel). */
  back: 0.05,
  thickness: 0.011,
  /** Velocity kept per 1/60 s (air drag), gravity (m/s2), pull toward the rest shape per 1/60 s. */
  damping: 0.8,
  gravity: 9.8,
  iterations: 3,
  /** Each joint has a rest pull and maximum displacement (m). Keep the waist firmer than the hem. */
  joints: [
    { stiffness: 0.48, tether: 0.06 },
    { stiffness: 0.32, tether: 0.13 },
    { stiffness: 0.2, tether: 0.21 },
    { stiffness: 0.11, tether: 0.3 },
    { stiffness: 0.05, tether: 0.4 },
  ],
  /** Collision radii around thigh and shin axes, and the lowest hem height (m). */
  thighR: 0.125,
  shinR: 0.1,
  floor: 0.02,
} as const;

/** Dodge afterimages (mid and high tier): ghost copies left along the roll. */
export const AFTERIMAGE = { count: 3, everySteps: 4, life: 0.22, color: 0x18e0d0 } as const;
