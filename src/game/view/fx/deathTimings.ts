/**
 * Deterministic, Zero-Allocation Boss & Rare Enemy Death Choreography Sequencer.
 *
 * Pure TypeScript pose/FX evaluator (zero `three`, zero renderer/shader/DOM dependencies).
 * Evaluates 4-beat Boss death choreographies (2.10–2.40 s) and snappy Rare enemy death
 * choreographies (0.50–0.70 s) into a caller-supplied `DeathChoreographyFrame` scratch object.
 */

export const BOSS_DEATH_ARCHETYPES = [
  'ochre_sovereign',
  'cobalt_leviathan',
  'chrome_dreadnought',
  'ink_colossus',
  'masked_wraith',
  'pale_sovereign',
] as const;

export type BossDeathArchetype = (typeof BOSS_DEATH_ARCHETYPES)[number];

export const RARE_DEATH_VARIANTS = [
  'sheared_scanline_collapse',
  'filigree_ink_unravel',
  'capacitor_arc_shortout',
  'thermal_slag_meltdown',
] as const;

export type RareDeathVariant = (typeof RARE_DEATH_VARIANTS)[number];

export type DeathChoreographyPhase = 'lock' | 'overload' | 'collapse' | 'dissolve' | 'done';

export interface DeathChoreographyFrame {
  phase: DeathChoreographyPhase;
  progress: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  tiltRad: number;
  jitterX: number;
  jitterZ: number;
  emissiveHex: number;
  emissiveStrength: number;
  ditherReveal: number;
  shockwaveRadius: number;
  lootEjectNow: boolean;
  stainRadius: number;
  foleyCue: string | null;
}

export const MAX_DEATH_EMISSIVE_STRENGTH = 0.92;

interface BossDeathSpec {
  readonly durationS: number;
  readonly emissiveHex: number;
  readonly baseEmissive: number;
  readonly peakEmissive: number;
  readonly tiltMaxRad: number;
  readonly collapseScaleX: number;
  readonly collapseScaleY: number;
  readonly collapseScaleZ: number;
  readonly overloadSwell: number;
  readonly jitterAmp: number;
  readonly jitterFreqX: number;
  readonly jitterFreqZ: number;
  readonly shockwaveMax: number;
  readonly stainMax: number;
  readonly foleyPrefix: string;
}

interface RareDeathSpec {
  readonly durationS: number;
  readonly emissiveHex: number;
  readonly baseEmissive: number;
  readonly peakEmissive: number;
  readonly tiltMaxRad: number;
  readonly overloadScaleX: number;
  readonly overloadScaleY: number;
  readonly overloadScaleZ: number;
  readonly collapseScaleX: number;
  readonly collapseScaleY: number;
  readonly collapseScaleZ: number;
  readonly jitterAmp: number;
  readonly jitterFreqX: number;
  readonly jitterFreqZ: number;
  readonly shockwaveMax: number;
  readonly stainMax: number;
  readonly foleyPrefix: string;
}

export const BOSS_SPECS: Readonly<Record<BossDeathArchetype, BossDeathSpec>> = {
  ochre_sovereign: {
    durationS: 2.15,
    emissiveHex: 0xc8a258,
    baseEmissive: 0.16,
    peakEmissive: 0.86,
    tiltMaxRad: 0.42,
    collapseScaleX: 1.22,
    collapseScaleY: 0.34,
    collapseScaleZ: 1.18,
    overloadSwell: 0.12,
    jitterAmp: 0.045,
    jitterFreqX: 54,
    jitterFreqZ: 67,
    shockwaveMax: 4.2,
    stainMax: 2.6,
    foleyPrefix: 'boss_death_ochre',
  },
  cobalt_leviathan: {
    durationS: 2.25,
    emissiveHex: 0x18e0d0,
    baseEmissive: 0.18,
    peakEmissive: 0.88,
    tiltMaxRad: -0.36,
    collapseScaleX: 1.28,
    collapseScaleY: 0.29,
    collapseScaleZ: 1.08,
    overloadSwell: 0.15,
    jitterAmp: 0.05,
    jitterFreqX: 62,
    jitterFreqZ: 49,
    shockwaveMax: 4.8,
    stainMax: 2.9,
    foleyPrefix: 'boss_death_cobalt',
  },
  chrome_dreadnought: {
    durationS: 2.4,
    emissiveHex: 0xff2442,
    baseEmissive: 0.2,
    peakEmissive: 0.92,
    tiltMaxRad: 0.52,
    collapseScaleX: 1.3,
    collapseScaleY: 0.38,
    collapseScaleZ: 1.24,
    overloadSwell: 0.14,
    jitterAmp: 0.06,
    jitterFreqX: 71,
    jitterFreqZ: 59,
    shockwaveMax: 5.2,
    stainMax: 3.1,
    foleyPrefix: 'boss_death_chrome',
  },
  ink_colossus: {
    durationS: 2.3,
    emissiveHex: 0xb088ff,
    baseEmissive: 0.15,
    peakEmissive: 0.84,
    tiltMaxRad: 0.3,
    collapseScaleX: 1.34,
    collapseScaleY: 0.24,
    collapseScaleZ: 1.34,
    overloadSwell: 0.18,
    jitterAmp: 0.04,
    jitterFreqX: 46,
    jitterFreqZ: 53,
    shockwaveMax: 4.5,
    stainMax: 3.4,
    foleyPrefix: 'boss_death_ink',
  },
  masked_wraith: {
    durationS: 2.1,
    emissiveHex: 0xffb347,
    baseEmissive: 0.17,
    peakEmissive: 0.85,
    tiltMaxRad: -0.48,
    collapseScaleX: 1.16,
    collapseScaleY: 0.31,
    collapseScaleZ: 0.92,
    overloadSwell: 0.11,
    jitterAmp: 0.055,
    jitterFreqX: 78,
    jitterFreqZ: 83,
    shockwaveMax: 3.9,
    stainMax: 2.3,
    foleyPrefix: 'boss_death_wraith',
  },
  pale_sovereign: {
    durationS: 2.35,
    emissiveHex: 0xd4f4ff,
    baseEmissive: 0.2,
    peakEmissive: 0.9,
    tiltMaxRad: 0.26,
    collapseScaleX: 1.25,
    collapseScaleY: 0.28,
    collapseScaleZ: 1.25,
    overloadSwell: 0.16,
    jitterAmp: 0.038,
    jitterFreqX: 65,
    jitterFreqZ: 73,
    shockwaveMax: 5.5,
    stainMax: 3.2,
    foleyPrefix: 'boss_death_pale',
  },
};

