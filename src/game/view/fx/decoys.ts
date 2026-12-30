import { AILMENT_BIT, type EnemyAilmentId } from '../../../shared/ailments';
import type { WorldObservation } from '../../../sim/observations';
import { DODGE } from '../../../sim/tuning';
import { AILMENT_COLOR } from './ailments/colors.data';
import type { CameraBasis } from './shared';
import { SHAPE, type SpriteBatch } from './sprites';

// Holographic head, torso, arms and feet in the camera plane, anchored to the abandoned position.
const parts = [
  [0, 0.68, 0.36],
  [0, 0.31, 0.52],
  [0, 0, 0.39],
  [-0.31, 0.21, 0.23],
  [0.31, 0.21, 0.23],
  [-0.14, -0.29, 0.25],
  [0.14, -0.29, 0.25],
  [-0.18, -0.5, 0.21],
  [0.18, -0.5, 0.21],
] as const;

type Rgb = readonly [number, number, number];
const PLAIN: Rgb = [0.03, 0.85, 1];
const rgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

type Dots = readonly (readonly [number, number])[];

/** What a decoy carries, in a row over its head: a pattern of dots for each ailment, so no colour is needed. */
const SIGNS: readonly { readonly id: EnemyAilmentId; readonly dots: Dots; readonly color: Rgb }[] = [
  // An upright flame, three drops, a jagged line and a plus.
  {
    id: 'burn',
    dots: [
      [0, 1],
      [0, 0],
      [0, -1],
    ],
    color: rgb(AILMENT_COLOR.burn),
  },
  {
    id: 'poison',
    dots: [
      [0, 0.8],
      [-0.8, -0.7],
      [0.8, -0.7],
    ],
    color: rgb(AILMENT_COLOR.poison),
  },
  {
    id: 'shock',
    dots: [
      [-1.2, -0.6],
      [-0.4, 0.6],
      [0.4, -0.6],
      [1.2, 0.6],
    ],
    color: rgb(AILMENT_COLOR.shock),
  },
  {
    id: 'cryo',
    dots: [
      [0, 0],
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ],
    color: rgb(AILMENT_COLOR.cryo),
  },
];

/** Brightness of the additive sprites. At 0 they add nothing and the decoy is invisible. */
const GLOW = 1.4;
const SIGN = { height: 1.3, gap: 0.72, spread: 0.2, size: 0.24, alpha: 0.95 } as const;

export function drawDecoys(decoys: WorldObservation['decoys'], cam: CameraBasis, batch: SpriteBatch): void {
  for (const { position: p, steps: life, ailments } of decoys) {
    if (!p || life <= 0) continue;
    const alpha = Math.min(1, life / (DODGE.decoySteps * 0.2));
    const signs = ailments ? SIGNS.filter(({ id }) => (ailments & AILMENT_BIT[id]) !== 0) : [];
    const draw = (x: number, y: number, size: number, [r, g, b]: Rgb, strength: number, shape: number) =>
      batch.billboard(
        cam,
        p.x + x * cam.right.x + y * cam.up.x,
        0.96 + x * cam.right.y + y * cam.up.y,
        p.z + x * cam.right.z + y * cam.up.z,
        size,
        0,
        r,
        g,
        b,
        strength * alpha,
        shape,
        0,
        GLOW,
      );
    const body = signs[0]?.color ?? PLAIN;
    draw(0, 0, 1.35, signs[0] ? body : [0.05, 0.85, 1], 0.36, SHAPE.ring);
    for (const [x, y, size] of parts) draw(x, y, size, body, 0.78, SHAPE.drop);
    signs.forEach(({ dots, color }, i) => {
      const middle = (i - (signs.length - 1) / 2) * SIGN.gap;
      for (const [x, y] of dots)
        draw(
          middle + x * SIGN.spread,
          SIGN.height + y * SIGN.spread,
          SIGN.size,
          color,
          SIGN.alpha,
          SHAPE.drop,
        );
    });
  }
}
