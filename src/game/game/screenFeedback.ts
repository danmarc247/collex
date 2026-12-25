import { observeElite } from '../../sim/observations';

/** What hits, explosions and stims do to the screen: shake, flash, and the short freeze of a heavy hit. */

import type { SimEvent } from '../../sim/world/events';
import type { Sim } from '../../sim/world/sim';
import type { CameraRig } from '../camera';
import { applyFeedback, feedbackFor } from '../contracts/feedback';
import { createFlashLimiter, type FlashLimiter } from '../flashLimiter';

export interface ScreenFeedback {
  readonly flash: FlashLimiter;
  handle(events: readonly SimEvent[]): void;
  /** True while a heavy hit holds the simulation still; each call uses up `dt` seconds of it. */
  holds(dt: number): boolean;
}

export function createScreenFeedback(deps: {
  rig: Pick<CameraRig, 'addShake'>;
  reducedMotion(): boolean;
  sim?: Sim;
  testMode?: boolean;
  scales?(): { shakeScale: number; flashScale: number };
}): ScreenFeedback {
  const { rig } = deps;
  const flash = createFlashLimiter();
  let freeze = { remaining: 0, refractory: 0 };
  const idle = feedbackFor([], false);
  const isElite = (id: number) => {
    return deps.sim ? observeElite(deps.sim, id) : false;
  };
  const reduced = () => deps.testMode || deps.reducedMotion();
  return {
    flash,
    handle(events) {
      if (!events.length) return;
      const reducedMotion = reduced();
      const request = feedbackFor(events, reducedMotion, { ...deps.scales?.(), isElite });
      const next = applyFeedback(freeze, request, { elapsedSteps: 0, reducedMotion });
      freeze = next;
      if (next.shake > 0) rig.addShake(next.shake);
      if (next.flash.amount > 0) flash.flash(next.flash.amount, next.flash.color);
      if (next.pulse > 0) flash.addPulse(next.pulse);
    },
    holds(dt) {
      if (!freeze.remaining && !freeze.refractory) return false;
      const reducedMotion = reduced();
      const holding = freeze.remaining > 0 && !reducedMotion;
      freeze = applyFeedback(freeze, idle, { elapsedSteps: dt * 60, reducedMotion });
      return holding;
    },
  };
}
