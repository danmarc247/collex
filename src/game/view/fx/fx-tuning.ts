/**
 * Every number of the effects layer: particle presets, capacities per tier, telegraph and loot
 * colours, beam and ring sizes, light flashes. Effects are data; the modules only read this file.
 * Colours are the palette of GAME.md (night, sodium amber, industrial cyan, neon magenta, arterial
 * crimson, ochre oil, ultraviolet) plus white-hot for sparks.
 */
import type { TierName } from '../../../engine/quality';
import { PAL } from './particlePresets';

export { BLEED, PAINT_COLOR, PAL, PARTICLES, type ParticlePreset } from './particlePresets';

export const CAPACITY: Record<
  TierName,
  { particles: number; sprites: number; decals: number; beams: number; lights: number }
> = {
  minimal: { particles: 200, sprites: 320, decals: 48, beams: 24, lights: 1 },
  low: { particles: 420, sprites: 640, decals: 96, beams: 48, lights: 2 },
  mid: { particles: 900, sprites: 1200, decals: 160, beams: 96, lights: 3 },
  high: { particles: 1400, sprites: 1800, decals: 200, beams: 120, lights: 3 },
  ultra: { particles: 1800, sprites: 2200, decals: 240, beams: 144, lights: 4 },
};

export const TELEGRAPH = {
  /** Hazard red and amber of the stripes and the outline. */
  color: 0xff2a1a,
  stripe: 0xffb347,
  alpha: 0.85,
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
  life: 14 / 60,
  sweep: 0.45,
  height: 1.05,
  inner: 0.3,
  alpha: 0.98,
  gain: 4.5,
  color: {
    halberd: PAL.cyan,
    baton: PAL.blue,
    shotgun: PAL.amber,
    rifle: PAL.white,
    proptool: PAL.magenta,
  } as Record<string, number>,
};

/** Tier colours if the item module does not export them (it does: TIER_COLORS wins). */
export const FALLBACK_TIER_COLORS = [0xb8c0c8, 0x3d8bff, 0xffd23d, 0xff7a1a, 0xd1123f, 0xe8e8ff] as const;
/** Ground ring shape per tier 1..6: so tier never reads by colour alone. */
export const TIER_RING_SIDES = [0, -2, 3, 4, 5, -5] as const; // 0 circle, -2 double ring, n polygon, -5 star

export interface DropTierVisual {
  readonly beamHeightScale: number;
  readonly beamRadiusScale: number;
  readonly glowGain: number;
  readonly coreGain: number;
  readonly ringRadiusScale: number;
  readonly ringAlpha: number;
  readonly impactBurst: boolean;
}

/** Per-tier drop glow, beam, and ground ring visual curve (tiers 1..6). */
export const DROP_TIER_VISUALS: Record<1 | 2 | 3 | 4 | 5 | 6, DropTierVisual> = {
  1: {
    beamHeightScale: 0,
    beamRadiusScale: 0,
    glowGain: 0.12,
    coreGain: 0,
    ringRadiusScale: 0.55,
    ringAlpha: 0.18,
    impactBurst: false,
  },
  2: {
    beamHeightScale: 0.42,
    beamRadiusScale: 0.65,
    glowGain: 0.42,
    coreGain: 0.55,
    ringRadiusScale: 0.78,
    ringAlpha: 0.45,
    impactBurst: false,
  },
  3: {
    beamHeightScale: 0.78,
    beamRadiusScale: 0.85,
    glowGain: 0.76,
    coreGain: 1.0,
    ringRadiusScale: 0.95,
    ringAlpha: 0.72,
    impactBurst: false,
  },
  4: {
    beamHeightScale: 1.15,
    beamRadiusScale: 1.05,
    glowGain: 1.08,
    coreGain: 1.45,
    ringRadiusScale: 1.12,
    ringAlpha: 0.88,
    impactBurst: false,
  },
  5: {
    beamHeightScale: 1.55,
    beamRadiusScale: 1.28,
    glowGain: 1.45,
    coreGain: 1.9,
    ringRadiusScale: 1.32,
    ringAlpha: 0.96,
    impactBurst: false,
  },
  6: {
    beamHeightScale: 2.15,
    beamRadiusScale: 1.65,
    glowGain: 1.95,
    coreGain: 2.5,
    ringRadiusScale: 1.65,
    ringAlpha: 1.0,
    impactBurst: true,
  },
} as const;

export function dropTierVisual(tier: number): DropTierVisual {
  const t = Math.min(6, Math.max(1, Math.round(tier))) as 1 | 2 | 3 | 4 | 5 | 6;
  return DROP_TIER_VISUALS[t];
}

export const BEAM = {
  height: 4.2,
  coreRadius: 0.05,
  glowRadius: 0.24,
  /** Brightness at Compliance 0 and its gain at 100. */
  base: 0.7,
  complianceGain: 0.9,
  ringRadius: 0.55,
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
