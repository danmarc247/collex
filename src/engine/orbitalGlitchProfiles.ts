/**
 * Dynamic Orbital Glitch Transition Variants (14 distinct CW/CCW logarithmic profiles).
 *
 * Pure, zero-allocation math & deterministic variant selection shared by the 2D boot
 * overlay (`src/game/hud/introLoader.ts`) and TSL zone warp passes (`src/engine/look.ts`).
 */

export type OrbitalDirection = 1 | -1;

export type OrbitalGlitchProfile =
  | 'distortion'
  | 'jitter'
  | 'noise'
  | 'slice_shear'
  | 'chromatic_split'
  | 'block_quantize'
  | 'phosphor_persistence'
  | 'signal_dropout';

export const ORBITAL_GLITCH_PROFILES: readonly OrbitalGlitchProfile[] = [
  'distortion',
  'jitter',
  'noise',
  'slice_shear',
  'chromatic_split',
  'block_quantize',
  'phosphor_persistence',
  'signal_dropout',
] as const;

/** Approved Collex transition palette hex constants (GAME.md + orbital-glitch-transitions spec). */
export const ORBITAL_GLITCH_PALETTE = {
  voidBlack: '#000000',
  industrialCyan: '#18E0D0',
  crimsonPulse: '#FF2442',
  sodiumAmber: '#FFB347',
  ultraviolet: '#7A3CFF',
  monochromeWhite: '#F5F5F7',
} as const;

export type OrbitalGlitchAccentHex =
  | typeof ORBITAL_GLITCH_PALETTE.industrialCyan
  | typeof ORBITAL_GLITCH_PALETTE.crimsonPulse
  | typeof ORBITAL_GLITCH_PALETTE.sodiumAmber
  | typeof ORBITAL_GLITCH_PALETTE.ultraviolet
  | typeof ORBITAL_GLITCH_PALETTE.monochromeWhite;

export interface OrbitalGlitchVariant {
  readonly id: string;
  readonly direction: OrbitalDirection;
  readonly glitchProfile: OrbitalGlitchProfile;
  readonly glitchEffectKind: OrbitalGlitchProfile;
  readonly accentHex: OrbitalGlitchAccentHex;
  readonly baseTurns: number;
  readonly decayRate: number;
  readonly logGain: number;
  readonly curlAmp: number;
  readonly curlFreq: number;
  readonly baseIntensity: number;
  readonly harmonicPhase: number;
}

export interface OrbitalGlitchFrame {
  angleRad: number;
  radiusNorm: number;
  direction: OrbitalDirection;
  angularVel: number;
  glitchIntensity: number;
  jitterX: number;
  jitterY: number;
  noiseAmp: number;
  shearOffset: number;
  chromaShift: number;
  dropoutMask: number;
  accentHex: OrbitalGlitchAccentHex;
}

