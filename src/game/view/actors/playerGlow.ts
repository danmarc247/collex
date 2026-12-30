/**
 * Dynamic Player Light & TSL Ailment Glow Controller.
 *
 * Pure view-layer projection from read-only ECS telemetry (HP, state, static debt, ailments)
 * into K-04's persistent non-shadow-casting PointLight (`k04_player_light`) and TSL material
 * `userData` parameters. Never mutates simulation state and never allocates per frame in sync().
 */
import { lightPosition, positionWorld, uniform } from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { TierName } from '../../../engine/quality';
import { AILMENT_DEFS, AILMENT_IDS, type AilmentId, type AilmentsSnapshot } from '../../../sim/systems';
import type { PlayerAnim } from '../../../sim/world/traits';
import { stripFault } from './heroStrips';

export const PLAYER_LIGHT_NAME = 'k04_player_light';
export const PLAYER_LIGHT_HEIGHT = 1.25;
/** Metres. Nothing gets more of the light than at this distance: K-04 stands around it, the floor is further away. */
export const PLAYER_LIGHT_REACH = 0.9;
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
  /** Setting *Reduce flashing*: the light holds one level. */
  reduceFlashing?: boolean;
}

export interface PlayerGlowState {
  lightHex: number;
  lightIntensity: number;
  lightDistance: number;
  emissiveHex: number;
  emissiveStrength: number;
  /** How bright the faulty light strip is, 0 to 1. */
  stripFault: number;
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

function hsvLerpHex(hexA: number, hexB: number, t: number): number {
  const u = clamp01(t);
  if (u <= 0 || hexA === hexB) return hexA;
  if (u >= 1) return hexB;

  const ar = ((hexA >> 16) & 0xff) / 255;
  const ag = ((hexA >> 8) & 0xff) / 255;
  const ab = (hexA & 0xff) / 255;
  const aMax = Math.max(ar, ag, ab);
  const aMin = Math.min(ar, ag, ab);
  const aDelta = aMax - aMin;
  const va = aMax;
  const sa = aMax > 0 ? aDelta / aMax : 0;
  let ha = 0;
  if (aDelta > 0) {
    if (aMax === ar) ha = ((ag - ab) / aDelta + (ag < ab ? 6 : 0)) / 6;
    else if (aMax === ag) ha = ((ab - ar) / aDelta + 2) / 6;
    else ha = ((ar - ag) / aDelta + 4) / 6;
  }

  const br = ((hexB >> 16) & 0xff) / 255;
  const bg = ((hexB >> 8) & 0xff) / 255;
  const bb = (hexB & 0xff) / 255;
  const bMax = Math.max(br, bg, bb);
  const bMin = Math.min(br, bg, bb);
  const bDelta = bMax - bMin;
  const vb = bMax;
  const sb = bMax > 0 ? bDelta / bMax : 0;
  let hb = 0;
  if (bDelta > 0) {
    if (bMax === br) hb = ((bg - bb) / bDelta + (bg < bb ? 6 : 0)) / 6;
    else if (bMax === bg) hb = ((bb - br) / bDelta + 2) / 6;
    else hb = ((br - bg) / bDelta + 4) / 6;
  }

  let h: number;
  if (sa <= 0) {
    h = hb;
  } else if (sb <= 0) {
    h = ha;
  } else {
    let dh = hb - ha;
    if (dh > 0.5) dh -= 1;
    else if (dh < -0.5) dh += 1;

    // Avoid crossing the poison-green band [95deg..155deg] when blending non-green ailments (e.g. burn <-> shock).
    const aInGreen = ha >= 0.264 && ha <= 0.431;
    const bInGreen = hb >= 0.264 && hb <= 0.431;
    if (!aInGreen && !bInGreen) {
      const hm = (((ha + dh * 0.5) % 1) + 1) % 1;
      if (hm >= 0.264 && hm <= 0.431) {
        dh = dh > 0 ? dh - 1 : dh + 1;
      }
    }
    h = (((ha + dh * u) % 1) + 1) % 1;
  }

  const s = sa + (sb - sa) * u;
  const v = va + (vb - va) * u;

  const h6 = h * 6;
  const sector = Math.floor(h6);
  const frac = h6 - sector;
  const p = v * (1 - s);
  const q = v * (1 - frac * s);
  const k = v * (1 - (1 - frac) * s);

  let r = v;
  let g = k;
  let b = p;
  switch (sector % 6) {
    case 1:
      r = q;
      g = v;
      b = p;
      break;
    case 2:
      r = p;
      g = v;
      b = k;
      break;
    case 3:
      r = p;
      g = q;
      b = v;
      break;
    case 4:
      r = k;
      g = p;
      b = v;
      break;
    case 5:
      r = v;
      g = p;
      b = q;
      break;
  }

  const ri = clamp(Math.round(r * 255), 0, 255);
  const gi = clamp(Math.round(g * 255), 0, 255);
  const bi = clamp(Math.round(b * 255), 0, 255);
  return (ri << 16) | (gi << 8) | bi;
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

function makeScratchSample(): AilmentSample {
  return {
    id: 'burn',
    weight: 0,
    stackRatio: 0,
    lightHex: 0,
    emissiveHex: 0,
    lightIntensity: 0,
    emissiveStrength: 0,
    lightDistance: 0,
  };
}

const SCRATCH_SAMPLES: [AilmentSample, AilmentSample, AilmentSample] = [
  makeScratchSample(),
  makeScratchSample(),
  makeScratchSample(),
];

function sampleBurnInto(out: AilmentSample, t: number, stackRatio: number, reducedMotion: boolean): void {
  const flicker = reducedMotion
    ? 0.65
    : clamp01(0.5 + 0.32 * Math.sin(t * 9.7) + 0.18 * Math.cos(t * 15.9 + 0.7));
  const flickerPulse = flicker * flicker * (3 - 2 * flicker);
  const hex = lerpHex(PLAYER_GLOW_COLORS.burn, PLAYER_GLOW_COLORS.burnPeak, flicker * 0.25);
  const baseIntensity = 1.32 + 0.48 * stackRatio;
  const baseEmissive = 0.52 + 0.28 * stackRatio;
  out.id = 'burn';
  out.weight = 0.45 + 0.55 * stackRatio;
  out.stackRatio = stackRatio;
  out.lightHex = hex;
  out.emissiveHex = hex;
  out.lightIntensity = baseIntensity * (0.76 + 0.34 * flicker);
  out.emissiveStrength = baseEmissive * (0.58 + 0.54 * flickerPulse);
  out.lightDistance = 7.0 + 1.1 * stackRatio;
}

function samplePoisonInto(out: AilmentSample, t: number, stackRatio: number, reducedMotion: boolean): void {
  const throb = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3.1);
  const throbPulse = throb * throb * (3 - 2 * throb);
  const hex = lerpHex(PLAYER_GLOW_COLORS.poisonDeep, PLAYER_GLOW_COLORS.poison, 0.35 + 0.65 * throb);
  const baseIntensity = 1.2 + 0.42 * stackRatio;
  const baseEmissive = 0.46 + 0.26 * stackRatio;
  out.id = 'poison';
  out.weight = 0.45 + 0.55 * stackRatio;
  out.stackRatio = stackRatio;
  out.lightHex = hex;
  out.emissiveHex = hex;
  out.lightIntensity = baseIntensity * (0.72 + 0.34 * throb);
  out.emissiveStrength = baseEmissive * (0.54 + 0.6 * throbPulse);
  out.lightDistance = 6.8 + 0.9 * stackRatio;
}

function sampleShockInto(out: AilmentSample, t: number, stackRatio: number, reducedMotion: boolean): void {
  let arc = 0.55;
  if (!reducedMotion) {
    // Five jumps a second are two and a half flashes, under the limit of three (photosensitive-safety).
    const stepIdx = Math.floor(t * 5);
    const stepArc = 0.5 + 0.5 * Math.sin(stepIdx * 12.9898);
    const wave = 0.5 + 0.5 * Math.sin(t * Math.PI * 5);
    arc = clamp01(0.75 * stepArc + 0.25 * wave);
  }
  const arcSnap = arc * arc;
  // Sweep within [0.28, 0.84] between ultraviolet (#7A3CFF) and cyan (#18E0D0) so b >= g > r holds.
  const hex = lerpHex(PLAYER_GLOW_COLORS.shockArc, PLAYER_GLOW_COLORS.shockCyan, 0.28 + 0.56 * arc);
  const baseIntensity = 1.28 + 0.5 * stackRatio;
  const baseEmissive = 0.5 + 0.28 * stackRatio;
  out.id = 'shock';
  out.weight = 0.45 + 0.55 * stackRatio;
  out.stackRatio = stackRatio;
  out.lightHex = hex;
  out.emissiveHex = hex;
  out.lightIntensity = baseIntensity * (0.7 + 0.48 * arc);
  out.emissiveStrength = baseEmissive * (0.52 + 0.64 * arcSnap);
  out.lightDistance = 7.1 + 1.1 * stackRatio;
}

function sampleAilmentInto(
  out: AilmentSample,
  id: AilmentId,
  t: number,
  stackRatio: number,
  reducedMotion: boolean,
): void {
  switch (id) {
    case 'burn':
      sampleBurnInto(out, t, stackRatio, reducedMotion);
      break;
    case 'poison':
      samplePoisonInto(out, t, stackRatio, reducedMotion);
      break;
    case 'shock':
      sampleShockInto(out, t, stackRatio, reducedMotion);
      break;
  }
}

function sampleOutranks(a: AilmentSample, b: AilmentSample): boolean {
  return (
    a.stackRatio > b.stackRatio ||
    (a.stackRatio === b.stackRatio && AILMENT_PRIORITY[a.id] > AILMENT_PRIORITY[b.id])
  );
}

/**
 * Pure deterministic waveform & color solver for K-04's player light and TSL emissive accent.
 * Never reads wall-clock time or Math.random, and never mutates input.
 */
export function computePlayerGlowState(input: PlayerGlowInput): PlayerGlowState {
  const t = Number.isFinite(input.time) ? input.time : 0;
  const hpRatio = clamp01(input.hpRatio);
  const reducedMotion = Boolean(input.reducedMotion || input.reduceFlashing);
  const dodgeBoost = input.playerState === 'dodge' ? 1 : 0;
  const deadFactor = input.playerState === 'dead' ? 0.35 : 1;
  const debtRatio = clamp01((input.staticDebt ?? 0) / 100);
  const tierScale = input.qualityTier === 'low' || input.qualityTier === 'minimal' ? 0.75 : 1;

  // Collect active ailments from read-only snapshot into preallocated scratch slots.
  let activeCount = 0;
  const ailments = input.ailments;
  if (ailments) {
    for (const id of AILMENT_IDS) {
      const slot = ailments[id];
      if (!slot?.active || slot.stacks <= 0) continue;
      const maxStacks = Math.max(1, AILMENT_DEFS[id].maxStacks);
      const stackRatio = clamp01(slot.stacks / maxStacks);
      sampleAilmentInto(SCRATCH_SAMPLES[activeCount] as AilmentSample, id, t, stackRatio, reducedMotion);
      activeCount++;
    }
  }

  if (activeCount === 0) {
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
      stripFault: stripFault(t, reducedMotion),
      dominantAilment: null,
    };
  }

