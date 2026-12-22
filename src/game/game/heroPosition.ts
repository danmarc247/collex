/** Where the hero is on screen: between the last two simulation steps. */
import type { Sim } from '../../sim/sim';
import { Facing, Player, Position, PrevPosition } from '../../sim/traits';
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
      const e = sim.world.queryFirst(Player, Position);
      const p = e?.get(Position);
      if (!e || !p) return focus;
      const q = e.get(PrevPosition) ?? p;
      focus.x = q.x + (p.x - q.x) * alpha;
      focus.z = q.z + (p.z - q.z) * alpha;
      return focus;
    },
    pose() {
      const e = sim.world.queryFirst(Player, Position, Facing);
      const p = e?.get(Position);
      const f = e?.get(Facing);
      return p && f ? { x: p.x, z: p.z, angle: f.angle } : null;
    },
  };
}
