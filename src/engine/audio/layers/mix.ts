/** Pure functions from a mix to zone weights, reverb character and layer levels. */

import { ZONES, type Zone } from '../../../shared/worldVocab';
import type { AudioMix } from '../api';
import { placeKeep } from '../placeAmbience';
import { clamp01 } from '../spatial';
import { FINALE_EMITTER_WHINE_ID } from './table/finaleSilence.data';
import { LAYERS } from './table/index';
import { AUDIO_TUNING } from './tuning.data';
import { ZONE_CHARACTER, type ZoneCharacter } from './zoneCharacter.data';

const EMITTER_OFF_TAGS = new Set(['electric', 'light', 'emitter', 'run']);
const WATER_STILL_TAGS = new Set(['rain', 'water', 'weather']);
const WATER_STILL_IDS = new Set(['indoor_rain', 'empty_chair']);
const LAYER_COUNT = LAYERS.length;
const ZONE_COUNT = ZONES.length;

function hasAnyTag(tags: readonly string[], set: ReadonlySet<string>): boolean {
  for (let i = 0; i < tags.length; i++) if (set.has(tags[i] as string)) return true;
  return false;
}

/** Normalized zone weights of a mix (falls back to the theme's zone when the mix has none). */
export function zoneWeights(
  mix: AudioMix,
  fallback: Zone = 'street',
  out?: Record<Zone, number>,
): Record<Zone, number> {
  const res = out ?? ({} as Record<Zone, number>);
  let sum = 0;
  for (let i = 0; i < ZONE_COUNT; i++) {
    const z = ZONES[i] as Zone;
    const w = mix.zones[z] ?? 0;
    if (w > 0) {
      res[z] = w;
      sum += w;
    } else {
      res[z] = 0;
    }
  }
  if (sum <= 1e-6) {
    res[fallback] = 1;
    return res;
  }
  if (sum > 1) {
    const inv = 1 / sum;
    for (let i = 0; i < ZONE_COUNT; i++) res[ZONES[i] as Zone] *= inv;
  }
  return res;
}

/** Zone reverb character blended by zone weights. */
export function blendCharacter(weights: Record<Zone, number>, out?: ZoneCharacter): ZoneCharacter {
  const c: ZoneCharacter = out ?? { hall: 0, room: 0, preDelay: 0, metal: 0, delay: 0, plink: 0 };
  c.hall = 0;
  c.room = 0;
  c.preDelay = 0;
  c.metal = 0;
  c.delay = 0;
  c.plink = 0;
  let sum = 0;
  for (let i = 0; i < ZONE_COUNT; i++) {
    const z = ZONES[i] as Zone;
    const w = weights[z];
    if (w <= 0) continue;
    const zc = ZONE_CHARACTER[z];
    c.hall += zc.hall * w;
    c.room += zc.room * w;
    c.preDelay += zc.preDelay * w;
    c.metal += zc.metal * w;
    c.delay += zc.delay * w;
    c.plink += zc.plink * w;
    sum += w;
  }
  if (sum <= 1e-6) {
    const st = ZONE_CHARACTER.street;
    c.hall = st.hall;
    c.room = st.room;
    c.preDelay = st.preDelay;
    c.metal = st.metal;
    c.delay = st.delay;
    c.plink = st.plink;
    return c;
  }
  const inv = 1 / sum;
  c.preDelay *= inv;
  c.metal *= inv;
  c.plink *= inv;
  return c;
}

