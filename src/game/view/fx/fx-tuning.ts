/**
 * Every number of the effects layer: particle presets, capacities per tier, telegraph and loot
 * colours, beam and ring sizes, light flashes. Effects are data; the modules only read this file.
 * Colours are the palette of GAME.md (night, sodium amber, industrial cyan, neon magenta, arterial
 * crimson, ochre oil, ultraviolet) plus white-hot for sparks.
 */
import type { TierName } from '../../../engine/quality';
import { Paint, type PaintId } from '../../../sim/events';
import type { EnemyKind } from '../../../sim/level/schema';
import { SHAPE } from './sprites';

export const PAL = {
  night: 0x07090c,
  amber: 0xffb347,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  ochre: 0xc8922a,
  uv: 0x7a3cff,
  white: 0xf2f6ff,
  blue: 0x3d8bff,
  foam: 0xb8bcc0,
  dust: 0x6a7078,
} as const;

/** Colour of each paint id (droplets and splat bursts). */
export const PAINT_COLOR: Record<PaintId, number> = {
  [Paint.NONE]: PAL.white,
  [Paint.CYAN]: PAL.cyan,
  [Paint.CRIMSON]: PAL.crimson,
  [Paint.OCHRE]: PAL.ochre,
  [Paint.AMBER]: PAL.amber,
  [Paint.WHITE]: 0xe8e8e8,
  [Paint.FOAM]: PAL.foam,
  [Paint.VOID]: 0x050505,
};

/** What an enemy kind "bleeds" when hit, before a splat event names the paint. */
export const BLEED: Record<EnemyKind, number> = {
  standin: PAL.crimson,
  runner: PAL.magenta,
  enforcer: PAL.ochre,
  heretic: PAL.uv,
  drone: PAL.white,
  understudy: PAL.crimson,
};

export interface ParticlePreset {
  count: number;
  shape: number;
  additive: boolean;
  color: number;
  colorJitter: number;
  /** Horizontal speed range (m/s) and upward speed range. */
  speed: readonly [number, number];
  up: readonly [number, number];
  /** Full width of the throw cone in radians (2 PI all around). */
  spread: number;
  /** Start position jitter (m). */
  jitter: number;
  life: readonly [number, number];
  size: readonly [number, number];
  /** Size multiplier at end of life. */
  grow: number;
  alpha: number;
  gravity: number;
  drag: number;
  /** Stick to the floor on landing (paint) instead of bouncing. */
  stick: boolean;
  /** Seconds of velocity drawn as streak length; 0 = round billboard. */
  stretch: number;
  /** Brightness multiplier (additive) or albedo multiplier (alpha). */
  hot: number;
}

const P = (
  p: Partial<ParticlePreset> & Pick<ParticlePreset, 'count' | 'shape' | 'color'>,
): ParticlePreset => ({
  additive: false,
  colorJitter: 0.2,
  speed: [1, 3],
  up: [0.5, 2],
  spread: Math.PI * 2,
  jitter: 0.1,
  life: [0.3, 0.6],
  size: [0.1, 0.2],
  grow: 1,
  alpha: 1,
  gravity: 9.8,
  drag: 1,
  stick: false,
  stretch: 0,
  hot: 1,
  ...p,
});

