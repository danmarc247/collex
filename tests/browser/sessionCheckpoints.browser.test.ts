import { expect, test } from 'vitest';
import { expectedSessionCheckpoints, sessionCheckpoints } from '../shared/sessionCheckpoints';

test('Chromium matches Node on every campaign deployment after save and reload', () => {
  expect(sessionCheckpoints()).toEqual(expectedSessionCheckpoints);
});
