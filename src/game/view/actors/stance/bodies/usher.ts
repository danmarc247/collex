import { sheet } from '../sheet';

// Gallery usher: a doorkeeper of glass. Upright, close on its feet, the long blade held before it like a staff. It moves only
// when it means to, all of it at once, and then its panes arrive (reactions of the panes: ../../secondary/lag.ts).
export const usher = sheet({
  dormant: {
    sink: 0,
    hips: [0, 0, 0],
    spine: [2, 0, 0],
    chest: [4, 0, 0],
    head: [26, 0, 0],
    right: [
      [0.12, -0.98, 0.12],
      [0, -0.99, 0.1],
    ],
    left: [
      [0.12, -0.98, 0.12],
      [0, -0.99, 0.1],
    ],
  },
  idle: {
    sink: 0.03,
    wide: 0.01,
    split: 0.1,
    hips: [-2, 0, 0],
    spine: [-3, -6, 0],
    chest: [-3, -14, 2],
    head: [6, 0, 12],
    // The blade stands on its point in front of the right foot.
    right: [
      [0.3, -0.84, 0.45],
      [-0.1, -0.96, 0.26],
    ],
    left: [
      [0.34, -0.86, -0.38],
      [-0.5, -0.7, -0.5],
    ],
  },
  move: {
    sink: 0.06,
    wide: -0.02,
    hips: [3, 0, 0],
    spine: [3, -8, 0],
    chest: [4, -18, 2],
    head: [2, 0, 10],
    right: [
      [0.3, -0.88, 0.36],
      [-0.05, -0.9, 0.44],
    ],
    left: [
      [0.34, -0.86, -0.38],
      [-0.5, -0.7, -0.5],
    ],
  },
  attacks: [
    // The blade is raised upright beside the face, then the whole pillar tips forward along it: a thrust.
    {
      coil: {
        sink: 0.02,
        ahead: -0.12,
        wide: 0.05,
        split: 0.36,
        hips: [-8, -34, 0],
        spine: [-10, -44, 0],
        chest: [-10, -62, 2],
        head: [10, 0, 8],
        right: [
          [0.74, 0.34, -0.58],
          [-0.1, 0.72, 0.68],
        ],
        left: [
          [0.24, -0.2, 0.95],
          [0, 0.2, 0.98],
        ],
      },
      blow: {
        sink: 0.22,
        ahead: 0.42,
        wide: 0.05,
        split: 1.05,
        hips: [14, 26, 0],
        spine: [18, 40, 0],
        chest: [22, 60, 0],
        head: [-6, 0, 0],
        right: [
          [0.06, 0.05, 1],
          [0, -0.04, 1],
        ],
        left: [
          [0.66, -0.28, -0.7],
          [0.6, -0.24, -0.76],
        ],
      },
      after: {
        sink: 0.25,
        ahead: 0.47,
        wide: 0.05,
        split: 1.05,
        hips: [16, 30, 0],
        spine: [22, 46, 0],
        chest: [27, 70, 0],
        head: [-8, 0, 0],
        right: [
          [0, 0.02, 1],
          [-0.08, -0.12, 0.99],
        ],
        left: [
          [0.72, -0.1, -0.68],
          [0.66, -0.05, -0.75],
        ],
      },
    },
    // It shows you the door: the blade is laid over the left shoulder, then opens in one flat arc.
    {
      coil: {
        sink: 0.05,
        ahead: -0.04,
        aside: 0.04,
        wide: 0.08,
        split: 0.18,
        hips: [0, 26, 0],
        spine: [0, 44, 0],
        chest: [0, 64, -2],
        head: [6, 0, -8],
        right: [
          [-0.35, 0.12, 0.93],
          [-0.86, 0.46, -0.22],
        ],
        left: [
          [0.34, -0.86, -0.38],
          [-0.5, -0.7, -0.5],
        ],
      },
      blow: {
        sink: 0.12,
        ahead: 0.26,
        aside: -0.03,
        wide: 0.08,
        split: 0.72,
        hips: [4, -20, 0],
        spine: [5, -36, 0],
        chest: [6, -48, 2],
        head: [0, 0, 6],
        right: [
          [0.62, 0, 0.78],
          [0.58, -0.05, 0.81],
        ],
        left: [
          [0.36, -0.8, -0.48],
          [-0.4, -0.7, -0.6],
        ],
      },
      after: {
        sink: 0.13,
        ahead: 0.28,
        aside: -0.05,
        wide: 0.08,
        split: 0.72,
        hips: [2, -30, 0],
        spine: [2, -54, 0],
        chest: [2, -78, 4],
        head: [2, 0, 10],
        right: [
          [0.94, 0.02, -0.34],
          [0.9, -0.02, -0.44],
        ],
        left: [
          [0.36, -0.8, -0.48],
          [-0.4, -0.7, -0.6],
        ],
      },
    },
  ],
  // Glass does not fold. It is tipped back as one piece.
  hurt: {
    sink: 0.02,
    ahead: -0.16,
    wide: 0.06,
    split: -0.28,
    hips: [-12, 10, 4],
    spine: [-16, 14, 6],
    chest: [-20, 18, 9],
    head: [-18, 8, 20],
    right: [
      [0.7, -0.5, 0.5],
      [0.5, -0.3, 0.8],
    ],
    left: [
      [0.8, -0.55, 0.2],
      [0.6, -0.5, 0.62],
    ],
  },
  fall: {
    sink: 0,
    hips: [-3, 0, 0],
    spine: [-5, 0, 2],
    chest: [-6, 0, 4],
    head: [-10, 0, 16],
    right: [
      [0.3, -0.9, 0.3],
      [0.1, -0.95, 0.3],
    ],
    left: [
      [0.35, -0.92, 0.1],
      [0.15, -0.98, 0.1],
    ],
  },
  shifts: [3.4, 0.3, 0.4],
  settle: 0.05,
  rate: { hips: 1.1, spine: 1.1, chest: 1.1, head: 1.3, upper: 1, fore: 0.95 },
  weight: [0.012, 1],
  tread: [0.02, 1.5, 0.008],
  coiled: 0.42,
  twitch: { every: 2.1, takes: 0.05, still: 0.35 },
  jerk: [30, 9, 0, 0],
  // Short, even, quick: seen from above it glides.
  walk: { length: 1.75, pace: 4.2, stands: 0.55, lift: 0.09, peak: 1, roll: 18, bob: 0.008, limp: [0, 0] },
  step: [4, 1, 1, 0.05],
  hard: 0,
  gaze: 75,
  late: [0, 0],
});
