/** Help with attacking for players who cannot hold a button or aim finely (settings *Attack stays on*, *Aim assist*). */
import { observeTargets } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import type { Point } from './targets';

/** Half of the angle in which aim assist looks for an enemy, radians. */
const ASSIST_ANGLE = 0.52;
/** Metres past the reach of the weapon in which an enemy still draws the aim. */
const ASSIST_MARGIN = 2;

/** The living enemy closest to the aimed direction, or null when none is near it. */
export function assistedAim(sim: Sim, hero: Point, aim: Point, reach: number): Point | null {
  const wanted = Math.atan2(aim.x - hero.x, aim.z - hero.z);
  let best: Point | null = null;
  let bestAngle = ASSIST_ANGLE;
  for (const e of observeTargets(sim, 'enemy')) {
    const dx = e.x - hero.x;
    const dz = e.z - hero.z;
    if (Math.hypot(dx, dz) > reach + ASSIST_MARGIN) continue;
    const off = Math.atan2(dx, dz) - wanted;
    const angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    if (angle < bestAngle) {
      bestAngle = angle;
      best = { x: e.x, z: e.z };
    }
  }
  return best;
}

/** One press starts attacking, the next one ends it. Off: attacks as long as the button is down. */
export function createAttackToggle() {
  let down = false;
  let on = false;
  let click = false;
  return {
    button(held: boolean, enabled: boolean): boolean {
      if (held && !down) on = !on;
      down = held;
      if (!enabled) on = false;
      return enabled ? on : held;
    },
    /** A click on an enemy goes on without the button, until the next click or until `drop`. */
    click(button: { held: boolean; pressed: boolean }, onEnemy: boolean, enabled: boolean): boolean {
      if (button.pressed) click = onEnemy;
      click &&= enabled;
      return button.held || click;
    },
    dropClick() {
      click = false;
    },
    reset() {
      on = click = false;
    },
  };
}
