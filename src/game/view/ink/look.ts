/**
 * The drawn line: how thick the contour is, how it is hatched in the shade, and which device tiers draw it.
 * Everything else of `ink/` reads its numbers here.
 */
import { uniform } from 'three/tsl';
import type { TierName } from '../../../engine/quality';

export const INK = {
  /** Width of the contour in pixels of a picture 1080 high, before the hand makes it uneven. */
  px: 1.7,
  /** It never gets wider than this, in metres, so that a far crowd does not turn into blots. */
  most: 0.026,
  /** The contour lies this far behind the surface, in metres: parts that stand off less get no line of their own. */
  behind: 0.035,
  /** Share of the width that the hand takes away and adds along the line. */
  uneven: 0.42,
  /** Width on edges that look up into the light, and on those that look down. */
  light: 0.7,
  heavy: 1.3,
  /** Colour of the ink, linear: a cold black, so that it is darker than any floor. */
  tone: [0.0035, 0.004, 0.0055],
  /** Loose pieces thinner than `none` metres get no line, those from `full` on get the whole width. */
  piece: { none: 0.012, full: 0.09, least: 0.25 },
  /** The same limit on `mid`, where every triangle counts, for what stands there many times: weapons, hoses. */
  sparing: 0.1,
  /** So many figures at once have a line on `mid`, the nearest ones. */
  lined: 12,
} as const;

export const HATCH = {
  /** Distance between two strokes, in metres on the figure. */
  gap: 0.056,
  /** Share of the gap a stroke covers. */
  stroke: 0.4,
  /** Length of a stroke, in metres, and the share of it that is drawn. */
  length: 0.3,
  drawn: 0.8,
  /** How much light a stroke takes away. */
  dark: 0.6,
  /** Light the paper between two strokes gains, so that the shade does not sink. */
  paper: 0.14,
  /** Gaps per pixel from which the strokes fade, and at which they are gone: no shimmer far away. */
  fade: [0.24, 0.4],
} as const;

/** 0 to 1, for tests and pictures that compare with and without. The game leaves both at 1. */
export const inkLine = uniform(1);
export const inkHatch = uniform(1);

let contours = false;
let sparing = false;

/** Tiers from `mid` on draw the contour as a shell. Below, the surface itself darkens towards its outline. */
export function setInkTier(tier: TierName): void {
  contours = tier === 'mid' || tier === 'high' || tier === 'ultra';
  sparing = tier === 'mid';
}

export const contoursOn = (): boolean => contours;

/** Metres up to which a piece is too thin for a line. */
export const thinnest = (crowd: boolean): number => (sparing && crowd ? INK.sparing : INK.piece.none);

/** How many figures of a crowd get a line. */
export const linedFigures = (): number => (sparing ? INK.lined : Number.POSITIVE_INFINITY);

/** Whether this tier is short of triangles. */
export const sparingly = (): boolean => sparing;
