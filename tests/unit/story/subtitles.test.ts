import { expect, test } from 'vitest';
import { subtitlesOf } from '../../../src/game/contracts/subtitles';

test('a line runs as a subtitle unless the open talk shows it', () => {
  const lines = [{ line: 'a' }, { line: 'b' }];
  expect(subtitlesOf(lines, null)).toEqual(lines);
  expect(subtitlesOf(lines, { lines: [{ line: 'b' }, { line: 'c' }] })).toEqual([{ line: 'a' }]);
});