/** Target gain (0..1) per layer id for a mix. Pure unless `out` / `weightsOut` buffers are supplied. */
export function layerGains(
  mix: AudioMix,
  depth: number,
  fallback: Zone = 'street',
  place?: string,
  out?: Record<string, number>,
  weightsOut?: Record<Zone, number>,
): Record<string, number> {
  const w = zoneWeights(mix, fallback, weightsOut);
  const fs = mix.finaleSilence;
  const res = out ?? {};
  const combat = clamp01(mix.combat);
  const compliance = clamp01(mix.compliance);
  const friction = clamp01(mix.friction);
  const depthFactor = 0.35 + 0.65 * clamp01(depth / AUDIO_TUNING.fullDepth);
  const calmScale = 1 - 0.25 * combat;
  const moodScale =
    mix.storyMood === 'void' ? 0 : mix.storyMood === 'hold' ? 0.25 : mix.storyMood === 'hush' ? 0.55 : 1;

  for (let i = 0; i < LAYER_COUNT; i++) {
    const layer = LAYERS[i];
    if (!layer) continue;
    if (layer.id === FINALE_EMITTER_WHINE_ID) {
      res[layer.id] = (fs?.emitterOn && !fs.emitterOff ? 0.85 : 0) * moodScale;
      continue;
    }
    let g = 0;
    for (let j = 0; j < ZONE_COUNT; j++) {
      const z = ZONES[j] as Zone;
      const wz = w[z];
      if (wz > 0) g += wz * (layer.zones[z] ?? 0);
    }
    g = g * placeKeep(place, layer) + (place === undefined ? 0 : (layer.places?.[place] ?? 0));
    switch (layer.reactsTo) {
      case 'combat':
        g *= combat;
        break;
      case 'compliance':
        g *= compliance;
        break;
      case 'friction':
        g *= friction;
        break;
      case 'depth':
        g *= depthFactor;
        break;
      default:
        // Fighting pushes the quiet world a little back; friction nudges everything off-true.
        g *= calmScale;
        break;
    }
    if (fs?.emitterOff && hasAnyTag(layer.tags, EMITTER_OFF_TAGS)) g = 0;
    if (fs?.waterStill && (WATER_STILL_IDS.has(layer.id) || hasAnyTag(layer.tags, WATER_STILL_TAGS))) g = 0;
    if (moodScale !== 1) g *= moodScale;
    res[layer.id] = clamp01(g);
  }
  return res;
}

const topGainsScratch = new Float64Array(64);

/** The layer ids that should run for these targets: loudest first, capped. Zero-alloc when `out` is passed. */
export function chooseRunning(
  targets: Record<string, number>,
  max: number = AUDIO_TUNING.maxLayers,
  out?: string[],
): string[] {
  const res = out ?? [];
  res.length = 0;
  if (max <= 0) return res;
  const gains = max <= topGainsScratch.length ? topGainsScratch : new Float64Array(max);
  let len = 0;
  for (const id in targets) {
    const g = targets[id] ?? 0;
    if (g <= 0.002) continue;
    if (len === max) {
      const lastG = gains[max - 1] as number;
      if (g < lastG || (g === lastG && id >= (res[max - 1] as string))) continue;
    }
    let pos = len < max ? len++ : max - 1;
    while (pos > 0) {
      const prevG = gains[pos - 1] as number;
      if (g < prevG || (g === prevG && id >= (res[pos - 1] as string))) break;
      gains[pos] = prevG;
      res[pos] = res[pos - 1] as string;
      pos--;
    }
    gains[pos] = g;
    res[pos] = id;
  }
  res.length = len;
  return res;
}

/** Pre-allocated scratch buffers for zero-allocation ambience mix evaluation inside `AudioEngineCore`. */
export interface MixScratch {
  readonly weights: Record<Zone, number>;
  readonly targets: Record<string, number>;
  readonly char: ZoneCharacter;
  readonly chosen: string[];
  readonly keys: string[];
}

export function createMixScratch(): MixScratch {
  return {
    weights: {} as Record<Zone, number>,
    targets: {},
    char: { hall: 0, room: 0, preDelay: 0, metal: 0, delay: 0, plink: 0 },
    chosen: [],
    keys: [],
  };
}

/** Smoothly interpolates `cur` toward `want` by factor `k` in place. */
export function smoothCharacter(cur: ZoneCharacter, want: ZoneCharacter, k: number): void {
  cur.hall += (want.hall - cur.hall) * k;
  cur.room += (want.room - cur.room) * k;
  cur.preDelay += (want.preDelay - cur.preDelay) * k;
  cur.metal += (want.metal - cur.metal) * k;
  cur.delay += (want.delay - cur.delay) * k;
  cur.plink += (want.plink - cur.plink) * k;
}
