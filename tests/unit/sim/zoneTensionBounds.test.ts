import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import {
  computeZoneTensionInto,
  createZoneTensionState,
  type ZoneTensionInput,
} from '../../../src/sim/systems/zoneTension';

const computeZoneTension = (input: ZoneTensionInput) =>
  computeZoneTensionInto(input, createZoneTensionState());

const count = fc.integer({ min: -5, max: 500 });
const input = fc.record({
  floorIndex: count,
  totalFloors: count,
  clearanceRatio: fc.double({ min: -5, max: 5, noNaN: true }),
  remainingHostiles: count,
  awakeEnemies: count,
  bossState: fc.constantFrom('dormant', 'telegraphing', 'boss_active', 'defeated' as const),
  bossPhase: fc.constantFrom(1, 2, 3 as const),
});

test('tension stays within 0..1 for out-of-range input', () => {
  fc.assert(
    fc.property(input, (i) => {
      const s = computeZoneTension(i);
      expect(s.tension).toBeGreaterThanOrEqual(0);
      expect(s.tension).toBeLessThanOrEqual(1);
    }),
    { seed: 16, numRuns: 300 },
  );
});

test('a reused buffer carries nothing over from the previous sample', () => {
  const buffer = createZoneTensionState();
  fc.assert(
    fc.property(input, input, (first, second) => {
      computeZoneTensionInto(first, buffer);
      expect(computeZoneTensionInto(second, buffer)).toEqual(computeZoneTension(second));
    }),
    { seed: 17, numRuns: 200 },
  );
});
