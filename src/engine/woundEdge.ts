/**
 * What a hit on the player does to the picture: red at its rim and in torn rows that reach in from both sides. The
 * middle stays as it is, so attack marks can be read, and the red never covers enough of the screen to be a flash.
 * The timing is here, pure; the shader is in `woundEdgeNode.ts`.
 */
export const WOUND = {
  /** Seconds between two starts, at least. A second can never hold two. */
  every: 1.05,
  /** Seconds until it has drawn back to the rim and is gone. */
  length: 0.6,
  /** Opacity of the red at the start. */
  opacity: 0.85,
  /** How far the longest row reaches in from the side, and the longest tooth from above and below, in picture heights. */
  row: 0.34,
  tooth: 0.055,
  /** The rim that every row has. */
  rim: 0.022,
} as const;

export interface WoundFrame {
  /** 0..1 */
  level: number;
  /** Another tear for every start. It stands still while it lasts. */
  seed: number;
  color: number;
}

export interface WoundEdge {
  readonly frame: Readonly<WoundFrame>;
  readonly starts: number;
  /** `strength` 0..1. A hit that comes too early changes nothing. */
  hit(strength: number, color: number): void;
  /** Once per rendered frame. */
  update(dt: number, reduceFlashing: boolean): void;
}

export function createWoundEdge(): WoundEdge {
  const frame: WoundFrame = { level: 0, seed: 0, color: 0 };
  let since = Number.POSITIVE_INFINITY;
  let peak = 0;
  let starts = 0;
  return {
    frame,
    get starts() {
      return starts;
    },
    hit(strength, color) {
      if (since < WOUND.every || !(strength > 0)) return;
      since = 0;
      peak = Math.min(1, strength);
      starts++;
      frame.seed = starts % 61;
      frame.color = color;
      frame.level = peak;
    },
    update(dt, reduceFlashing) {
      since += dt;
      const left = Math.max(0, 1 - since / WOUND.length);
      frame.level = reduceFlashing ? 0 : peak * left;
    },
  };
}
