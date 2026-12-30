/**
 * Sound of a critical hit on the player: over the plain hit, one recording per kind of damage, together with
 * the disturbance of the picture and under the same rule. Without a recording the plain hit stays alone.
 */
import type { SimEvent } from '../../shared/protocol';
import { BREAK, type BreakKind } from '../pictureBreak';

export const HEAVY_CUE = {
  /** Level with *Reduce flashing* or *Reduced motion*. */
  calmLevel: 0.5,
} as const;

const EVERY_TICKS = Math.round(BREAK.every * 60);

export interface HeavyCue {
  readonly name: `break_${BreakKind}`;
  readonly level: number;
  /** Seconds. */
  readonly length: number;
}

/** Names the cue of an event, or nothing: not critical, or too soon after the last one. */
export function createHeavyCue(): (e: SimEvent, tick: number, calm: boolean) => HeavyCue | undefined {
  let last = Number.NEGATIVE_INFINITY;
  return (e, tick, calm) => {
    if (e.type !== 'hit' || !e.player || !e.heavy) return undefined;
    // A new level starts its clock again.
    if (tick >= last && tick - last < EVERY_TICKS) return undefined;
    last = tick;
    return {
      name: `break_${e.heavy}`,
      level: calm ? HEAVY_CUE.calmLevel : 1,
      length: BREAK.length[e.heavy],
    };
  };
}
