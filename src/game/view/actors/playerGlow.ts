/**
 * Dynamic Player Light & TSL Ailment Glow Controller.
 *
 * Pure view-layer projection from read-only ECS telemetry (HP, state, static debt, ailments)
 * into K-04's persistent non-shadow-casting PointLight (`k04_player_light`) and TSL material
 * `userData` parameters. Never mutates simulation state and never allocates per frame in sync().
 */
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../engine/quality';
import {
  AILMENT_DEFS,
  AILMENT_IDS,
  type AilmentId,
  type AilmentsSnapshot,
} from '../../../sim/systems/ailments';
import type { PlayerAnim } from '../../../sim/traits';

export const PLAYER_LIGHT_NAME = 'k04_player_light';
export const PLAYER_LIGHT_HEIGHT = 1.25;
export const MAX_EMISSIVE_STRENGTH = 1.6;
export const MIN_LIGHT_INTENSITY = 0.2;
export const MAX_LIGHT_INTENSITY = 2.4;
export const LOW_HP_RATIO_THRESHOLD = 0.35;

export const PLAYER_GLOW_COLORS = {
  baselineCyan: 0x18e0d0,
  lowHpWarning: 0xd63a2f,
  burn: 0xff6a1f,
  burnPeak: 0xff8a2a,
  poison: 0x36d96a,
  poisonDeep: 0x24b868,
  shockArc: 0x7a3cff,
  shockCyan: 0x18e0d0,
} as const;

/** Priority ranking for tie-breaking and dominant-ailment weighting. */
const AILMENT_PRIORITY: Record<AilmentId, number> = {
  burn: 3,
  shock: 2,
  poison: 1,
};

export interface PlayerGlowInput {
  ailments?: AilmentsSnapshot | null;
  hpRatio: number;
  time: number;
  playerState?: PlayerAnim | string;
  staticDebt?: number;
  qualityTier?: TierName;
  reducedMotion?: boolean;
}

export interface PlayerGlowState {
  lightHex: number;
  lightIntensity: number;
  lightDistance: number;
  emissiveHex: number;
  emissiveStrength: number;
  dominantAilment: AilmentId | null;
}

export interface PlayerGlowPos {
  x: number;
  y?: number;
  z: number;
}

export interface PlayerGlowRig {
  readonly light: THREE.PointLight;
  sync(pos: PlayerGlowPos, glowState: PlayerGlowState, targetMesh?: THREE.Object3D | null): void;
  dispose(): void;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : Math.min(v, max);
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const u = clamp01(t);
  const ar = (hexA >> 16) & 0xff;
  const ag = (hexA >> 8) & 0xff;
  const ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff;
  const bg = (hexB >> 8) & 0xff;
  const bb = hexB & 0xff;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const b = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | b;
}

interface AilmentSample {
  id: AilmentId;
  weight: number;
  stackRatio: number;
  lightHex: number;
  emissiveHex: number;
  lightIntensity: number;
  emissiveStrength: number;
  lightDistance: number;
}

function sampleBurn(
  t: number,
  stackRatio: number,
  reducedMotion: boolean,
): Omit<AilmentSample, 'id' | 'weight'> {
  const flicker = reducedMotion
    ? 0.65
    : clamp01(0.5 + 0.32 * Math.sin(t * 19.3) + 0.18 * Math.cos(t * 31.7 + 0.7));
  const hex = lerpHex(PLAYER_GLOW_COLORS.burn, PLAYER_GLOW_COLORS.burnPeak, flicker * 0.25);
  const baseIntensity = 1.32 + 0.48 * stackRatio;
  const baseEmissive = 0.85 + 0.48 * stackRatio;
  return {
    stackRatio,
    lightHex: hex,
    emissiveHex: hex,
    lightIntensity: baseIntensity * (0.76 + 0.34 * flicker),
    emissiveStrength: baseEmissive * (0.72 + 0.36 * flicker),
    lightDistance: 7.0 + 1.1 * stackRatio,
  };
}

function samplePoison(
  t: number,
  stackRatio: number,
  reducedMotion: boolean,
): Omit<AilmentSample, 'id' | 'weight'> {
  const throb = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3.1);
  const hex = lerpHex(PLAYER_GLOW_COLORS.poisonDeep, PLAYER_GLOW_COLORS.poison, 0.35 + 0.65 * throb);
  const baseIntensity = 1.2 + 0.42 * stackRatio;
  const baseEmissive = 0.76 + 0.44 * stackRatio;
  return {
    stackRatio,
    lightHex: hex,
    emissiveHex: hex,
    lightIntensity: baseIntensity * (0.72 + 0.34 * throb),
    emissiveStrength: baseEmissive * (0.68 + 0.38 * throb),
    lightDistance: 6.8 + 0.9 * stackRatio,
  };
}

