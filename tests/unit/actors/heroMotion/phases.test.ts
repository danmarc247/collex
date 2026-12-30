import { describe, expect, it } from 'vitest';
import { phasesOf } from '../../../../src/game/view/actors/heroMotion/strikeStep';
import { attackPhaseSteps } from '../../../../src/sim/systems/sheetNumbers';
import { WEAPONS } from '../../../../src/sim/tuning';

describe('The view finds the step of the damage from the length of an attack', () => {
  it('is at most one step off at any attack speed, for every weapon', () => {
    for (const weapon of ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const)
      for (const k of [0, 1, 2] as const)
        for (let pct = -40; pct <= 200; pct += 5) {
          const w = WEAPONS[weapon];
          const real = [w.windup[k], w.active[k], w.recover[k]].map((n) => attackPhaseSteps(n, pct));
          const total = real.reduce((a, b) => a + b, 0);
          const found = phasesOf(weapon, k, total);
          expect(found[0] + found[1] + found[2]).toBe(total);
          expect(Math.abs(found[0] - (real[0] as number))).toBeLessThanOrEqual(1);
        }
  });
});
