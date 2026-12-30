/** Falls of bodies with a build of their own (../../stance/bodies). They play for every blow. */
import type { PoseSpec } from '../../stance/pose';
import { type Track, track } from './track';

// Foundry hand: the weld lets go. The hips are knocked one way and stop; the upper half turns on without them, and the jaw
// pulls it down over its right side.
const HAND_STANDS: PoseSpec = {
  sink: 0.16,
  aside: 0.04,
  hips: [4, -28, 8],
  spine: [6, 10, -6],
  chest: [10, 40, -18],
  head: [-6, 50, -20],
  right: [
    [0.55, -0.7, 0.45],
    [0.2, -0.85, 0.5],
  ],
  left: [
    [0.85, -0.25, -0.45],
    [0.75, -0.45, -0.48],
  ],
};
const HAND_LIES: PoseSpec = {
  sink: 0.79,
  aside: -0.12,
  ahead: 0.1,
  hips: [60, -30, 30],
  spine: [74, -8, 34],
  chest: [88, 26, 26],
  head: [96, 44, 14],
  right: [
    [0.6, -0.12, 0.78],
    [0.2, -0.06, 0.98],
  ],
  left: [
    [0.75, -0.12, -0.64],
    [0.6, -0.1, -0.78],
  ],
};
const hand: Track = track(
  [14, 25],
  [44, 5],
  [2, 'snap', HAND_STANDS, [-0.18, 0.135, 0.04, 0], [0.2, 0.135, -0.16, 0]],
  // It still stands. Only the upper half goes on turning.
  [
    8,
    'even',
    {
      ...HAND_STANDS,
      sink: 0.2,
      hips: [6, -30, 10],
      spine: [12, 20, 2],
      chest: [20, 62, 4],
      head: [18, 74, 4],
    },
    [-0.18, 0.135, 0.04, 0],
    [0.2, 0.135, -0.16, 0],
    0.2,
  ],
  [
    14,
    'drop',
    {
      ...HAND_STANDS,
      sink: 0.62,
      aside: -0.06,
      hips: [4, -28, 12],
      spine: [18, 12, 16],
      chest: [28, 52, 24],
      head: [38, 60, 26],
      right: [
        [0.4, -0.88, 0.24],
        [0.1, -0.95, 0.3],
      ],
    },
    [-0.24, 0.12, -0.3, 72],
    [0.22, 0.12, -0.44, 74],
    0.5,
  ],
  [
    16,
    'snap',
    {
      ...HAND_STANDS,
      sink: 0.66,
      aside: -0.08,
      hips: [14, -30, 16],
      spine: [32, 6, 24],
      chest: [48, 44, 32],
      head: [64, 50, 34],
      right: [
        [0.4, -0.9, 0.16],
        [0.1, -0.97, 0.2],
      ],
    },
    [-0.24, 0.12, -0.32, 76],
    [0.22, 0.12, -0.44, 76],
    0.6,
  ],
  [25, 'drop', HAND_LIES, [-0.3, 0.12, -0.5, 80], [0.26, 0.13, -0.5, 78], 1, 0, 10],
  [
    28,
    'snap',
    { ...HAND_LIES, sink: 0.76, chest: [80, 26, 24], head: [78, 44, 14] },
    [-0.3, 0.12, -0.5, 80],
    [0.26, 0.14, -0.5, 78],
    1,
    0,
    11,
  ],
  [32, 'drop', HAND_LIES, [-0.3, 0.12, -0.5, 82], [0.26, 0.13, -0.5, 80], 1, 0, 11],
);

// Gallery usher: a sheet of glass that is hit stands a moment longer. Then nothing holds it: it drops straight down through
// its own knees, upright, and only the last pieces tip over.
const USHER_STANDS: PoseSpec = {
  sink: 0,
  hips: [-4, 0, 2],
  spine: [-6, 0, 3],
  chest: [-8, 0, 5],
  head: [-10, 0, 14],
  right: [
    [0.34, -0.9, 0.28],
    [0.1, -0.96, 0.26],
  ],
  left: [
    [0.36, -0.92, 0.1],
    [0.14, -0.98, 0.1],
  ],
};
const USHER_DOWN: PoseSpec = {
  sink: 0.8,
  hips: [2, 0, 2],
  spine: [4, 0, 4],
  chest: [6, 0, 6],
  head: [12, 0, 18],
  right: [
    [0.7, 0.3, 0.6],
    [0.5, 0.6, 0.6],
  ],
  left: [
    [0.8, 0.34, 0.4],
    [0.6, 0.7, 0.35],
  ],
};
const USHER_LIES: PoseSpec = {
  sink: 0.82,
  ahead: 0.06,
  hips: [58, 4, 8],
  spine: [76, 10, 10],
  chest: [90, 18, 8],
  head: [98, 30, 4],
  right: [
    [0.6, -0.1, 0.8],
    [0.3, -0.05, 0.95],
  ],
  left: [
    [0.92, -0.12, 0.3],
    [0.9, -0.06, 0.4],
  ],
};
const usher: Track = track(
  [15, 27],
  [90, 1],
  [1.5, 'snap', USHER_STANDS, [-0.12, 0.135, 0.04, 0], [0.13, 0.135, -0.08, 0]],
  // Nothing.
  [7, 'even', USHER_STANDS, [-0.12, 0.135, 0.04, 0], [0.13, 0.135, -0.08, 0]],
  [15, 'drop', USHER_DOWN, [-0.22, 0.12, -0.34, 76], [0.24, 0.12, -0.42, 76]],
  // The arms were left above and come down after.
  [
    18,
    'snap',
    {
      ...USHER_DOWN,
      sink: 0.76,
      chest: [16, 4, 8],
      head: [30, 0, 20],
      right: [
        [0.7, -0.3, 0.6],
        [0.5, 0.1, 0.85],
      ],
      left: [
        [0.85, -0.3, 0.4],
        [0.7, 0.1, 0.7],
      ],
    },
    [-0.22, 0.12, -0.36, 78],
    [0.24, 0.12, -0.44, 78],
    0.2,
  ],
  [27, 'drop', USHER_LIES, [-0.24, 0.12, -0.5, 82], [0.26, 0.12, -0.52, 82], 1],
  [
    30,
    'snap',
    { ...USHER_LIES, sink: 0.8, chest: [85, 18, 8], head: [86, 30, 4] },
    [-0.24, 0.12, -0.5, 82],
    [0.26, 0.12, -0.52, 82],
    1,
  ],
  [33, 'drop', USHER_LIES, [-0.24, 0.12, -0.5, 82], [0.26, 0.12, -0.52, 82], 1],
);

const FALLS: Readonly<Record<string, Track>> = { foundry_hand: hand, gallery_usher: usher };
/** The fall of a body, or null when it falls as its role does. */
export const ownFall = (kit: string | null): Track | null => (kit && FALLS[kit]) || null;
