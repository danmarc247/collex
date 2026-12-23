/** The effect of each combo: a ring that ends where the damage ends, and one small burst. */
import type { ComboDetonationId } from '../../../../shared/ailments';
import type { FlashLights } from '../lights';
import type { Particles } from '../particles';
import type { ShockKind, Trails } from '../trails';
import { AILMENT_COLOR } from './colors.data';

type Burst = readonly [preset: Parameters<Particles['burst']>[0], color: number, amount: number];

const CUES: Readonly<Record<ComboDetonationId, { ring: ShockKind; bursts: readonly Burst[]; light?: true }>> =
  {
    overload: { ring: 'overload', bursts: [['staticSparks', -1, 0.8]], light: true },
    volatile_slag: {
      ring: 'volatileSlag',
      bursts: [
        ['paintKill', AILMENT_COLOR.slag, 0.45],
        ['smoke', -1, 0.4],
      ],
    },
    // Steam: heat meets cold.
    thermal_shock: { ring: 'thermalShock', bursts: [['foam', -1, 1]] },
    corrosive_melt: { ring: 'corrosiveMelt', bursts: [['paintKill', AILMENT_COLOR.poison, 0.55]] },
    shatter: { ring: 'shatter', bursts: [['debrisGlass', AILMENT_COLOR.cryo, 1]] },
  };

/** So many combos within `window` seconds throw particles; the rings of all are drawn. */
const CROWD = { most: 3, window: 0.2 } as const;

export class ComboCues {
  private readonly recent: number[] = [];

  constructor(
    private readonly trails: Trails,
    private readonly particles: Particles,
    private readonly lights: FlashLights,
  ) {}

  show(
    e: {
      readonly combo: ComboDetonationId;
      readonly x: number;
      readonly z: number;
      readonly radius: number;
    },
    amount: number,
    time: number,
    calm: boolean,
  ): void {
    const cue = CUES[e.combo];
    this.trails.shock(cue.ring, e.x, e.z, e.radius, time, calm);
    while (this.recent.length > 0 && time - (this.recent[0] as number) >= CROWD.window) this.recent.shift();
    if (this.recent.length >= CROWD.most) return;
    this.recent.push(time);
    for (const [preset, color, share] of cue.bursts)
      this.particles.burst(preset, e.x, 0.9, e.z, 0, color, amount * share * (calm ? 0.5 : 1));
    if (cue.light && !calm) this.lights.flash('static', e.x, e.z, time);
  }

  clear(): void {
    this.recent.length = 0;
  }
}