export const PARTICLES = {
  /** Thick neon paint flung along the hit direction. */
  paint: P({
    count: 12,
    shape: SHAPE.drop,
    color: PAL.crimson,
    speed: [2.5, 6.5],
    up: [1.5, 4.0],
    spread: 1.0,
    life: [0.5, 0.9],
    size: [0.035, 0.085],
    gravity: 16,
    drag: 0.6,
    stick: true,
    stretch: 0.035,
    hot: 1.0,
  }),
  /** Big kill burst of paint. */
  paintKill: P({
    count: 22,
    shape: SHAPE.drop,
    color: PAL.crimson,
    speed: [2, 7.5],
    up: [2, 5.5],
    spread: Math.PI * 2,
    jitter: 0.3,
    life: [0.6, 1.1],
    size: [0.04, 0.11],
    gravity: 16,
    drag: 0.5,
    stick: true,
    stretch: 0.035,
    hot: 1.0,
  }),
  /** White-hot sparks (drones, metal, static). */
  sparks: P({
    count: 18,
    shape: SHAPE.streak,
    additive: true,
    color: 0xffe2b0,
    speed: [4, 11],
    up: [1, 5],
    spread: Math.PI * 2,
    life: [0.18, 0.45],
    size: [0.03, 0.06],
    gravity: 12,
    drag: 1.5,
    stretch: 0.05,
    hot: 4,
  }),
  staticSparks: P({
    count: 30,
    shape: SHAPE.bolt,
    additive: true,
    color: PAL.blue,
    speed: [3, 9],
    up: [0.5, 3],
    spread: Math.PI * 2,
    life: [0.15, 0.35],
    size: [0.06, 0.1],
    gravity: 2,
    drag: 2,
    stretch: 0.08,
    hot: 5,
  }),
  /** Muzzle flash core and its sparks. */
  muzzle: P({
    count: 1,
    shape: SHAPE.dot,
    additive: true,
    color: PAL.amber,
    speed: [0, 0],
    up: [0, 0],
    jitter: 0,
    life: [0.05, 0.06],
    size: [0.26, 0.32],
    grow: 1.4,
    gravity: 0,
    hot: 4,
  }),
  muzzleSparks: P({
    count: 8,
    shape: SHAPE.streak,
    additive: true,
    color: PAL.amber,
    speed: [8, 16],
    up: [-0.5, 1],
    spread: 0.6,
    jitter: 0.02,
    life: [0.06, 0.14],
    size: [0.03, 0.05],
    gravity: 0,
    drag: 4,
    stretch: 0.03,
    hot: 4,
  }),
  /** Explosion: fireball, embers and smoke. */
  fireball: P({
    count: 6,
    shape: SHAPE.puff,
    additive: true,
    color: PAL.amber,
    speed: [0.5, 2.5],
    up: [0.5, 2],
    jitter: 0.8,
    life: [0.25, 0.45],
    size: [0.8, 1.3],
    grow: 1.7,
    gravity: -1,
    drag: 2,
    hot: 2,
  }),
  smoke: P({
    count: 8,
    shape: SHAPE.puff,
    color: 0x1c1e22,
    speed: [0.3, 1.5],
    up: [0.8, 2],
    jitter: 1.0,
    life: [0.9, 1.6],
    size: [1.0, 1.6],
    grow: 2.2,
    alpha: 0.7,
    gravity: -0.6,
    drag: 1.2,
  }),
  /** Dodge dust and wet splash. */
  dust: P({
    count: 7,
    shape: SHAPE.puff,
    color: PAL.dust,
    speed: [0.6, 1.8],
    up: [0.2, 0.7],
    jitter: 0.3,
    life: [0.35, 0.6],
    size: [0.35, 0.55],
    grow: 1.8,
    alpha: 0.45,
    gravity: 0.5,
    drag: 3,
  }),
  splash: P({
    count: 6,
    shape: SHAPE.drop,
    color: 0x9ab4c8,
    speed: [0.6, 1.8],
    up: [1.2, 2.4],
    jitter: 0.15,
    life: [0.22, 0.38],
    size: [0.03, 0.06],
    alpha: 0.8,
    gravity: 14,
    drag: 0.5,
    stretch: 0.02,
    hot: 1.2,
  }),
  /** Corpse turning to foam. */
  foam: P({
    count: 10,
    shape: SHAPE.puff,
    color: 0x8a8e92,
    speed: [0.2, 0.8],
    up: [0.2, 0.8],
    jitter: 0.5,
    life: [0.5, 0.9],
    size: [0.18, 0.34],
    grow: 1.5,
    alpha: 0.6,
    gravity: 0.6,
    drag: 2,
  }),
  /** Breaking props: grey chips. */
  debris: P({
    count: 12,
    shape: SHAPE.drop,
    color: 0x5a5650,
    speed: [1.5, 5],
    up: [2, 5],
    life: [0.5, 0.9],
    size: [0.05, 0.12],
    gravity: 18,
    drag: 0.4,
    hot: 1,
  }),
  /** Loot pop and pickup glints, tinted by tier. */
  glint: P({
    count: 10,
    shape: SHAPE.streak,
    additive: true,
    color: PAL.white,
    speed: [0.3, 1.2],
    up: [1.5, 3.5],
    jitter: 0.2,
    life: [0.3, 0.6],
    size: [0.02, 0.035],
    stretch: 0.05,
    gravity: 1.5,
    drag: 1,
    hot: 3,
  }),
  /** Paint flecks thrown off a swing ribbon, tangential, small and fast. */
  fleck: P({
    count: 4,
    shape: SHAPE.streak,
    additive: true,
    color: PAL.cyan,
    colorJitter: 0.1,
    speed: [5, 9],
    up: [0.2, 1.5],
    spread: 0.5,
    jitter: 0.05,
    life: [0.12, 0.24],
    size: [0.012, 0.022],
    gravity: 9,
    drag: 2.5,
    stretch: 0.04,
    hot: 3,
  }),
  /** Impact: a few white-hot streaks and a tiny flash ring at the point of contact. */
  impact: P({
    count: 7,
    shape: SHAPE.streak,
    additive: true,
    color: 0xfff0d8,
    speed: [5, 12],
    up: [0.5, 3.5],
    spread: 1.6,
    jitter: 0.04,
    life: [0.08, 0.2],
    size: [0.012, 0.024],
    gravity: 14,
    drag: 2,
    stretch: 0.045,
    hot: 4,
  }),
  /** Footstep ripple on wet ground: a faint ring that spreads and fades. */
  ripple: P({
    count: 1,
    shape: SHAPE.ring,
    additive: true,
    color: 0x7fa6b8,
    speed: [0, 0],
    up: [0, 0],
    jitter: 0,
    life: [0.32, 0.4],
    size: [0.12, 0.14],
    grow: 2.6,
    gravity: 0,
    hot: 0.5,
  }),
  impactRing: P({
    count: 1,
    shape: SHAPE.ring,
    additive: true,
    color: 0xfff0d8,
    speed: [0, 0],
    up: [0, 0],
    jitter: 0,
    life: [0.09, 0.1],
    size: [0.18, 0.2],
    grow: 3.2,
    gravity: 0,
    hot: 2.4,
  }),
  /** Gun smoke curling off the muzzle. */
  muzzleSmoke: P({
    count: 3,
    shape: SHAPE.puff,
    color: 0x2a2e34,
    speed: [0.3, 1.0],
    up: [0.2, 0.6],
    spread: 0.8,
    jitter: 0.05,
    life: [0.4, 0.7],
    size: [0.14, 0.22],
    grow: 2.4,
    alpha: 0.5,
    gravity: -0.4,
    drag: 2.5,
  }),
  /** Telegraph strike flash dust. */
  slamDust: P({
    count: 16,
    shape: SHAPE.puff,
    color: 0x4a4e54,
    speed: [2, 5],
    up: [0.2, 0.8],
    jitter: 0.4,
    life: [0.4, 0.7],
    size: [0.4, 0.7],
    grow: 1.6,
    alpha: 0.55,
    gravity: 0.5,
    drag: 3,
  }),
} as const satisfies Record<string, ParticlePreset>;

