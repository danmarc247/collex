/**
 * Interface decay: the one tuning object and the pure level function.
 *
 * Decay is 0..1 (friction plus story progress, see game.ts). The HUD reads it in four steps:
 * - level 0, straight: a gritty, honest ARPG interface.
 * - level 1, slip: one label leaks (stamina becomes CAFFEINE).
 * - level 2, drift: more labels slip, damage numbers start to carry a bare delta mark, labels flicker.
 * - level 3, leak: stage directions in full (AUDIENCE RETENTION, stage marks, Compliance Delta).
 * All text for the levels lives in `strings.ts` (`labelsFor`); this file holds only numbers.
 */

export const DECAY = {
  /** Level 1 starts at this decay (inclusive). */
  slip: 0.35,
  /** Level 2 starts at this decay (inclusive). */
  deep: 0.6,
  /** Level 3 starts ABOVE this decay (exclusive). */
  leak: 0.8,
  /** Label flicker cycle in seconds per level (0 = no flicker). One flicker burst per cycle. */
  flickerCycleSeconds: { 0: 0, 1: 0, 2: 5.2, 3: 2.6 },
} as const;

export type DecayLevel = 0 | 1 | 2 | 3;

/** Clamps to 0..1; NaN and infinities read as 0 (or 1 for +Infinity). */
export function clampDecay(d: number): number {
  if (Number.isNaN(d)) return 0;
  return Math.max(0, Math.min(1, d));
}

/** The step the HUD shows at a decay value. */
export function decayLevel(decay: number): DecayLevel {
  const d = clampDecay(decay);
  if (d > DECAY.leak) return 3;
  if (d >= DECAY.deep) return 2;
  if (d >= DECAY.slip) return 1;
  return 0;
}

/** True when labels may flicker: from level 2 up, and never with reduced motion. */
export function flickers(decay: number, reducedMotion: boolean): boolean {
  return !reducedMotion && DECAY.flickerCycleSeconds[decayLevel(decay)] > 0;
}
