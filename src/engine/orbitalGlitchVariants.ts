import {
  ORBITAL_GLITCH_PALETTE,
  ORBITAL_GLITCH_VARIANTS,
  type OrbitalGlitchFrame,
  type OrbitalGlitchVariant,
} from './orbitalGlitchProfiles';

export {
  ORBITAL_GLITCH_PALETTE,
  ORBITAL_GLITCH_PROFILES,
  ORBITAL_GLITCH_VARIANTS,
  type OrbitalDirection,
  type OrbitalGlitchAccentHex,
  type OrbitalGlitchFrame,
  type OrbitalGlitchProfile,
  type OrbitalGlitchVariant,
} from './orbitalGlitchProfiles';

const CW_VARIANTS: readonly OrbitalGlitchVariant[] = ORBITAL_GLITCH_VARIANTS.filter((v) => v.direction === 1);
const CCW_VARIANTS: readonly OrbitalGlitchVariant[] = ORBITAL_GLITCH_VARIANTS.filter(
  (v) => v.direction === -1,
);

const INV_TWO_POW_NEG10_NORM = 1 / (1 - 2 ** -10);
const TEN_LN2 = 10 * Math.LN2;
const TAU = Math.PI * 2;

function mixUint32(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Deterministic seeded variant selection that balances CW/CCW alternation and avoids
 * immediate back-to-back repeats across both transition indices and explicit `prevId`.
 */
export function selectOrbitalGlitchVariant(
  seed: number,
  transitionIndex: number,
  prevId?: string,
): OrbitalGlitchVariant {
  const s = seed | 0;
  const idx = transitionIndex | 0;
  const startPolarity = mixUint32(s, 0x1b873593) & 1;
  const wantCw = ((idx + startPolarity) & 1) === 0;
  const pool = wantCw ? CW_VARIANTS : CCW_VARIANTS;

  const h = mixUint32(s, idx);
  let pick = h % pool.length;
  let candidate = pool[pick] as OrbitalGlitchVariant;

  if (prevId !== undefined && candidate.id === prevId) {
    const step = 1 + (mixUint32(h, 0x27d4eb2f) % (pool.length - 1));
    pick = (pick + step) % pool.length;
    candidate = pool[pick] as OrbitalGlitchVariant;
  }

  return candidate;
}

/** Pre-allocate a reusable OrbitalGlitchFrame record for zero-GC frame loops. */
export function createOrbitalGlitchFrame(): OrbitalGlitchFrame {
  return {
    angleRad: 0,
    radiusNorm: 1,
    direction: 1,
    angularVel: 0,
    glitchIntensity: 0,
    jitterX: 0,
    jitterY: 0,
    noiseAmp: 0,
    shearOffset: 0,
    chromaShift: 0,
    dropoutMask: 0,
    accentHex: ORBITAL_GLITCH_PALETTE.industrialCyan,
  };
}

/**
 * Zero-allocation frame parameter sampler. Computes organic CW/CCW logarithmic circling,
 * radial exponential decay, harmonic curl perturbation, and profile-specific glitch channels.
 * When `reducedMotion` is true, immediately writes clean static rest values.
 */
export function sampleOrbitalGlitchFrame(
  variant: OrbitalGlitchVariant,
  tNorm: number,
  out: OrbitalGlitchFrame,
  reducedMotion = false,
): OrbitalGlitchFrame {
  if (reducedMotion) {
    out.angleRad = 0;
    out.radiusNorm = 1;
    out.direction = variant.direction;
    out.angularVel = 0;
    out.glitchIntensity = 0;
    out.jitterX = 0;
    out.jitterY = 0;
    out.noiseAmp = 0;
    out.shearOffset = 0;
    out.chromaShift = 0;
    out.dropoutMask = 0;
    out.accentHex = variant.accentHex;
    return out;
  }

  const t = Math.max(0, Math.min(1, tNorm));
  const dir = variant.direction;
  const totalRad = variant.baseTurns * TAU;

  // Logarithmic + exponential ease-out curve: 1 - 2^(-10*t) blended with log1p(g*t)/log1p(g).
  const powTerm = 2 ** (-10 * t);
  const expoEase = (1 - powTerm) * INV_TWO_POW_NEG10_NORM;
  const logDenom = Math.log1p(variant.logGain);
  const logEase = Math.log1p(variant.logGain * t) / logDenom;
  const baseProgress = 0.65 * expoEase + 0.35 * logEase;

  // Derivatives of expoEase and logEase are strictly positive & strictly decreasing on [0, 1].
  const expoDeriv = TEN_LN2 * powTerm * INV_TWO_POW_NEG10_NORM;
  const logDeriv = variant.logGain / ((1 + variant.logGain * t) * logDenom);
  const baseSpeed = 0.65 * expoDeriv + 0.35 * logDeriv;

  // Bounded organic curl perturbation: derivative stays well below baseSpeed * totalRad
  // so angleRad * direction remains strictly monotonically increasing on [0, 1].
  const curlOmega = variant.curlFreq * Math.PI;
  const rawCurl = Math.sin(curlOmega * t + variant.harmonicPhase) - Math.sin(variant.harmonicPhase);
  const safeCurlScale = Math.min(variant.curlAmp, (0.08 * totalRad) / Math.max(1, curlOmega));
  const angleMagnitude = totalRad * baseProgress + safeCurlScale * rawCurl * (1 - 0.5 * t);

  out.direction = dir;
  out.angleRad = dir * angleMagnitude || 0;
  out.angularVel = dir * totalRad * baseSpeed;
  out.radiusNorm = Math.exp(-variant.decayRate * t);
  out.accentHex = variant.accentHex;

  // Envelope settles cleanly to 0 at t = 1 so transitions terminate without lingering artifacts.
  const decayEnv = Math.exp(-variant.decayRate * 0.45 * t) * (1 - t * t);
  const harmonicA = Math.sin(t * variant.curlFreq * TAU + variant.harmonicPhase);
  const harmonicB = Math.cos(t * (variant.curlFreq * 1.618) * TAU - variant.harmonicPhase * 0.7);
  const highFreq = Math.sin(t * 37.0 + variant.harmonicPhase * 2.3) * 0.6 + Math.cos(t * 61.0) * 0.4;

  let intensity = variant.baseIntensity * decayEnv;
  let jitterX = 0;
  let jitterY = 0;
  let noiseAmp = 0;
  let shearOffset = 0;
  let chromaShift = 0;
  let dropoutMask = 0;

  switch (variant.glitchProfile) {
    case 'distortion': {
      const warp = harmonicA * 0.65 + harmonicB * 0.35;
      jitterX = warp * 0.28 * intensity;
      jitterY = -harmonicB * 0.28 * intensity;
      noiseAmp = 0.2 * intensity;
      shearOffset = warp * 0.45 * intensity;
      chromaShift = 0.3 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'jitter': {
      const burst = 0.65 + 0.35 * Math.abs(harmonicA);
      jitterX = highFreq * intensity * burst;
      jitterY = Math.cos(t * 49.0 + variant.harmonicPhase) * intensity * burst;
      noiseAmp = 0.22 * intensity;
      shearOffset = highFreq * 0.25 * intensity;
      chromaShift = 0.24 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'noise': {
      const curlNoise = 0.55 + 0.45 * Math.abs(harmonicA * harmonicB + 0.5 * highFreq);
      noiseAmp = intensity * curlNoise;
      jitterX = harmonicA * 0.22 * intensity;
      jitterY = harmonicB * 0.22 * intensity;
      shearOffset = harmonicB * 0.18 * intensity;
      chromaShift = 0.15 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'slice_shear': {
      const stepped = Math.round((harmonicA * 0.7 + harmonicB * 0.3) * 4) / 4;
      shearOffset = dir * stepped * intensity * 1.15;
      jitterX = shearOffset * 0.4;
      jitterY = harmonicB * 0.12 * intensity;
      noiseAmp = 0.25 * intensity;
      chromaShift = 0.36 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'chromatic_split': {
      chromaShift = intensity * (0.78 + 0.22 * Math.abs(harmonicA));
      shearOffset = harmonicA * 0.35 * intensity;
      jitterX = harmonicB * 0.18 * intensity;
      jitterY = -harmonicA * 0.18 * intensity;
      noiseAmp = 0.18 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'block_quantize': {
      const qx = Math.round(harmonicA * 5) / 5;
      const qy = Math.round(harmonicB * 5) / 5;
      jitterX = qx * 0.65 * intensity;
      jitterY = qy * 0.65 * intensity;
      shearOffset = qx * 0.7 * intensity;
      noiseAmp = (0.4 + 0.35 * Math.abs(qx)) * intensity;
      chromaShift = 0.28 * intensity;
      dropoutMask = Math.abs(qx * qy) > 0.45 ? 0.35 * intensity : 0;
      break;
    }
    case 'phosphor_persistence': {
      // Longer phosphor afterglow tail decaying smoothly with minimal hard jitter.
      intensity = variant.baseIntensity * Math.exp(-variant.decayRate * 0.28 * t) * (1 - t * t);
      chromaShift = 0.52 * intensity;
      shearOffset = harmonicA * 0.22 * intensity;
      jitterX = harmonicA * 0.1 * intensity;
      jitterY = harmonicB * 0.1 * intensity;
      noiseAmp = 0.16 * intensity;
      dropoutMask = 0;
      break;
    }
    case 'signal_dropout': {
      const gate = Math.sin(t * 23.0 + variant.harmonicPhase) + 0.5 * Math.cos(t * 11.0);
      const activeGate = gate > 0.25 ? Math.min(1, (gate - 0.25) * 1.4) : 0;
      dropoutMask = activeGate * intensity;
      noiseAmp = (0.45 + 0.55 * activeGate) * intensity;
      shearOffset = (activeGate > 0 ? highFreq : harmonicA * 0.3) * intensity;
      jitterX = highFreq * 0.45 * intensity;
      jitterY = harmonicB * 0.25 * intensity;
      chromaShift = 0.42 * intensity;
      break;
    }
  }

  out.glitchIntensity = intensity || 0;
  out.jitterX = jitterX || 0;
  out.jitterY = jitterY || 0;
  out.noiseAmp = noiseAmp || 0;
  out.shearOffset = shearOffset || 0;
  out.chromaShift = chromaShift || 0;
  out.dropoutMask = dropoutMask || 0;
  return out;
}
