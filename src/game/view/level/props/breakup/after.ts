/** What goes on in an object after it broke: its lamp dies, its cables spark, its pressure leaves. */
import type { PropKind } from '../../../../../sim/level';
import type { Body } from './body';
import type { BreakCue } from './cues';

type Ends = 'lamp' | 'sparks' | 'steam';
export const ENDS: Partial<Record<PropKind, Ends>> = {
  floodlight_stand: 'lamp',
  terminal: 'sparks',
  telescreen: 'sparks',
  camera_post: 'sparks',
  barrel_red: 'steam',
};
/** Seconds each of them lasts. */
export const LASTS: Record<Ends, number> = { lamp: 0.95, sparks: 0.9, steam: 1.1 };
/** When torn cables spit, in seconds after the break. */
const SPITS = [0.02, 0.16, 0.41, 0.47, 0.83] as const;

/** Seconds between two puffs of steam. */
const PUFF = 0.05;

/** Brightness of a dying lamp: two dropouts, never more than three changes in a second, or one even fade. */
export function lampLevel(age: number, calm: boolean): number {
  const fade = Math.max(0, 1 - age / LASTS.lamp);
  if (calm) return fade;
  const out = (age > 0.1 && age < 0.2) || (age > 0.5 && age < 0.64);
  return out ? fade * 0.08 : fade;
}

interface Ending {
  readonly how: Ends;
  readonly body: Body;
  /** Whose piece it is, so a place given away ends it. */
  readonly piece: Body['piece'];
  age: number;
}

export class Afterlife {
  private running: Ending[] = [];

  /** `bodies` are the pieces of the object, the largest first. */
  begin(kind: PropKind, bodies: readonly Body[]): void {
    const how = ENDS[kind];
    if (!how) return;
    const high = [...bodies].filter((b) => !b.piece?.chip).sort((a, b) => b.at.y - a.at.y)[0];
    const body = how === 'lamp' ? (bodies.find((b) => b.piece?.material === 'glass') ?? high) : bodies[0];
    if (body) this.running.push({ how, body, piece: body.piece, age: 0 });
  }

  update(dt: number, calm: boolean, cues: BreakCue[]): void {
    for (const e of this.running) {
      const before = e.age;
      e.age += dt;
      const { x, y, z } = e.body.at;
      if (e.body.piece !== e.piece) e.age = Infinity;
      else if (e.how === 'lamp') cues.push({ type: 'lamp', x, y, z, level: lampLevel(e.age, calm) });
      else if (e.how === 'sparks') {
        if (SPITS.some((t) => t >= before && t < e.age)) cues.push({ type: 'spark', x, y, z });
      } else if (Math.floor(before / PUFF) !== Math.floor(e.age / PUFF) || before === 0) {
        const { speed } = e.body;
        cues.push({ type: 'steam', x, y, z, angle: Math.atan2(-speed.x, -speed.z) + e.age * 1.4 });
      }
    }
    this.running = this.running.filter((e) => e.age < LASTS[e.how]);
  }
}
