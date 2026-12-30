/**
 * What hangs from a suit (joint `Gear`: hoses, straps, torn lines) follows its hook a little late, like a damped
 * pendulum. Depends only on how the hook moves and on the time that passes.
 */
export interface Sway {
  /** Angles in radians: backwards, and to the figure's left. */
  back: number;
  side: number;
  backRate: number;
  sideRate: number;
}

export const SWAY = {
  /** Radians per second of the free swing, and how fast it dies away (1: no swing at all). */
  pace: 6.5,
  damping: 0.24,
  /** Radians of lag per metre per second of the hook. */
  drag: 0.17,
  /** Farthest a line swings. */
  most: 0.5,
  /** Longest step of the pendulum, and from which time on it simply hangs where it belongs, in seconds. */
  step: 1 / 60,
  settle: 0.4,
} as const;

export const createSway = (): Sway => ({ back: 0, side: 0, backRate: 0, sideRate: 0 });

const held = (v: number) => Math.max(-SWAY.most, Math.min(SWAY.most, v));

/** `left` and `ahead`: speed of the hook in the space of the figure, in metres per second. */
export function swing(s: Sway, left: number, ahead: number, dt: number): void {
  const back = held(ahead * SWAY.drag);
  const side = held(-left * SWAY.drag);
  if (dt >= SWAY.settle) {
    s.back = back;
    s.side = side;
    s.backRate = 0;
    s.sideRate = 0;
    return;
  }
  const { pace, damping } = SWAY;
  for (let rest = dt; rest > 1e-6; rest -= SWAY.step) {
    const h = Math.min(rest, SWAY.step);
    s.backRate += ((back - s.back) * pace * pace - 2 * damping * pace * s.backRate) * h;
    s.sideRate += ((side - s.side) * pace * pace - 2 * damping * pace * s.sideRate) * h;
    s.back = held(s.back + s.backRate * h);
    s.side = held(s.side + s.sideRate * h);
  }
}