export const CAPACITY: Record<
  TierName,
  { particles: number; sprites: number; decals: number; beams: number; lights: number }
> = {
  low: { particles: 420, sprites: 640, decals: 96, beams: 48, lights: 2 },
  mid: { particles: 900, sprites: 1200, decals: 160, beams: 96, lights: 3 },
  high: { particles: 1500, sprites: 1900, decals: 220, beams: 128, lights: 3 },
};

export const TELEGRAPH = {
  /** Crimson fill and amber-on-black hazard tape along the border. */
  color: 0xd1123f,
  stripe: 0xffb347,
  alpha: 0.9,
  /** Width of the tape border in local units (fraction of the radius or half width). */
  tape: 0.1,
  /** Steps the strike flash stays after the fill completes. */
  flashSteps: 8,
  /** Ground offset so decals sit above the floor and its paint. */
  lift: 0.035,
  /** Width of line telegraphs (lunges, shots), metres. */
  lineWidth: 1.1,
  /** Arcs narrower than this (radians) draw as a line. */
  lineBelow: 0.35,
} as const;

export const SWING = {
  /** Seconds a swing trail lives; the sweep takes `sweep` of it. */
  life: 11 / 60,
  sweep: 0.45,
  height: 1.0,
  /** Ribbon: radial band from `inner` to 1 of the reach; a thin bright line near the tip. */
  inner: 0.86,
  alpha: 0.9,
  gain: 2.6,
  /** Paint flecks thrown per swing (at points along the arc). */
  flecks: 3,
  color: {
    halberd: PAL.cyan,
    baton: PAL.blue,
    shotgun: PAL.amber,
    rifle: PAL.white,
    proptool: PAL.magenta,
  } as Record<string, number>,
};