function sampleShock(
  t: number,
  stackRatio: number,
  reducedMotion: boolean,
): Omit<AilmentSample, 'id' | 'weight'> {
  let arc = 0.55;
  if (!reducedMotion) {
    const stepIdx = Math.floor(t * 32);
    const stepArc = 0.5 + 0.5 * Math.sin(stepIdx * 12.9898);
    const fastWave = 0.5 + 0.5 * Math.sin(t * 53.0);
    arc = clamp01(0.65 * stepArc + 0.35 * fastWave);
  }
  // Sweep within [0.28, 0.84] between ultraviolet (#7A3CFF) and cyan (#18E0D0) so b >= g > r holds.
  const hex = lerpHex(PLAYER_GLOW_COLORS.shockArc, PLAYER_GLOW_COLORS.shockCyan, 0.28 + 0.56 * arc);
  const baseIntensity = 1.28 + 0.5 * stackRatio;
  const baseEmissive = 0.82 + 0.5 * stackRatio;
  return {
    stackRatio,
    lightHex: hex,
    emissiveHex: hex,
    lightIntensity: baseIntensity * (0.7 + 0.48 * arc),
    emissiveStrength: baseEmissive * (0.65 + 0.5 * arc),
    lightDistance: 7.1 + 1.1 * stackRatio,
  };
}

function sampleAilment(
  id: AilmentId,
  t: number,
  stackRatio: number,
  reducedMotion: boolean,
): Omit<AilmentSample, 'id' | 'weight'> {
  switch (id) {
    case 'burn':
      return sampleBurn(t, stackRatio, reducedMotion);
    case 'poison':
      return samplePoison(t, stackRatio, reducedMotion);
    case 'shock':
      return sampleShock(t, stackRatio, reducedMotion);
  }
}

/**
 * Pure deterministic waveform & color solver for K-04's player light and TSL emissive accent.
 * Never reads wall-clock time or Math.random, and never mutates input.
 */
