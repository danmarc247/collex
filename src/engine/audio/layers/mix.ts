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

/** Normalized zone weights of a mix (falls back to the theme's zone when the mix has none). */
export function zoneWeights(mix: AudioMix, fallback: Zone = 'street'): Record<Zone, number> {
  const out = Object.fromEntries(ZONES.map((z) => [z, 0])) as Record<Zone, number>;
  let sum = 0;
  for (const z of ZONES) {
    const w = mix.zones[z] ?? 0;
    if (w > 0) {
      out[z] = w;
      sum += w;
    }
  }
  if (sum <= 1e-6) {
    out[fallback] = 1;
    return out;
  }
  if (sum > 1) for (const z of ZONES) out[z] /= sum;
  return out;
}

/** Zone reverb character blended by zone weights. */
export function blendCharacter(weights: Record<Zone, number>): ZoneCharacter {
  const c: ZoneCharacter = { hall: 0, room: 0, preDelay: 0, metal: 0, delay: 0, plink: 0 };
  let sum = 0;
  for (const z of ZONES) {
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
  if (sum <= 1e-6) return { ...ZONE_CHARACTER.street };
  c.preDelay /= sum;
  c.metal /= sum;
  c.plink /= sum;
  return c;
}

/** Target gain (0..1) per layer id for a mix. Pure. */
export function layerGains(
  mix: AudioMix,
  depth: number,
  fallback: Zone = 'street',
  place?: string,
): Record<string, number> {
  const w = zoneWeights(mix, fallback);
  const fs = mix.finaleSilence;
  const out: Record<string, number> = {};
  for (const layer of LAYERS) {
    if (layer.id === FINALE_EMITTER_WHINE_ID) {
      let g = fs?.emitterOn && !fs.emitterOff ? 0.85 : 0;
      if (mix.storyMood === 'hush') g *= 0.55;
      else if (mix.storyMood === 'hold') g *= 0.25;
      else if (mix.storyMood === 'void') g = 0;
      out[layer.id] = g;
      continue;
    }
    let g = 0;
    for (const z of ZONES) g += w[z] * (layer.zones[z] ?? 0);
    g = g * placeKeep(place, layer) + (place === undefined ? 0 : (layer.places?.[place] ?? 0));
    switch (layer.reactsTo) {
      case 'combat':
        g *= clamp01(mix.combat);
        break;
      case 'compliance':
        g *= clamp01(mix.compliance);
        break;
      case 'friction':
        g *= clamp01(mix.friction);
        break;
      case 'depth':
        g *= 0.35 + 0.65 * clamp01(depth / AUDIO_TUNING.fullDepth);
        break;
      default:
        break;
    }
    // Fighting pushes the quiet world a little back; friction nudges everything off-true.
    if (layer.reactsTo === undefined) g *= 1 - 0.25 * clamp01(mix.combat);
    if (fs?.emitterOff && layer.tags.some((t) => EMITTER_OFF_TAGS.has(t))) g = 0;
    if (
      fs?.waterStill &&
      (WATER_STILL_IDS.has(layer.id) || layer.tags.some((t) => WATER_STILL_TAGS.has(t)))
    ) {
      g = 0;
    }
    if (mix.storyMood === 'hush') g *= 0.55;
    else if (mix.storyMood === 'hold') g *= 0.25;
    else if (mix.storyMood === 'void') g = 0;
    out[layer.id] = clamp01(g);
  }
  return out;
}

/** The layer ids that should run for these targets: loudest first, capped. */
export function chooseRunning(
  targets: Record<string, number>,
  max: number = AUDIO_TUNING.maxLayers,
): string[] {
  return Object.entries(targets)
    .filter(([, g]) => g > 0.002)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, max)
    .map(([id]) => id);
}
