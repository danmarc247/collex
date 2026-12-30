/** Particles of broken furniture, as input for the presets in `fx-tuning.ts`. */
import { SHAPE } from './sprites';

export const BREAKUP_PARTICLES = {
  /** Dust that a heavy piece presses out from under itself: it stays at the floor. */
  landDust: {
    count: 6,
    shape: SHAPE.puff,
    color: 0x6a7078,
    speed: [0.8, 2.2] as [number, number],
    up: [0.05, 0.3] as [number, number],
    spread: Math.PI * 2,
    jitter: 0.18,
    life: [0.3, 0.65] as [number, number],
    size: [0.22, 0.4] as [number, number],
    grow: 1.9,
    alpha: 0.32,
    gravity: 0.6,
    drag: 4,
  },
  /** Pressure from a torn vessel. */
  ventSteam: {
    count: 1,
    shape: SHAPE.puff,
    color: 0x8f989e,
    speed: [1.4, 2.6] as [number, number],
    up: [0.5, 1.3] as [number, number],
    spread: 0.5,
    jitter: 0.05,
    life: [0.45, 0.9] as [number, number],
    size: [0.16, 0.26] as [number, number],
    grow: 3,
    alpha: 0.22,
    gravity: -0.6,
    drag: 2,
  },
  /** The last light of a broken lamp, drawn anew in every picture. */
  dyingLamp: {
    count: 1,
    shape: SHAPE.dot,
    additive: true,
    color: 0xdfe6ee,
    speed: [0, 0] as [number, number],
    up: [0, 0] as [number, number],
    jitter: 0,
    life: [0.03, 0.035] as [number, number],
    size: [0.5, 0.55] as [number, number],
    gravity: 0,
    hot: 2.4,
  },
};
