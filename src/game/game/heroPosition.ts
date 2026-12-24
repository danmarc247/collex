/** Where the hero is on screen: between the last two simulation steps. */

import { observeWorld } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import type { Point } from './targets';

export interface HeroPosition {
  /** Always the same object, moved by `at()`. */
  readonly focus: Point;
  /** Moves `focus` to the hero, `alpha` of the way from the previous step to the last one. */
  at(alpha: number): Point;
  /** Position and direction of the last step, or null without a hero. */
  pose(): { x: number; z: number; angle: number } | null;
}

export function createHeroPosition(sim: Sim): HeroPosition {
  const focus = { x: sim.level.start.x, z: sim.level.start.z };
  return {
    focus,
    at(alpha) {
      const e = observeWorld(sim).players[0];
      const p = e?.position;
      if (!e || !p) return focus;
      const q = e.previous;
      focus.x = q.x + (p.x - q.x) * alpha;
      focus.z = q.z + (p.z - q.z) * alpha;
      return focus;
    },
    pose() {
      const e = observeWorld(sim).players[0];
      const p = e?.position;
      const f = e?.facing;
      return p && f ? { x: p.x, z: p.z, angle: f.angle } : null;
    },
  };
}
