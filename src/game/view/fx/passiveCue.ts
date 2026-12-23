/** The mark of a passive that saved the hero from a hit: a ring outward, or a still ring that fades. */
import type { Trails } from './trails';

export function passiveCue(
  phase: string,
  hero: { x: number; z: number; ok: boolean },
  trails: Trails,
  time: number,
  calm: boolean,
): void {
  if (!hero.ok) return;
  if (phase === 'deflect') trails.shock('deflect', hero.x, hero.z, 1, time, calm);
  else if (phase === 'cheatDeath') trails.shock('lastStand', hero.x, hero.z, 1, time, calm);
}
