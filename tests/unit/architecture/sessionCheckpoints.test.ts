import { expect, test } from 'vitest';
import { expectedSessionCheckpoints, sessionCheckpoints } from '../../shared/sessionCheckpoints';

test('One local clock across all campaign checkpoints', () => {
  const first = sessionCheckpoints();
  expect(first).toEqual(expectedSessionCheckpoints);
  expect(first).toHaveLength(16);
  expect(sessionCheckpoints()).toEqual(first);
});
