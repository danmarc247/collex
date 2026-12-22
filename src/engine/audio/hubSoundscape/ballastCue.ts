/** Couples the flicker of a tube to its click and buzz. */

import { clamp01 } from '../spatial';
import { HUB_BALLAST_BUZZ_SCALE } from './loudness.data';

export type BallastCueKind = 'none' | 'ignition' | 'dropout' | 'dip';

export interface BallastCue {
  /** True on a sharp flicker ignition, dropout, or dip that should play a ballast click. */
  readonly triggerClick: boolean;
  /** Transition classification for the click cue. */
  readonly kind: BallastCueKind;
  /** Ballast click transient gain (0..1). */
  readonly clickGain: number;
  /** Continuous electrical ballast buzz gain (0..1), proportional to `nextIntensity`. */
  readonly buzzGain: number;
  /** Micro-arc crackle gain (0..1) during jittering/transitional flicker states. */
  readonly crackleGain: number;
}

export const sanitizeUnit = (v: number): number => (Number.isFinite(v) ? clamp01(v) : 0);

/**
 * Couples `flicker.ts` intensity transitions to synchronized ballast click and
 * continuous micro-buzz audio cues.
 */
export function flickerToBallastCue(prevIntensity: number, nextIntensity: number): BallastCue {
  const prev = sanitizeUnit(prevIntensity);
  const next = sanitizeUnit(nextIntensity);
  const delta = next - prev;
  const absDelta = Math.abs(delta);

  let kind: BallastCueKind = 'none';
  let triggerClick = false;

  // Threshold 0.6 mirrors `flickerStruck` in `src/engine/flicker.ts`; require >= 0.15 step
  // so smooth `pulse` sine waves do not falsely fire ballast clicks.
  if (prev <= 0.6 && next > 0.6 && absDelta >= 0.15) {
    kind = 'ignition';
    triggerClick = true;
  } else if (prev > 0.6 && next <= 0.6 && absDelta >= 0.15) {
    kind = 'dropout';
    triggerClick = true;
  } else if (absDelta >= 0.25) {
    kind = 'dip';
    triggerClick = true;
  }

  const clickGain = triggerClick ? clamp01(0.45 + 0.55 * absDelta) : 0;
  const buzzGain = clamp01(next * HUB_BALLAST_BUZZ_SCALE);
  const instability = next > 0 && next < 0.95 ? (1 - next) * 0.25 : 0;
  const crackleGain = clamp01(absDelta * 0.8 + instability);

  return {
    triggerClick,
    kind,
    clickGain,
    buzzGain,
    crackleGain,
  };
}
