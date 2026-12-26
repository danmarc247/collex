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

/** Allocates a zeroed `HubZoneWeights` record for reuse across frames. */
export function createHubZoneWeights(): HubZoneWeights {
  return {
    rotunda_hum: 0,
    skylight_rain: 0,
    conduit_water: 0,
    gaffer_buzz: 0,
    gate_resonance: 0,
  };
}

/**
 * Zero-allocation zone-weight mixer for Outpost-04's 5 acoustic zones, writing into `out`.
 *
 * Writes smooth distance-weighted gains in [0, 1] normalized so the total sum
 * never exceeds 1.0 (guaranteeing bounded headroom when combined with `HUB_GAIN_CEILING_LINEAR`).
 */
export function computeHubZoneWeightsInto(x: number, z: number, out: HubZoneWeights): HubZoneWeights {
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    for (const id of HUB_ZONE_IDS) out[id] = 0;
    return out;
  }

  let sum = 0;
  for (const id of HUB_ZONE_IDS) {
    const zone = HUB_ACOUSTIC_ZONES[id];
    const d = Math.hypot(x - zone.x, z - zone.z);
    const w = smoothDistanceWeight(d, zone.coreRadius, zone.maxRadius);
    out[id] = w;
    sum += w;
  }

  if (sum > 1) {
    for (const id of HUB_ZONE_IDS) {
      out[id] /= sum;
    }
  }

  return out;
}

/**
 * Scales precomputed normalized zone `weights` by the `-18 LUFS` linear gain ceiling
 * and `duckGain` into `out` with zero allocations.
 */
export function scaleHubEmitterGainsInto(
  weights: Readonly<HubZoneWeights>,
  duckGain: number,
  out: HubZoneWeights,
): HubZoneWeights {
  const safeDuck = Number.isFinite(duckGain) ? clamp01(duckGain) : 1;
  const scale = HUB_GAIN_CEILING_LINEAR * safeDuck;
  for (const id of HUB_ZONE_IDS) {
    out[id] = weights[id] * scale;
  }
  return out;
}

/**
 * Pure deterministic zone-weight mixer for Outpost-04's 5 acoustic zones.
 *
 * Returns smooth distance-weighted gains in [0, 1] normalized so the total sum
 * never exceeds 1.0 (guaranteeing bounded headroom when combined with `HUB_GAIN_CEILING_LINEAR`).
 */
export function computeHubZoneWeights(x: number, z: number): HubZoneWeights {
  return computeHubZoneWeightsInto(x, z, createHubZoneWeights());
}

/**
 * Scales normalized zone weights by the `-18 LUFS` linear gain ceiling so stacked
 * emitters preserve target headroom. Pass precomputed `weights` to avoid recomputation.
 */
export function computeHubEmitterGains(
  x: number,
  z: number,
  duckGain = 1,
  weights?: Readonly<HubZoneWeights>,
): HubZoneWeights {
  const resolved = weights ?? computeHubZoneWeights(x, z);
  return scaleHubEmitterGainsInto(resolved, duckGain, createHubZoneWeights());
}
