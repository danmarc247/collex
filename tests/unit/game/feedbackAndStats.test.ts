import { describe, expect, test } from 'vitest';
import { FEEDBACK, feedbackFor, MAX_HIT_STOP } from '../../../src/game/contracts/feedback';
import { stats } from '../../../src/game/hooks';
import type { SimEvent } from '../../../src/sim/world/events';

const hit = (o: Record<string, unknown> = {}) =>
  ({
    type: 'hit',
    target: 5,
    x: 0,
    z: 0,
    amount: 1,
    crit: false,
    player: false,
    killed: false,
    ...o,
  }) as SimEvent;

describe('feedbackFor priorities', () => {
  test('a hit on the player outranks crit and kill', () => {
    const f = feedbackFor([hit({ player: true, crit: true, killed: true })], false);
    expect(f.shake).toBe(FEEDBACK.hurt.shake);
    expect(f.flash.color).toBe(FEEDBACK.hurt.color);
  });

  test('a contained explosion shakes but does not flash the screen', () => {
    const f = feedbackFor([{ type: 'explosion', x: 0, z: 0, radius: 3, contained: true }], false);
    expect(f.shake).toBe(FEEDBACK.explosion.shake);
    expect(f.flash.amount).toBe(0);
  });

  test('crit and elite targets count as heavy even when killing', () => {
    expect(feedbackFor([hit({ crit: true, killed: true })], false).hitStop).toBe(2);
    expect(feedbackFor([hit()], false, { isElite: (id) => id === 5 }).hitStop).toBe(2);
    expect(feedbackFor([hit()], false, { isElite: () => false }).hitStop).toBe(0);
  });

  test('one frame combines by maximum, not sum, and flash colour follows the strongest flash', () => {
    const events = [
      { type: 'playerDeath' },
      { type: 'explosion', x: 0, z: 0, radius: 1 },
      { type: 'explosion', x: 0, z: 0, radius: 1 },
    ] as unknown as SimEvent[];
    const f = feedbackFor(events, false);
    expect(f.hitStop).toBe(MAX_HIT_STOP);
    expect(f.shake).toBe(0.9);
    expect(f.flash).toEqual({ amount: 0.5, color: FEEDBACK.playerDeath.color });
  });

  test('ordinary deaths and unknown events give no feedback', () => {
    const events = [
      { type: 'death', kind: 'mook', elite: false },
      { type: 'somethingElse' },
    ] as unknown as SimEvent[];
    expect(feedbackFor(events, false)).toEqual({
      hitStop: 0,
      pulse: 0,
      shake: 0,
      flash: { amount: 0, color: 0xffffff },
    });
  });
});

describe('bench stats', () => {
  test('empty input is all zero', () => {
    expect(stats([])).toEqual({ mean: 0, median: 0, p95: 0, worst: 0 });
  });

  test('sorts numerically without mutating the input; p95 ignores the single worst of 100', () => {
    const values = [1000, ...Array.from({ length: 99 }, () => 9)];
    const copy = [...values];
    expect(stats(values)).toEqual({ mean: (1000 + 99 * 9) / 100, median: 9, p95: 9, worst: 1000 });
    expect(values).toEqual(copy);
    expect(stats([7])).toEqual({ mean: 7, median: 7, p95: 7, worst: 7 });
  });
});
