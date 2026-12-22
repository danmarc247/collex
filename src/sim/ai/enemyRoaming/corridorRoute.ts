/** Checks the waypoints of a corridor patrol: number and span. */

import { distXZ } from './motion';
import { ROAMING_TUNING } from './tuning.data';
import type { Vec2XZ } from './types';

export interface CorridorValidationResult {
  readonly valid: boolean;
  readonly waypointCount: number;
  readonly pathLengthM: number;
  readonly maxSpanM: number;
  readonly reason: string | null;
}

/** Measures waypoint count, path length, and maximum span for a `small_corridor` route. */
export function validateCorridorWaypoints(waypoints: readonly Vec2XZ[]): CorridorValidationResult {
  const count = waypoints.length;
  if (count < ROAMING_TUNING.smallCorridorMinWaypoints || count > ROAMING_TUNING.smallCorridorMaxWaypoints) {
    return {
      valid: false,
      waypointCount: count,
      pathLengthM: 0,
      maxSpanM: 0,
      reason: `small_corridor requires ${ROAMING_TUNING.smallCorridorMinWaypoints} to ${ROAMING_TUNING.smallCorridorMaxWaypoints} waypoints`,
    };
  }

  let pathLengthM = 0;
  for (let i = 1; i < count; i++) {
    const prev = waypoints[i - 1] as Vec2XZ;
    const curr = waypoints[i] as Vec2XZ;
    pathLengthM += distXZ(prev, curr);
  }

  let maxSpanM = 0;
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const d = distXZ(waypoints[i] as Vec2XZ, waypoints[j] as Vec2XZ);
      if (d > maxSpanM) maxSpanM = d;
    }
  }

  const minSpan = ROAMING_TUNING.smallCorridorMinSpanM;
  const maxSpan = ROAMING_TUNING.smallCorridorMaxSpanM;
  const inRange =
    (pathLengthM >= minSpan && pathLengthM <= maxSpan) || (maxSpanM >= minSpan && maxSpanM <= maxSpan);
  if (!inRange) {
    return {
      valid: false,
      waypointCount: count,
      pathLengthM,
      maxSpanM,
      reason: `small_corridor route must span ${minSpan} to ${maxSpan} meters`,
    };
  }

  return {
    valid: true,
    waypointCount: count,
    pathLengthM,
    maxSpanM,
    reason: null,
  };
}
