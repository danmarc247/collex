/** Shows what breaking furniture asks for: dust and marks under heavy parts, sparks, steam and a dying lamp. */
import type { BreakupLink } from '../level/props/breakup/cues';
import type { Fx } from './index';
import { underWarning } from './traces/underWarning';

/** From this weight and speed a part raises dust, and from the second pair it leaves a mark. */
export const LANDS = { dust: { weight: 0.2, speed: 2 }, mark: { weight: 0.5, speed: 2.6 } } as const;

type Stage = Pick<Fx, 'particles' | 'traces' | 'decalsAlpha' | 'rng'>;

export function showBreakup(fx: Stage, link: BreakupLink | undefined, time: number): void {
  if (!link) return;
  link.warned ??= (x, z, reach) => underWarning(fx.decalsAlpha, x, z, reach);
  for (const cue of link.cues) {
    if (cue.type === 'land') {
      const { x, z, weight, speed, material } = cue;
      if (weight >= LANDS.dust.weight && speed >= LANDS.dust.speed)
        fx.particles.burst('landDust', x, 0.06, z, 0, -1, 0.35 + weight * 0.75);
      if (weight >= LANDS.mark.weight && speed >= LANDS.mark.speed && material !== 'glass')
        fx.traces.scuffs.add(x, z, 'metal', fx.rng, time, 0.3 + weight * 0.25);
    } else if (cue.type === 'spark') fx.particles.burst('sparks', cue.x, cue.y + 0.05, cue.z, 0, -1, 0.45);
    else if (cue.type === 'steam') fx.particles.burst('ventSteam', cue.x, cue.y, cue.z, cue.angle);
    // Dark moments of the flicker draw nothing.
    else if (cue.level > 0.12) fx.particles.burst('dyingLamp', cue.x, cue.y, cue.z, 0, dim(cue.level));
  }
  link.cues.length = 0;
}

const LAMP = [0xdf, 0xe6, 0xee] as const;
const dim = (level: number): number => LAMP.reduce((hex, c) => hex * 256 + Math.round(c * level), 0);
