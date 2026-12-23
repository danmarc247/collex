/** The mark a level-up leaves at the hero: a ring running outward and sparks, or a still ring that fades. */
import { PAL } from './fx-tuning';
import type { Particles } from './particles';
import type { Trails } from './trails';

export function levelUpCue(
  hero: { x: number; z: number; ok: boolean },
  trails: Trails,
  particles: Particles,
  amount: number,
  time: number,
  calm: boolean,
): void {
  if (!hero.ok) return;
  trails.shock('levelUp', hero.x, hero.z, 1, time, calm);
  if (!calm) particles.burst('sparks', hero.x, 0.4, hero.z, 0, PAL.amber, amount);
}
