import { choosePaintDecay } from '../../sim/systems';
import type { PaintDecaySteps, Sim } from '../../sim/world/sim';

const durations = { off: 0, slow: 18000, fast: 3600 } as const;
export function paintDuration(mode: keyof typeof durations, testMode = false, query = ''): PaintDecaySteps {
  const override = testMode ? new URLSearchParams(query).get('paintDecay') : null;
  return durations[override === 'off' || override === 'fast' || override === 'slow' ? override : mode] ?? 0;
}

export function applyPaintDecay(sim: Sim, mode: keyof typeof durations): void {
  choosePaintDecay(sim, paintDuration(mode));
}
