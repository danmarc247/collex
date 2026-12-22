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
}): ScreenFeedback {
  const { rig } = deps;
  const flash = createFlashLimiter();
  let hitStop = 0;

  const onHit = (e: Extract<SimEvent, { type: 'hit' }>, calm: boolean): void => {
    if (e.player) {
      if (!calm) rig.addShake(GAME.shake.hurt);
      flash.flash(0.22, 0xd1123f);
      flash.addPulse(0.6);
      if (!calm) hitStop = Math.max(hitStop, GAME.hitStop.hurt);
      return;
    }
    if (!calm) rig.addShake(e.crit ? GAME.shake.crit : GAME.shake.hit);
    if (e.crit) flash.addPulse(0.35);
    if (!calm && (e.killed || e.crit)) {
      hitStop = Math.max(hitStop, e.crit ? GAME.hitStop.crit : GAME.hitStop.kill);
    }
  };

  return {
    flash,
    handle(events) {
      const calm = deps.reducedMotion();
      for (const e of events) {
        if (e.type === 'hit') onHit(e, calm);
        else if (e.type === 'explosion') {
          if (!calm) rig.addShake(GAME.shake.explosion);
          flash.flash(0.18, 0xffb347);
        } else if (e.type === 'stim') {
          flash.flash(0.2, 0x22e89a);
          flash.addPulse(0.35);
        } else if (e.type === 'death' && !calm) rig.addShake(GAME.shake.death);
      }
    },
    holds(dt) {
      if (hitStop <= 0) return false;
      hitStop -= dt;
      return true;
    },
  };
}
