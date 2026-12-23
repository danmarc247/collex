import { type Act2FoundryZoneId, round4 } from './constants';
import type { Act2ZoneHazardProfile, FoundryHazardPool } from './profiles';
import type { FerrofluidSurgeState } from './tide';

/** Computes effective pool radius under the current ferrofluid surge tide. */
export function effectivePoolRadius(
  pool: FoundryHazardPool,
  surge: FerrofluidSurgeState,
  zoneId: Act2FoundryZoneId,
): number {
  if (pool.kind === 'ferrofluid' && zoneId === 'ferrofluid_forge') {
    return round4(pool.baseRadius * surge.activeRadiusScale);
  }
  return pool.baseRadius;
}

/** Computes deterministic thermal-magnetic resonance intensity in `[0, 1]` for `amber_dew`. */
export function computeThermalMagneticResonance(
  profile: Act2ZoneHazardProfile,
  tick: number,
): { phase: number; intensity: number } {
  if (!profile.hasThermalMagneticResonance || profile.resonanceCycleSteps <= 0) {
    return { phase: 0, intensity: 0 };
  }
  const phase = (tick % profile.resonanceCycleSteps) / profile.resonanceCycleSteps;
  const intensity = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  return { phase: round4(phase), intensity: round4(intensity) };
}