  // Sort active scratch slots descending by stackRatio, breaking ties via AILMENT_PRIORITY.
  for (let i = 1; i < activeCount; i++) {
    for (let j = i; j > 0; j--) {
      const curr = SCRATCH_SAMPLES[j] as AilmentSample;
      const prev = SCRATCH_SAMPLES[j - 1] as AilmentSample;
      if (sampleOutranks(curr, prev)) {
        SCRATCH_SAMPLES[j] = prev;
        SCRATCH_SAMPLES[j - 1] = curr;
      } else {
        break;
      }
    }
  }

  const dominant = SCRATCH_SAMPLES[0];
  let maxDist = dominant.lightDistance;
  for (let i = 1; i < activeCount; i++) {
    const s = SCRATCH_SAMPLES[i] as AilmentSample;
    if (s.lightDistance > maxDist) maxDist = s.lightDistance;
  }

  let lightHex = dominant.lightHex;
  let emissiveHex = dominant.emissiveHex;
  let lightIntensity = dominant.lightIntensity;
  let emissiveStrength = dominant.emissiveStrength;
  const lightDistance = maxDist;

  if (activeCount > 1 && !reducedMotion) {
    if (activeCount === 2) {
      const a = SCRATCH_SAMPLES[0];
      const b = SCRATCH_SAMPLES[1];
      const wave = 0.5 - 0.5 * Math.cos(t * Math.PI * 1.9);
      const rawU = smoothstep(0.18, 0.86, wave);
      const domBias = 1 + 0.5 * clamp01(a.stackRatio - b.stackRatio);
      const u = rawU ** domBias;
      lightHex = hsvLerpHex(a.lightHex, b.lightHex, u);
      emissiveHex = hsvLerpHex(a.emissiveHex, b.emissiveHex, u);
      lightIntensity = a.lightIntensity + (b.lightIntensity - a.lightIntensity) * u;
      emissiveStrength = a.emissiveStrength + (b.emissiveStrength - a.emissiveStrength) * u;
    } else {
      const seg = (((t * 1.35) % 3) + 3) % 3;
      const idxA = Math.min(2, Math.floor(seg));
      const idxB = (idxA + 1) % 3;
      const frac = seg - idxA;
      const u = smoothstep(0.45, 0.95, frac);
      const a = SCRATCH_SAMPLES[idxA] as AilmentSample;
      const b = SCRATCH_SAMPLES[idxB] as AilmentSample;
      lightHex = hsvLerpHex(a.lightHex, b.lightHex, u);
      emissiveHex = hsvLerpHex(a.emissiveHex, b.emissiveHex, u);
      lightIntensity = a.lightIntensity + (b.lightIntensity - a.lightIntensity) * u;
      emissiveStrength = a.emissiveStrength + (b.emissiveStrength - a.emissiveStrength) * u;
    }
  }

