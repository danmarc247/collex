/** The random numbers of the view. Rain and title kept their pattern when their own copies went (Collex-00l6). */
import { describe, expect, test } from 'vitest';
import { seedOf, viewRng } from '../../../src/game/view/level/rng';

describe('viewRng', () => {
  test.each([
    ['title sculpture', 0xc011e, [0.8383379152510315, 0.5258902867790312, 0.31326780491508543]],
    ['rain in Outpost I', 0x04015a4c, [0.7757239926140755, 0.0872145420871675, 0.14867529459297657]],
  ])('%s: the same numbers as before', (_name, seed, first) => {
    const rng = viewRng(seed);
    expect([rng(), rng(), rng()]).toEqual(first);
  });

  test('the same seed gives the same numbers, all from 0 up to 1', () => {
    for (const seed of [0, 1, seedOf(3.5, -2), 0xffffffff]) {
      const [a, b] = [viewRng(seed), viewRng(seed)];
      for (let i = 0; i < 200; i++) {
        const n = a();
        expect(n).toBe(b());
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(1);
      }
    }
  });
});
