/** Numbers of the status chips as text. */

const STEPS_PER_SECOND = 60;

export function safeNonNeg(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Rounded up to the tenth, so that "0.0s" never shows while something still lasts. */
export function formatSeconds(steps: number): string {
  const cleanSteps = safeNonNeg(steps);
  if (cleanSteps <= 0) return '0.0s';
  const tenths = Math.ceil((cleanSteps * 10) / STEPS_PER_SECOND - 1e-9);
  return `${(Math.max(1, tenths) / 10).toFixed(1)}s`;
}

export function formatAmount(value: number): string {
  const clean = Math.round(safeNonNeg(value) * 10) / 10;
  return Number.isInteger(clean) ? String(clean) : clean.toFixed(1);
}