  lightIntensity = (lightIntensity + dodgeBoost * 0.25 + debtRatio * 0.1) * deadFactor;
  emissiveStrength = (emissiveStrength + dodgeBoost * 0.15 + debtRatio * 0.2) * deadFactor;

  return {
    lightHex,
    lightIntensity: clamp(lightIntensity, MIN_LIGHT_INTENSITY, MAX_LIGHT_INTENSITY),
    lightDistance: Math.max(1, lightDistance * tierScale),
    emissiveHex,
    emissiveStrength: clamp(emissiveStrength, 0, MAX_EMISSIVE_STRENGTH),
    stripFault: stripFault(t, reducedMotion),
    dominantAilment: dominant.id,
  };
}

/** The colour of `light`, taken back near by as much as the square of the distance would add. */
function evenColor(light: THREE.PointLight): Node<'vec3'> {
  const tint = uniform(new THREE.Color()).onRenderUpdate((_, self) => {
    self.value.copy(light.color).multiplyScalar(light.intensity);
  });
  const way = positionWorld.sub(lightPosition(light));
  return tint.mul(
    way
      .dot(way)
      .div(PLAYER_LIGHT_REACH ** 2)
      .min(1),
  ) as unknown as Node<'vec3'>;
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
  (light as THREE.PointLight & { colorNode?: Node<'vec3'> }).colorNode = evenColor(light);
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