export const RARE_SPECS: Readonly<Record<RareDeathVariant, RareDeathSpec>> = {
  sheared_scanline_collapse: {
    durationS: 0.56,
    emissiveHex: 0x18e0d0,
    baseEmissive: 0.22,
    peakEmissive: 0.88,
    tiltMaxRad: 0.28,
    overloadScaleX: 1.26,
    overloadScaleY: 0.88,
    overloadScaleZ: 0.86,
    collapseScaleX: 1.45,
    collapseScaleY: 0.18,
    collapseScaleZ: 0.78,
    jitterAmp: 0.055,
    jitterFreqX: 96,
    jitterFreqZ: 64,
    shockwaveMax: 2.4,
    stainMax: 1.35,
    foleyPrefix: 'rare_death_scanline',
  },
  filigree_ink_unravel: {
    durationS: 0.66,
    emissiveHex: 0xb088ff,
    baseEmissive: 0.18,
    peakEmissive: 0.82,
    tiltMaxRad: -0.34,
    overloadScaleX: 0.88,
    overloadScaleY: 1.18,
    overloadScaleZ: 0.88,
    collapseScaleX: 0.72,
    collapseScaleY: 0.22,
    collapseScaleZ: 0.72,
    jitterAmp: 0.032,
    jitterFreqX: 58,
    jitterFreqZ: 72,
    shockwaveMax: 2.1,
    stainMax: 1.85,
    foleyPrefix: 'rare_death_filigree',
  },
  capacitor_arc_shortout: {
    durationS: 0.52,
    emissiveHex: 0x3d8bff,
    baseEmissive: 0.24,
    peakEmissive: 0.91,
    tiltMaxRad: 0.22,
    overloadScaleX: 1.12,
    overloadScaleY: 1.08,
    overloadScaleZ: 1.12,
    collapseScaleX: 1.22,
    collapseScaleY: 0.25,
    collapseScaleZ: 1.22,
    jitterAmp: 0.075,
    jitterFreqX: 118,
    jitterFreqZ: 131,
    shockwaveMax: 2.8,
    stainMax: 1.15,
    foleyPrefix: 'rare_death_capacitor',
  },
  thermal_slag_meltdown: {
    durationS: 0.7,
    emissiveHex: 0xff6a1f,
    baseEmissive: 0.2,
    peakEmissive: 0.9,
    tiltMaxRad: 0.18,
    overloadScaleX: 1.18,
    overloadScaleY: 0.92,
    overloadScaleZ: 1.18,
    collapseScaleX: 1.38,
    collapseScaleY: 0.16,
    collapseScaleZ: 1.38,
    jitterAmp: 0.04,
    jitterFreqX: 48,
    jitterFreqZ: 56,
    shockwaveMax: 2.3,
    stainMax: 1.95,
    foleyPrefix: 'rare_death_slag',
  },
};

// Boss normalized 4-beat boundaries (sum = 1.0)
export const BOSS_BEAT_1_END = 0.2;
export const BOSS_BEAT_2_END = 0.48;
export const BOSS_BEAT_3_END = 0.76;
export const BOSS_LOOT_EJECT_BEAT_SPAN = 0.38;

// Rare normalized 4-beat boundaries (sum = 1.0)
export const RARE_BEAT_1_END = 0.16;
export const RARE_BEAT_2_END = 0.42;
export const RARE_BEAT_3_END = 0.72;
export const RARE_LOOT_EJECT_BEAT_SPAN = 0.45;
