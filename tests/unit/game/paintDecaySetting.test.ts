import { expect, test } from 'vitest';
import { paintDuration } from '../../../src/game/game/paintDecay';

test('only test mode accepts the boot query and invalid durations fall back to the profile', () => {
  expect(paintDuration('off', false, '?paintDecay=fast')).toBe(0);
  expect(paintDuration('slow', true, '?paintDecay=unknown')).toBe(18000);
  expect(paintDuration('fast', true, '?paintDecay=off')).toBe(0);
  expect(paintDuration('off', true, '?paintDecay=slow')).toBe(18000);
  expect(paintDuration('off', true, '?paintDecay=fast')).toBe(3600);
});
