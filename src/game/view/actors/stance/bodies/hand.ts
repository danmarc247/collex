import { sheet } from '../sheet';

// Foundry hand: cut in two from the left hip to the right shoulder and welded together out of line. The hips do everything
// first, the upper half grinds after them on the weld. The jaw on its right arm is hauled like a load, never lifted lightly.
export const hand = sheet({
  dormant: {
    sink: 0.1,
    wide: 0.05,
    hips: [4, 10, -4],
    spine: [16, -4, 6],
    chest: [30, -18, 16],
    head: [54, -10, 4],
    right: [
      [0.24, -0.96, 0.14],
      [0.06, -0.99, 0.1],
    ],
    left: [
      [0.3, -0.94, 0.1],
      [0.16, -0.95, 0.24],
    ],
  },
  idle: {
    sink: 0.2,
    aside: -0.04,
    wide: 0.13,
    split: 0.24,
    hips: [9, 16, -7],
    spine: [22, -2, 8],
    chest: [34, -20, 21],
    head: [8, -4, -10],
    right: [
      [0.42, -0.9, -0.12],
      [0.1, -0.98, 0.16],
    ],
    left: [
      [0.72, -0.58, 0.32],
      [0.3, -0.5, 0.82],
    ],
  },
  move: {
    sink: 0.15,
    aside: -0.02,
    wide: 0.06,
    hips: [14, 6, -5],
    spine: [22, -6, 6],
    chest: [30, -20, 17],
    head: [6, -2, -9],
    // It drags the jaw along behind its hip.
    right: [
      [0.4, -0.78, -0.5],
      [0.16, -0.92, -0.36],
    ],
    left: [
      [0.72, -0.44, 0.52],
      [0.3, -0.34, 0.9],
    ],
  },
  attacks: [
    // Hauled up from behind the hip over the shoulder, then the weight of the jaw takes the body with it.
    {
      coil: {
        sink: 0.3,
        ahead: -0.12,
        aside: -0.1,
        wide: 0.2,
        split: 0.3,
        hips: [2, -34, -8],
        spine: [4, -40, 14],
        chest: [4, -56, 28],
        head: [14, 0, -14],
        right: [
          [0.62, 0.46, -0.64],
          [0.1, 0.96, -0.26],
        ],
        left: [
          [0.45, -0.3, 0.84],
          [0.1, 0.05, 0.99],
        ],
      },
      blow: {
        sink: 0.34,
        ahead: 0.38,
        aside: 0.06,
        wide: 0.2,
        split: 0.95,
        hips: [26, 28, 6],
        spine: [38, 30, -6],
        chest: [52, 34, -16],
        head: [-4, 0, 8],
        right: [
          [0.16, -0.24, 0.96],
          [-0.12, -0.5, 0.86],
        ],
        left: [
          [0.68, -0.2, -0.7],
          [0.55, -0.55, -0.62],
        ],
      },
      after: {
        sink: 0.42,
        ahead: 0.44,
        aside: 0.1,
        wide: 0.2,
        split: 0.95,
        hips: [34, 34, 8],
        spine: [54, 42, -12],
        chest: [74, 52, -26],
        head: [2, 0, 14],
        right: [
          [-0.12, -0.5, 0.86],
          [-0.42, -0.5, 0.76],
        ],
        left: [
          [0.78, 0.05, -0.62],
          [0.62, -0.4, -0.68],
        ],
      },
    },
    // The hips turn away and stand there; the upper half stays, strains, and comes round low like a gate.
    {
      coil: {
        sink: 0.24,
        ahead: -0.02,
        aside: 0.09,
        wide: 0.22,
        split: 0.1,
        hips: [10, 38, 6],
        spine: [16, 34, 0],
        chest: [22, 50, 2],
        head: [8, 0, 4],
        right: [
          [-0.2, -0.3, 0.93],
          [-0.92, -0.28, 0.26],
        ],
        left: [
          [0.8, -0.5, -0.32],
          [0.66, -0.68, 0.32],
        ],
      },
      blow: {
        sink: 0.3,
        ahead: 0.26,
        aside: -0.08,
        wide: 0.22,
        split: 0.78,
        hips: [18, -28, -6],
        spine: [24, -30, 8],
        chest: [32, -40, 18],
        head: [4, 0, -8],
        right: [
          [0.6, -0.4, 0.7],
          [0.5, -0.38, 0.78],
        ],
        left: [
          [0.4, -0.5, 0.77],
          [0.1, -0.3, 0.95],
        ],
      },
      after: {
        sink: 0.36,
        ahead: 0.3,
        aside: -0.13,
        wide: 0.22,
        split: 0.78,
        hips: [20, -38, -9],
        spine: [28, -48, 14],
        chest: [36, -72, 30],
        head: [8, 0, -14],
        right: [
          [0.8, -0.5, -0.32],
          [0.62, -0.62, -0.48],
        ],
        left: [
          [0.2, -0.6, 0.78],
          [-0.3, -0.5, 0.8],
        ],
      },
    },
  ],
  // The weld gives: hips and chest are knocked opposite ways.
  hurt: {
    sink: 0.24,
    ahead: -0.14,
    aside: 0.08,
    wide: 0.18,
    split: -0.2,
    hips: [12, -26, 8],
    spine: [20, 6, -10],
    chest: [30, 40, -28],
    head: [34, 24, -20],
    right: [
      [0.6, -0.72, 0.34],
      [0.2, -0.9, 0.38],
    ],
    left: [
      [0.85, -0.2, -0.48],
      [0.75, -0.5, -0.42],
    ],
  },
  fall: {
    sink: 0.2,
    wide: 0.14,
    hips: [6, -20, 8],
    spine: [4, 14, -10],
    chest: [2, 46, -26],
    head: [-14, 40, -30],
    right: [
      [0.5, -0.8, 0.3],
      [0.2, -0.96, 0.2],
    ],
    left: [
      [0.8, -0.4, -0.44],
      [0.7, -0.6, -0.36],
    ],
  },
  shifts: [2.1, 0.45, 2.2],
  settle: 0.1,
  // The upper half is late in everything.
  rate: { hips: 1.6, spine: 0.95, chest: 0.6, head: 1.1, upper: 0.5, fore: 0.38 },
  weight: [0.06, 7],
  tread: [0.1, 11, 0.055],
  coiled: 0.4,
  twitch: { every: 1.5, takes: 0.16, still: 0.5 },
  jerk: [10, 6, 13, 0.08],
  walk: {
    length: 2.15,
    pace: 3.6,
    stands: 0.5,
    lift: 0.15,
    peak: 1.35,
    roll: 28,
    bob: 0.035,
    limp: [0.09, 0.6],
  },
  step: [20, 15, 9, 0.26],
  hard: 0.7,
  gaze: 40,
  late: [0.2, 34],
});
