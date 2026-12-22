/** Lowers the hub while a conversation or a menu is open. */

import { clamp01 } from '../spatial';
import { detectTestMode } from './audioContext';
import { HUB_DUCK_GAIN, HUB_DUCK_RAMP_MS } from './loudness.data';

export interface DuckingOptions {
  currentGain?: number;
  testMode?: boolean;
}

/**
 * Conversation & modal overlay ducking controller.
 *
 * Smoothly ramps between `1.0` and `-6 dB` (`HUB_DUCK_GAIN ≈ 0.5012`) over `200 ms`.
 * - 2-argument call `(overlayOpen, dtMs)`: computes the gain after `dtMs` elapsed since state change.
 * - 3/4-argument call `(overlayOpen, dtMs, currentGain, testMode)` or options object: steps from `currentGain`.
 * - In `?test=1` mute mode (`testMode === true`), snaps instantaneously to the target gain.
 */
export function computeDuckingGain(
  overlayOpen: boolean,
  dtMs: number,
  currentOrOpts?: number | DuckingOptions,
  testModeArg?: boolean,
): number {
  const opts: DuckingOptions =
    typeof currentOrOpts === 'object' && currentOrOpts !== null
      ? currentOrOpts
      : { currentGain: currentOrOpts, testMode: testModeArg };

  const target = overlayOpen ? HUB_DUCK_GAIN : 1;
  const isTest = detectTestMode(opts.testMode);
  if (isTest) return target;

  const safeDt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0;
  if (opts.currentGain === undefined) {
    const t = clamp01(safeDt / HUB_DUCK_RAMP_MS);
    return overlayOpen ? 1 + (HUB_DUCK_GAIN - 1) * t : HUB_DUCK_GAIN + (1 - HUB_DUCK_GAIN) * t;
  }

  const current = Number.isFinite(opts.currentGain)
    ? clamp01(opts.currentGain)
    : overlayOpen
      ? 1
      : HUB_DUCK_GAIN;
  const maxStep = ((1 - HUB_DUCK_GAIN) * safeDt) / HUB_DUCK_RAMP_MS;
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}
