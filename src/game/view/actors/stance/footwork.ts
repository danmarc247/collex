/**
 * Where the feet of a minor enemy stand and step. The step is driven by the way covered, not by time, so a
 * planted foot stays where it is at any speed and in any direction. The shared walk could not do that: its foot
 * lands at more than twice the speed it leaves with. Skeleton units, figure at the origin, looking along z.
 */

export interface StepStyle {
  /** Way covered by a full cycle of two steps, at `pace` units a second; shorter when it is slower. */
  readonly length: number;
  readonly pace: number;
  /** Share of the cycle in which a foot stands. Below one half it leaves the floor between steps. */
  readonly stands: number;
  /** Height of the swinging foot, and where in the swing it peaks: below 1 early, above 1 late, then it slams. */
  readonly lift: number;
  readonly peak: number;
  /** Degrees the heel rolls up before the foot leaves. */
  readonly roll: number;
  /** Rise and fall of the hips, half of it. */
  readonly bob: number;
  /** Share of the cycle by which the heavy side comes too early, and how much of the lift it loses. */
  readonly limp: readonly [number, number];
}

/** Numbers of a foot in `feet`: place of the ankle and turn of the foot, toe down. Right foot first. */
export const FOOT = 4;
const HIP = 0.115;
export const ANKLE = 0.135;
/** From the ankle to the tip of the boot, over which the heel rolls up. */
const TIP = 0.185;
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
/** Seconds in which standing turns into stepping and back. */
const START = 0.07;
/** A foot that has to stand elsewhere is lifted there: height per unit a second, and at most. */
const SHIFT = [0.045, 0.14] as const;

/** Least height of a swing: any lower and a slow or dragging foot scrapes over the floor. */
const CLEARS = 0.085;
/** Share of the lift that does not wait for a late peak. */
const OFF = 0.45;

/** Most the swing reaches past its ends, against half a stride. */
const MATCH = 4;

const fract = (x: number) => x - Math.floor(x);

export class Footwork {
  readonly feet = new Float32Array(2 * FOOT);
  /** Height of the hips over their level. */
  bob = 0;
  /** 1 as a foot comes down, gone a moment later. */
  impact = 0;
  private phase: number;
  private ahead = 1;
  private going = 0;
  private readonly stood = new Float32Array([Number.NaN, 0]);

  constructor(
    private readonly style: StepStyle,
    seed: number,
    /** Side of the heavy arm: 1 left, -1 right. */
    private readonly heavy: 1 | -1,
    /** How far apart ahead and behind the feet stand in its guard. A wider or narrower stance moves the front foot alone. */
    private readonly guard = 0,
  ) {
    this.phase = seed;
  }

  /** -1 with the right foot ahead, 1 with the left; 0 when it stands. `late`: share of the cycle a part trails behind. */
  lead(late: number): number {
    return -Math.cos(TAU * (this.phase - late)) * this.ahead * this.going;
  }

  /** The foot that carries: -1 the right one, 1 the left. */
  get carries(): number {
    return -Math.cos(TAU * (this.phase - this.style.stands / 2)) * this.going;
  }

  /** `speed` in units a second, `heading` the way it goes against the way it looks. */
  update(dt: number, speed: number, heading: number, wide: number, split: number): void {
    const { style, feet, heavy } = this;
    const k = 1 - Math.exp(-dt / START);
    this.going += ((speed > 0 ? 1 : 0) - this.going) * k;
    if (speed > 0 && this.going > 0.995) this.going = 1;
    if (speed <= 0 && this.going < 0.005) this.going = 0;
    const share = Math.min(1.25, speed / style.pace);
    const root = Math.sqrt(share);
    // Sideways the legs have less room.
    const length = Math.max(0.3, style.length * root) * (1 - 0.35 * Math.abs(Math.sin(heading)));
    const stands = Math.max(style.stands, 0.62 + (style.stands - 0.62) * share);
    if (speed > 0) this.phase = fract(this.phase + (speed * dt) / length);
    const half = (length * stands) / 2;
    const ux = Math.sin(heading);
    const uz = Math.cos(heading);
    let landed = 1;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const loaded = side === heavy;
      const at = i * FOOT;
      const p = fract(this.phase + (i ? 0.5 : 0) + (loaded ? style.limp[0] : 0));
      const lift = Math.max(CLEARS, style.lift * root * (loaded ? 1 - style.limp[1] : 1));
      let along: number;
      let up = ANKLE;
      let turn = 0;
      const lastTurn = style.roll * RAD * Math.min(1, root) * Math.max(0, uz);
      if (p < stands) {
        const u = p / stands;
        landed = Math.min(landed, p);
        along = half - 2 * half * u;
        turn = lastTurn * Math.max(0, (u - 0.55) / 0.45) ** 2;
      } else {
        const u = (p - stands) / (1 - stands);
        // It leaves and lands at nearly the speed of the floor, or it would scrape there.
        const s = u * u * (3 - 2 * u);
        const back = Math.min((1 - stands) * length, MATCH * half) * u * (1 - u) * (1 - 2 * u);
        along = -half + 2 * half * s - back;
        turn = lastTurn * Math.max(0, 1 - u / 0.7) * (1 + u);
        // However late it peaks, it is off the floor at once, or the tip drags.
        up += lift * Math.max(OFF * Math.sin(Math.PI * u), Math.sin(Math.PI * u ** style.peak)) ** 0.6;
      }
      // Rolled over its tip: the ankle rises and comes ahead, the tip stays.
      up += ANKLE * (Math.cos(turn) - 1) + TIP * Math.sin(turn);
      along += TIP * (1 - Math.cos(turn)) + ANKLE * Math.sin(turn);
      const x = side * (HIP + wide);
      const z = side * heavy * split * 0.5 + (split - this.guard) * 0.5;
      const from = this.stood[i] as number;
      const moved = Number.isNaN(from) || dt <= 0 ? 0 : Math.abs(z - from) / dt;
      this.stood[i] = z;
      const g = this.going;
      feet[at] = x + ux * along * g;
      feet[at + 1] = ANKLE + (up - ANKLE) * g + Math.min(SHIFT[1], moved * SHIFT[0]) * (1 - g);
      feet[at + 2] = z * (1 - g) + (uz * along - 0.03) * g;
      feet[at + 3] = turn * g;
    }
    this.ahead = Math.sign(uz || 1);
    this.bob = -style.bob * Math.cos(2 * TAU * (this.phase - stands / 2)) * this.going;
    const since = speed > 0 ? (landed * length) / speed : 1;
    this.impact = Math.exp(-since / 0.07) * this.going;
  }
}