export const SHOCK = {
  explosion: { color: PAL.amber, radius: 1.3, life: 0.45, gain: 3 },
  static: { color: PAL.blue, radius: 1.1, life: 0.35, gain: 3.5 },
  slam: { color: 0xffd9a0, radius: 1.0, life: 0.35, gain: 2 },
  elite: { color: PAL.crimson, radius: 2.2, life: 0.5, gain: 3 },
  exit: { color: PAL.cyan, radius: 3.0, life: 1.0, gain: 2.5 },
  dodge: { color: 0x9ab4c8, radius: 0.9, life: 0.3, gain: 1.2 },
} as const;

/** Tier colours if the item module does not export them (it does: TIER_COLORS wins). */
export const FALLBACK_TIER_COLORS = [0xb8c0c8, 0x3d8bff, 0xffd23d, 0xff7a1a, 0xd1123f, 0xe8e8ff] as const;
/** Ground ring shape per tier 1..6: so tier never reads by colour alone. */
export const TIER_RING_SIDES = [0, -2, 3, 4, 5, -5] as const; // 0 circle, -2 double ring, n polygon, -5 star

export const BEAM = {
  height: 3.4,
  coreRadius: 0.022,
  glowRadius: 0.08,
  /** Brightness at Compliance 0 and its gain at 100. */
  base: 0.7,
  complianceGain: 0.9,
  ringRadius: 0.5,
  /** Floating icon above item drops: height, size, bob. */
  iconHeight: 1.05,
  iconSize: 0.16,
  pulse: 2.4,
  /** Tier 6: chromatic split offset (m) and jitter rate. */
  splitOffset: 0.07,
  jitterRate: 23,
};

export const DROP = {
  /** Steps of the pop-out arc, and its height. */
  arcSteps: 18,
  arcHeight: 0.9,
  arcSlide: 0.55,
  restHeight: 0.12,
  bob: 0.05,
  bobRate: 2.2,
  spin: 0.9,
};

export const LIGHTS = {
  muzzle: { color: PAL.amber, intensity: 18, distance: 7, life: 0.07 },
  explosion: { color: PAL.amber, intensity: 60, distance: 11, life: 0.35 },
  static: { color: PAL.blue, intensity: 40, distance: 9, life: 0.25 },
  zap: { color: PAL.cyan, intensity: 14, distance: 6, life: 0.1 },
  height: 1.3,
} as const;

export const PROJECTILE = {
  height: 1.1,
  zap: { color: PAL.cyan, len: 1.3, width: 0.32, hot: 4 },
  pellet: { color: PAL.amber, len: 0.7, width: 0.09, hot: 4 },
  round: { color: 0xd8f8ff, len: 3.2, width: 0.08, hot: 6, after: 7, afterAlpha: 0.22 },
  canister: { color: PAL.ochre, len: 1.1, width: 0.22, hot: 1.8, arc: 2.4 },
  slug: { color: 0xfff0d0, len: 1.0, width: 0.16, hot: 4 },
} as const;
