/** What hits, explosions and stims do to the screen: shake, flash, and the short freeze of a heavy hit. */
import type { SimEvent } from '../../sim/events';
import type { CameraRig } from '../camera';
import { createFlashLimiter, type FlashLimiter } from '../flashLimiter';
import { GAME } from './tuning.data';

export interface ScreenFeedback {
  readonly flash: FlashLimiter;
  handle(events: readonly SimEvent[]): void;
  /** True while a heavy hit holds the simulation still; each call uses up `dt` seconds of it. */
  holds(dt: number): boolean;
}

export function createScreenFeedback(deps: {
  rig: Pick<CameraRig, 'addShake'>;
  reducedMotion(): boolean;
  testMode?: boolean;
  scales?(): { shakeScale: number; flashScale: number };
}): ScreenFeedback {
  const { rig } = deps;
  const flash = createFlashLimiter();
  let hitStop = 0;

  const shake = (amount: number) => {
    const strength = amount * (deps.scales?.().shakeScale ?? 1);
    if (strength > 0) rig.addShake(strength);
  };
  const showFlash = (amount: number, color: number) => {
    const strength = amount * (deps.scales?.().flashScale ?? 1);
    if (strength > 0) flash.flash(strength, color);
  };
  const onHit = (e: Extract<SimEvent, { type: 'hit' }>, calm: boolean): void => {
    if (e.player) {
      if (!calm) shake(GAME.shake.hurt);
      showFlash(0.22, 0xd1123f);
      flash.addPulse(0.6);
      if (!calm) hitStop = Math.max(hitStop, GAME.hitStop.hurt);
      return;
    }
    if (!calm) shake(e.crit ? GAME.shake.crit : GAME.shake.hit);
    if (e.crit) flash.addPulse(0.35);
    if (!calm && (e.killed || e.crit)) {
      hitStop = Math.max(hitStop, e.crit ? GAME.hitStop.crit : GAME.hitStop.kill);
    }
  };

  return {
    flash,
    handle(events) {
      const calm = deps.testMode || deps.reducedMotion();
      for (const e of events) {
        if (e.type === 'hit') onHit(e, calm);
        else if (e.type === 'explosion') {
          if (!calm) shake(GAME.shake.explosion);
          showFlash(0.18, 0xffb347);
        } else if (e.type === 'stim') {
          showFlash(0.2, 0x22e89a);
          flash.addPulse(0.35);
        } else if (e.type === 'death' && !calm) shake(GAME.shake.death);
      }
    },
    holds(dt) {
      if (hitStop <= 0) return false;
      hitStop -= dt;
      return true;
    },
  };
}
