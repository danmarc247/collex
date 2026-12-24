/** The Rig Inspection Pad of Outpost I: where it lies and who stands on it. */

/** Beside Dr. Solis' bay, inside the reach of that station. On the pad, the pad comes first. */
export const INSPECTION_PAD_SPOT = Object.freeze({ x: 21.95, z: 31.05 });
export const INSPECTION_PAD_RADIUS = 1.15;

export function onInspectionPad(
  run: { readonly scene: string; readonly depth: number },
  at: { readonly x: number; readonly z: number },
): boolean {
  if (run.scene !== 'hub' || run.depth !== 0) return false;
  return Math.hypot(at.x - INSPECTION_PAD_SPOT.x, at.z - INSPECTION_PAD_SPOT.z) <= INSPECTION_PAD_RADIUS;
}
