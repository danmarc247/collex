/** `?walls=cut-hidden`: the walls sink only while the player is really covered. */
import type { Level } from '../../../sim/level';
import type { WallVisibility } from './mode';
import { type Eye, isBehindWall } from './sight';

/** Seconds for the way down or up. */
const TIME = 0.2;
/** With the chest covered, more than half of the body is out of sight. */
const CHEST = 1;

/**
 * Next strength of the cut, 0 none .. 1 full. "Covered" is judged with the full walls, never with the
 * cut ones, so the walls cannot swing up and down while the player stands still.
 */
export function cutStrength(
  now: number,
  mode: WallVisibility,
  level: Level,
  wallTop: number,
  eye: Eye,
  at: { readonly x: number; readonly z: number },
  dt: number,
): number {
  if (mode !== 'cut-hidden') return 1;
  const step = dt / TIME;
  return isBehindWall(level, wallTop, eye, at.x, CHEST, at.z)
    ? Math.min(1, now + step)
    : Math.max(0, now - step);
}
