/**
 * What the recording does over time, for one piece of the figure at a time. A pure function of the time and of the
 * piece: it gathers row by row, stands and laughs while parts of it are missing, and is blown out like dust.
 * The calm version (reduced motion) only comes up, stands and goes.
 */

/** Seconds. */
export const SCORE = { gather: 2.6, laugh: 3.8, laughs: 2.8, leave: 8.6, end: 12.4 } as const;
/** Metres. */
const FAR = { gather: 1.15, tear: 0.22, leave: 1.45, rise: 0.82, shake: 0.012 } as const;
/** Rows of the tape over the height of the figure. */
const ROWS = 34;
/** Bands of the figure that slip aside: height, thickness, metres, start and end in seconds. */
const TEARS = [
  [0.74, 0.065, 1, 3.2, 4.7],
  [0.44, 0.09, -0.85, 4.6, 6.3],
  [0.62, 0.055, -1.25, 6.0, 7.5],
  [0.24, 0.08, 0.9, 7.1, 8.8],
] as const;
/** Parts that go missing: height, angle round the figure, size, start in seconds. */
const HOLES = [
  [0.54, 0.45, 0.21, 3.1],
  [0.84, -0.8, 0.14, 4.7],
  [0.32, 1.4, 0.22, 6.1],
] as const;

export interface Piece {
  /** Height in the figure, 0 to 1, and the angle round its middle. */
  readonly h: number;
  readonly angle: number;
  /** Three numbers of its own, 0 to 1. */
  readonly a: number;
  readonly b: number;
  readonly c: number;
}

export interface State {
  /** Metres from its place: along the picture, up, and in depth. */
  x: number;
  y: number;
  z: number;
  /** How solid it is, 0 to 1. */
  alpha: number;
  /** Metres it is drawn out along the picture. */
  smear: number;
  light: number;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (from: number, to: number, v: number): number => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** The same number for a row every time. */
const rowNoise = (row: number): number => {
  const s = Math.sin(row * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

export function scoreAt(time: number, { h, angle, a, b, c }: Piece, calm: boolean, out: State): State {
  const row = Math.floor(h * ROWS);
  const line = 0.72 + 0.28 * Math.sin(h * ROWS * Math.PI * 2);
  out.x = out.y = out.z = out.smear = 0;
  out.light = line;
  if (calm) {
    out.alpha = smooth(0, 2, time) * smooth(SCORE.end, SCORE.leave, time);
    return out;
  }

  // Gathers from the feet up. A whole row comes from the same side, like a line of a picture that finds its place.
  const start = h * 1.25 + a * 0.45;
  const here = smooth(start, start + 0.9, time);
  const away = 1 - here;
  const side = rowNoise(row);
  out.x = side * FAR.gather * away * away * (0.6 + 0.4 * b);
  out.y = (c - 0.5) * 0.35 * away * away;
  out.z = (b - 0.5) * 0.5 * away * away;
  out.smear = Math.abs(side) * 0.11 * away;
  out.alpha = here * here;

  for (const [at, thick, far, from, to] of TEARS) {
    const inBand = Math.abs(h - at) < thick / 2 ? 1 : 0;
    if (!inBand) continue;
    const pull = smooth(from, from + 0.18, time) * smooth(to, to - 0.5, time);
    out.x += far * FAR.tear * pull * (0.8 + 0.2 * rowNoise(row + 90));
    out.smear += 0.03 * pull;
  }

  // The laugh: shoulders and head shake, the feet do not.
  const laughing =
    smooth(SCORE.laugh, SCORE.laugh + 0.4, time) *
    smooth(SCORE.laugh + SCORE.laughs, SCORE.laugh + SCORE.laughs - 0.9, time);
  const above = smooth(0.5, 0.85, h);
  out.y += Math.sin(time * 21) * FAR.shake * laughing * above;
  out.z -= laughing * above * 0.025;

  for (const [at, round, size, from] of HOLES) {
    let turn = Math.abs(angle - round);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    const near = Math.hypot(h - at, turn * 0.16);
    const open = size * smooth(from, from + 2.4, time);
    out.alpha *= smooth(open * 0.6, open + 0.001, near + (a - 0.5) * 0.05);
  }

  // Ragged vertical threads let go early, then the rest dissolves into upward ash, the head last.
  const early = a < 0.15 ? 5.2 + b * 3 : Number.POSITIVE_INFINITY;
  const letGo = Math.min(early, SCORE.leave - 0.35 + (0.65 * h + 0.35 * a) * 1.15 + b * 0.65);
  const gone = clamp((time - letGo) / (1.15 + c * 0.75));
  if (gone > 0) {
    const swirl = Math.sin(time * 2.1 + h * 9 + a * 6.3);
    out.x += gone * gone * FAR.leave * (0.45 + 0.55 * b) + swirl * 0.07 * gone;
    out.y += gone * FAR.rise * (0.25 + 0.75 * c) * gone;
    out.z += Math.cos(time * 1.7 + a * 6.3) * 0.22 * gone;
    out.smear += 0.085 * gone * (1 - gone) * 2;
    out.alpha *= (1 - gone) ** 1.4;
    out.light *= 1 + gone * 0.8;
  }
  return out;
}
