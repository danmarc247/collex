import type { EnemyKind } from '../../../sim/level';
import { Paint, type PaintId } from '../../../sim/world/events';
import { BREAKUP_PARTICLES } from './breakupParticles.data';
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
    count: 14,
    shape: SHAPE.drop,
    color: PAL.crimson,
    speed: [2.5, 7],
    up: [1.5, 4.5],
    spread: 1.1,
    life: [0.5, 0.9],
    size: [0.09, 0.2],
    gravity: 16,
    drag: 0.6,
    stick: true,
    stretch: 0.035,
    hot: 1.6,
  }),
  /** Big kill burst of paint. */
  paintKill: P({
    count: 26,
    shape: SHAPE.drop,
    color: PAL.crimson,
    speed: [2, 8],
    up: [2, 6],
    spread: Math.PI * 2,
    jitter: 0.3,
    life: [0.6, 1.1],
    size: [0.1, 0.26],
    gravity: 16,
    drag: 0.5,
    stick: true,
    stretch: 0.035,
    hot: 1.6,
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
    life: [0.06, 0.07],
    size: [0.9, 1.0],
    grow: 1.6,
    gravity: 0,
    hot: 5,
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
    size: [1.4, 2.2],
    grow: 1.8,
    gravity: -1,
    drag: 2,
    hot: 3,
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
    count: 12,
    shape: SHAPE.puff,
    color: PAL.foam,
    speed: [0.2, 1],
    up: [0.3, 1.2],
    jitter: 0.5,
    life: [0.5, 1.0],
    size: [0.3, 0.6],
    grow: 1.6,
    alpha: 0.85,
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
  // Broken furniture: `breakupParticles.data.ts`.
  landDust: P(BREAKUP_PARTICLES.landDust),
  ventSteam: P(BREAKUP_PARTICLES.ventSteam),
  dyingLamp: P(BREAKUP_PARTICLES.dyingLamp),
  /** Breaking metal props: dark steel shards. */
  debrisMetal: P({
    count: 12,
    shape: SHAPE.drop,
    color: 0x6c7480,
    colorJitter: 0.2,
    speed: [2.0, 6.0],
    up: [2.0, 5.4],
    jitter: 0.18,
    life: [0.4, 0.8],
    size: [0.05, 0.1],
    gravity: 20,
    drag: 0.4,
    stretch: 0.03,
    hot: 1.3,
  }),
  /** Breaking electronic props: bright cyan/ice glass shards. */
  debrisGlass: P({
    count: 14,
    shape: SHAPE.streak,
    additive: true,
    color: 0x7ce8e0,
    colorJitter: 0.15,
    speed: [2.2, 6.5],
    up: [1.8, 5.0],
    jitter: 0.18,
    life: [0.35, 0.7],
    size: [0.04, 0.09],
    gravity: 16,
    drag: 0.5,
    stretch: 0.035,
    hot: 2.2,
  }),
  /** Loot pop and pickup glints, tinted by tier. */
  glint: P({
    count: 10,
    shape: SHAPE.dot,
    additive: true,
    color: PAL.white,
    speed: [0.3, 1.2],
    up: [1, 3],
    jitter: 0.2,
    life: [0.3, 0.6],
    size: [0.06, 0.12],
    gravity: 1.5,
    drag: 1,
    hot: 3,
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
