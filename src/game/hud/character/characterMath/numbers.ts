/** Step rate and safe number helpers shared by the profile modules. */

export const STEPS_PER_SECOND = 60;

export function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : Math.min(v, max);
}

export function finiteOrZero(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}