export const ORBITAL_GLITCH_VARIANTS: readonly OrbitalGlitchVariant[] = [
  {
    id: 'spiral_iris_cw',
    direction: 1,
    glitchProfile: 'distortion',
    glitchEffectKind: 'distortion',
    accentHex: ORBITAL_GLITCH_PALETTE.industrialCyan,
    baseTurns: 1.75,
    decayRate: 3.4,
    logGain: 10,
    curlAmp: 0.08,
    curlFreq: 4.5,
    baseIntensity: 0.88,
    harmonicPhase: 0.2,
  },
  {
    id: 'counter_vortex_ccw',
    direction: -1,
    glitchProfile: 'signal_dropout',
    glitchEffectKind: 'signal_dropout',
    accentHex: ORBITAL_GLITCH_PALETTE.crimsonPulse,
    baseTurns: 2.1,
    decayRate: 3.8,
    logGain: 12,
    curlAmp: 0.09,
    curlFreq: 5.0,
    baseIntensity: 0.94,
    harmonicPhase: 0.7,
  },
  {
    id: 'hex_shutter_cw',
    direction: 1,
    glitchProfile: 'block_quantize',
    glitchEffectKind: 'block_quantize',
    accentHex: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    baseTurns: 1.5,
    decayRate: 4.1,
    logGain: 9,
    curlAmp: 0.06,
    curlFreq: 6.0,
    baseIntensity: 0.85,
    harmonicPhase: 1.1,
  },
  {
    id: 'ferrofluid_eddy_ccw',
    direction: -1,
    glitchProfile: 'noise',
    glitchEffectKind: 'noise',
    accentHex: ORBITAL_GLITCH_PALETTE.ultraviolet,
    baseTurns: 2.35,
    decayRate: 3.2,
    logGain: 14,
    curlAmp: 0.11,
    curlFreq: 5.5,
    baseIntensity: 0.82,
    harmonicPhase: 1.6,
  },
  {
    id: 'radar_sweep_cw',
    direction: 1,
    glitchProfile: 'phosphor_persistence',
    glitchEffectKind: 'phosphor_persistence',
    accentHex: ORBITAL_GLITCH_PALETTE.industrialCyan,
    baseTurns: 2.0,
    decayRate: 2.8,
    logGain: 8,
    curlAmp: 0.05,
    curlFreq: 3.5,
    baseIntensity: 0.78,
    harmonicPhase: 2.1,
  },
  {
    id: 'dual_contra_rings_ccw',
    direction: -1,
    glitchProfile: 'jitter',
    glitchEffectKind: 'jitter',
    accentHex: ORBITAL_GLITCH_PALETTE.sodiumAmber,
    baseTurns: 1.85,
    decayRate: 4.4,
    logGain: 11,
    curlAmp: 0.08,
    curlFreq: 7.0,
    baseIntensity: 0.9,
    harmonicPhase: 2.5,
  },
  {
    id: 'coriolis_shear_cw',
    direction: 1,
    glitchProfile: 'slice_shear',
    glitchEffectKind: 'slice_shear',
    accentHex: ORBITAL_GLITCH_PALETTE.crimsonPulse,
    baseTurns: 2.25,
    decayRate: 3.6,
    logGain: 13,
    curlAmp: 0.09,
    curlFreq: 5.2,
    baseIntensity: 0.92,
    harmonicPhase: 3.0,
  },
  {
    id: 'aperture_blades_ccw',
    direction: -1,
    glitchProfile: 'distortion',
    glitchEffectKind: 'distortion',
    accentHex: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    baseTurns: 1.6,
    decayRate: 3.9,
    logGain: 9.5,
    curlAmp: 0.07,
    curlFreq: 4.8,
    baseIntensity: 0.84,
    harmonicPhase: 3.4,
  },
  {
    id: 'prism_refraction_cw',
    direction: 1,
    glitchProfile: 'chromatic_split',
    glitchEffectKind: 'chromatic_split',
    accentHex: ORBITAL_GLITCH_PALETTE.ultraviolet,
    baseTurns: 2.45,
    decayRate: 3.5,
    logGain: 15,
    curlAmp: 0.1,
    curlFreq: 5.8,
    baseIntensity: 0.95,
    harmonicPhase: 3.9,
  },
  {
    id: 'conduit_pulse_ccw',
    direction: -1,
    glitchProfile: 'signal_dropout',
    glitchEffectKind: 'signal_dropout',
    accentHex: ORBITAL_GLITCH_PALETTE.industrialCyan,
    baseTurns: 1.9,
    decayRate: 4.2,
    logGain: 10.5,
    curlAmp: 0.08,
    curlFreq: 6.2,
    baseIntensity: 0.91,
    harmonicPhase: 4.3,
  },
  {
    id: 'crt_degauss_cw',
    direction: 1,
    glitchProfile: 'jitter',
    glitchEffectKind: 'jitter',
    accentHex: ORBITAL_GLITCH_PALETTE.sodiumAmber,
    baseTurns: 2.15,
    decayRate: 3.3,
    logGain: 11.5,
    curlAmp: 0.1,
    curlFreq: 6.6,
    baseIntensity: 0.89,
    harmonicPhase: 4.8,
  },
  {
    id: 'monolith_slits_ccw',
    direction: -1,
    glitchProfile: 'slice_shear',
    glitchEffectKind: 'slice_shear',
    accentHex: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    baseTurns: 1.7,
    decayRate: 4.0,
    logGain: 8.5,
    curlAmp: 0.07,
    curlFreq: 4.2,
    baseIntensity: 0.86,
    harmonicPhase: 5.2,
  },
  {
    id: 'signal_lock_reticle_cw',
    direction: 1,
    glitchProfile: 'block_quantize',
    glitchEffectKind: 'block_quantize',
    accentHex: ORBITAL_GLITCH_PALETTE.crimsonPulse,
    baseTurns: 1.55,
    decayRate: 4.5,
    logGain: 10,
    curlAmp: 0.06,
    curlFreq: 5.4,
    baseIntensity: 0.87,
    harmonicPhase: 5.7,
  },
  {
    id: 'bleach_whirl_ccw',
    direction: -1,
    glitchProfile: 'noise',
    glitchEffectKind: 'noise',
    accentHex: ORBITAL_GLITCH_PALETTE.monochromeWhite,
    baseTurns: 2.6,
    decayRate: 3.1,
    logGain: 16,
    curlAmp: 0.11,
    curlFreq: 5.9,
    baseIntensity: 0.83,
    harmonicPhase: 6.1,
  },
] as const;