export function computePlayerGlowState(input: PlayerGlowInput): PlayerGlowState {
  const t = Number.isFinite(input.time) ? input.time : 0;
  const hpRatio = clamp01(input.hpRatio);
  const reducedMotion = Boolean(input.reducedMotion);
  const dodgeBoost = input.playerState === 'dodge' ? 1 : 0;
  const deadFactor = input.playerState === 'dead' ? 0.35 : 1;
  const debtRatio = clamp01((input.staticDebt ?? 0) / 100);
  const tierScale = input.qualityTier === 'low' || input.qualityTier === 'minimal' ? 0.75 : 1;

  // Collect active ailments from read-only snapshot.
  const activeSamples: AilmentSample[] = [];
  const ailments = input.ailments;
  if (ailments) {
    for (const id of AILMENT_IDS) {
      const slot = ailments[id];
      if (!slot?.active || slot.stacks <= 0) continue;
      const maxStacks = Math.max(1, AILMENT_DEFS[id].maxStacks);
      const stackRatio = clamp01(slot.stacks / maxStacks);
      const sampled = sampleAilment(id, t, stackRatio, reducedMotion);
      activeSamples.push({
        id,
        weight: 0.45 + 0.55 * stackRatio,
        ...sampled,
      });
    }
  }

  if (activeSamples.length === 0) {
    const breath = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.1);
    const lowHpMix = hpRatio < LOW_HP_RATIO_THRESHOLD ? smoothstep(LOW_HP_RATIO_THRESHOLD, 0.18, hpRatio) : 0;
    const warnPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * (5.2 + 3.0 * lowHpMix));
    const colorShift = clamp01(lowHpMix * (0.85 + 0.15 * warnPulse));
    const baseHex = lerpHex(PLAYER_GLOW_COLORS.baselineCyan, PLAYER_GLOW_COLORS.lowHpWarning, colorShift);

    const rawIntensity =
      (1.04 + 0.14 * breath + lowHpMix * (0.22 + 0.24 * warnPulse) + dodgeBoost * 0.3 + debtRatio * 0.15) *
      deadFactor;
    const rawEmissive =
      (0.28 + 0.08 * breath + lowHpMix * (0.28 + 0.22 * warnPulse) + dodgeBoost * 0.22 + debtRatio * 0.35) *
      deadFactor;
    const rawDistance = (6.5 + lowHpMix * 0.4 + dodgeBoost * 0.6) * tierScale;

    return {
      lightHex: baseHex,
      lightIntensity: clamp(rawIntensity, MIN_LIGHT_INTENSITY, MAX_LIGHT_INTENSITY),
      lightDistance: Math.max(1, rawDistance),
      emissiveHex: baseHex,
      emissiveStrength: clamp(rawEmissive, 0, MAX_EMISSIVE_STRENGTH),
      dominantAilment: null,
    };
  }

  // Pick dominant ailment by highest stackRatio, breaking ties via AILMENT_PRIORITY.
  let dominant = activeSamples[0] as AilmentSample;
  for (let i = 1; i < activeSamples.length; i++) {
    const cand = activeSamples[i] as AilmentSample;
    if (
      cand.stackRatio > dominant.stackRatio ||
      (cand.stackRatio === dominant.stackRatio && AILMENT_PRIORITY[cand.id] > AILMENT_PRIORITY[dominant.id])
    ) {
      dominant = cand;
    }
  }

  let lightHex = dominant.lightHex;
  let emissiveHex = dominant.emissiveHex;
  let lightIntensity = dominant.lightIntensity;
  let emissiveStrength = dominant.emissiveStrength;
  let lightDistance = dominant.lightDistance;

  if (activeSamples.length > 1) {
    let totalW = 0;
    let lr = 0;
    let lg = 0;
    let lb = 0;
    let er = 0;
    let eg = 0;
    let eb = 0;
    let sumInt = 0;
    let sumEm = 0;
    let maxDist = 0;

    for (const s of activeSamples) {
      const w = s.id === dominant.id ? s.weight * 1.4 : s.weight;
      totalW += w;
      lr += ((s.lightHex >> 16) & 0xff) * w;
      lg += ((s.lightHex >> 8) & 0xff) * w;
      lb += (s.lightHex & 0xff) * w;
      er += ((s.emissiveHex >> 16) & 0xff) * w;
      eg += ((s.emissiveHex >> 8) & 0xff) * w;
      eb += (s.emissiveHex & 0xff) * w;
      sumInt += s.lightIntensity * w;
      sumEm += s.emissiveStrength * w;
      if (s.lightDistance > maxDist) maxDist = s.lightDistance;
    }

    const invW = 1 / totalW;
    lightHex = (Math.round(lr * invW) << 16) | (Math.round(lg * invW) << 8) | Math.round(lb * invW);
    emissiveHex = (Math.round(er * invW) << 16) | (Math.round(eg * invW) << 8) | Math.round(eb * invW);
    lightIntensity = sumInt * invW;
    emissiveStrength = sumEm * invW;
    lightDistance = maxDist;
  }

  lightIntensity = (lightIntensity + dodgeBoost * 0.25 + debtRatio * 0.1) * deadFactor;
  emissiveStrength = (emissiveStrength + dodgeBoost * 0.15 + debtRatio * 0.2) * deadFactor;

  return {
    lightHex,
    lightIntensity: clamp(lightIntensity, MIN_LIGHT_INTENSITY, MAX_LIGHT_INTENSITY),
    lightDistance: Math.max(1, lightDistance * tierScale),
    emissiveHex,
    emissiveStrength: clamp(emissiveStrength, 0, MAX_EMISSIVE_STRENGTH),
    dominantAilment: dominant.id,
  };
}

/**
 * Owns K-04's single persistent non-shadow-casting PointLight (`k04_player_light`).
 * Created once per hero rig and updated in-place each frame without reallocation.
 */
export function createPlayerGlowRig(parent?: THREE.Object3D): PlayerGlowRig {
  const light = new THREE.PointLight(PLAYER_GLOW_COLORS.baselineCyan, 1.1, 6.5, 2);
  light.name = PLAYER_LIGHT_NAME;
  light.castShadow = false;
  light.position.set(0, PLAYER_LIGHT_HEIGHT, 0);
  if (parent) parent.add(light);

  const scratchColor = new THREE.Color(PLAYER_GLOW_COLORS.baselineCyan);

  return {
    light,
    sync(pos, glowState, targetMesh) {
      light.position.set(pos.x, (pos.y ?? 0) + PLAYER_LIGHT_HEIGHT, pos.z);
      light.color.setHex(glowState.lightHex);
      light.intensity = glowState.lightIntensity;
      light.distance = glowState.lightDistance;
      light.castShadow = false;

      if (targetMesh) {
        scratchColor.setHex(glowState.emissiveHex);
        targetMesh.userData.ailmentHex = glowState.emissiveHex;
        targetMesh.userData.ailmentStrength = clamp(glowState.emissiveStrength, 0, MAX_EMISSIVE_STRENGTH);
        targetMesh.userData.ailmentR = scratchColor.r;
        targetMesh.userData.ailmentG = scratchColor.g;
        targetMesh.userData.ailmentB = scratchColor.b;
      }
    },
    dispose() {
      light.removeFromParent();
      light.dispose();
    },
  };
}
