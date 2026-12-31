/** On the north wall of the west wing, right of Kroll's desk and outside the reach of that station. */
export const TELEMETRY_WALL_SPOT = Object.freeze({ x: 8.9, z: 13.26 });
const REACH_M = 2.2;

/** Only Outpost I has the wall itself; the shortcut opens the panel in every outpost. */
export function nearTelemetryWall(
  run: { readonly scene: string; readonly depth: number },
  at: { readonly x: number; readonly z: number },
): boolean {
  if (run.scene !== 'hub' || run.depth !== 0) return false;
  return Math.hypot(at.x - TELEMETRY_WALL_SPOT.x, at.z - TELEMETRY_WALL_SPOT.z) <= REACH_M;
}
