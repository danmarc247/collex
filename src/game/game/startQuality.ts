import { pickTier } from '../../engine/quality';
import type { GameOptions } from './types';
export function startQuality(opts: GameOptions) {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return pickTier(
    opts.testMode,
    opts.settings.quality,
    { backend: opts.backend, memoryGB: nav.deviceMemory, cores: nav.hardwareConcurrency },
    opts.quality,
  );
}
