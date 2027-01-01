import type { LoadStep } from './progress';

/** What the page tells the painter of the loading circle. */
export type CircleOrder =
  | {
      type: 'start';
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      look: CircleLook;
      steps: LoadStep[];
    }
  | { type: 'size'; width: number; height: number }
  | { type: 'calm'; calm: boolean }
  | { type: 'begin'; id: string }
  | { type: 'part'; done: number }
  | { type: 'finish' }
  /** The page is ready behind the circle: open it. */
  | { type: 'open' }
  | { type: 'stop' };

/** What the painter tells the page. */
export type CircleNews = 'full' | 'gone' | number;

export interface CircleLook {
  readonly seed: number;
  readonly holdAtFull?: boolean;
  /** No flicker: turning lines without glitches. */
  readonly calm: boolean;
  /** Reduced motion: nothing turns, and the circle does not open. */
  readonly still: boolean;
}
