/** How loud every zone is at a position. */

import { clamp01 } from '../spatial';
import { HUB_GAIN_CEILING_LINEAR } from './loudness.data';
import { HUB_ACOUSTIC_ZONES, HUB_ZONE_IDS, type HubZoneWeights } from './zones.data';

/** Smooth cubic falloff in [0, 1]: 1 inside `coreRadius`, 0 at/beyond `maxRadius`. */
function smoothDistanceWeight(distance: number, coreRadius: number, maxRadius: number): number {
  if (!Number.isFinite(distance) || distance < 0) return 0;
  if (distance >= maxRadius) return 0;
  if (distance <= coreRadius) return 1;
  const span = Math.max(1e-6, maxRadius - coreRadius);
  const t = clamp01((maxRadius - distance) / span);
  return t * t * (3 - 2 * t);
}

/**
 * Pure deterministic zone-weight mixer for Outpost-04's 5 acoustic zones.
 *
 * Returns smooth distance-weighted gains in [0, 1] normalized so the total sum
 * never exceeds 1.0 (guaranteeing bounded headroom when combined with `HUB_GAIN_CEILING_LINEAR`).
 */
export function computeHubZoneWeights(x: number, z: number): HubZoneWeights {
  const weights: HubZoneWeights = {
    rotunda_hum: 0,
    skylight_rain: 0,
    conduit_water: 0,
    gaffer_buzz: 0,
    gate_resonance: 0,
  };
  if (!Number.isFinite(x) || !Number.isFinite(z)) return weights;

  let sum = 0;
  for (const id of HUB_ZONE_IDS) {
    const zone = HUB_ACOUSTIC_ZONES[id];
    const d = Math.hypot(x - zone.x, z - zone.z);
    const w = smoothDistanceWeight(d, zone.coreRadius, zone.maxRadius);
    weights[id] = w;
    sum += w;
  }

  if (sum > 1) {
    for (const id of HUB_ZONE_IDS) {
      weights[id] /= sum;
    }
  }

  return weights;
}

/**
 * Scales normalized zone weights by the `-18 LUFS` linear gain ceiling so stacked
 * emitters preserve target headroom.
 */
export function computeHubEmitterGains(x: number, z: number, duckGain = 1): HubZoneWeights {
  const weights = computeHubZoneWeights(x, z);
  const safeDuck = Number.isFinite(duckGain) ? clamp01(duckGain) : 1;
  const scale = HUB_GAIN_CEILING_LINEAR * safeDuck;
  return {
    rotunda_hum: weights.rotunda_hum * scale,
    skylight_rain: weights.skylight_rain * scale,
    conduit_water: weights.conduit_water * scale,
    gaffer_buzz: weights.gaffer_buzz * scale,
    gate_resonance: weights.gate_resonance * scale,
  };
}
