import type { LoadStep } from './progress';

/** What the page tells the painter of the loading circle. */
export type CircleOrder =
  | {
      type: 'start';
      canvas: OffscreenCanvas;
      /** File of the thin figures; without it the system font is used. */
      font?: string;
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
  readonly boot?: boolean;
  readonly externalDigits?: boolean;
  /** No flicker: the ring and the number only. */
  readonly calm: boolean;
  /** Reduced motion: nothing turns, and the circle does not open. */
  readonly still: boolean;
}
