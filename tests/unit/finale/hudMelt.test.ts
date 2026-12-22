import { expect, test } from 'vitest';
import { createMeltClock, meltText } from '../../../src/game/finale/hudMelt';

test('Timeline of a refusal: 120 steps of melting, 60 of the cursor, then the Collapse once', () => {
  const clock = createMeltClock();
  expect(clock.update(1 / 60)).toBe('idle');
  clock.start();
  const phases = Array.from({ length: 200 }, () => clock.update(1 / 60));
  const first = (phase: string) => phases.indexOf(phase as (typeof phases)[number]) + 1;
  expect(first('melt')).toBe(1);
  // The time is a sum of floats, so a phase may begin one frame late.
  expect(Math.abs(first('cursor') - 120)).toBeLessThanOrEqual(1);
  expect(Math.abs(first('done') - 180)).toBeLessThanOrEqual(1);
  expect(phases.filter((p) => p === 'done')).toHaveLength(1);
  expect(phases.at(-1)).toBe('idle');
});

test('text melts into hexadecimal letter by letter and keeps its length', () => {
  const text = 'RETENTION INDEX';
  expect(meltText(text, 0, 1)).toBe(text);
  const half = meltText(text, 0.5, 1);
  expect(half).toHaveLength(text.length);
  expect(half).not.toBe(text);
  expect(meltText(text, 1, 1)).toMatch(/^[0-9A-F]{9} [0-9A-F]{5}$/);
  // A letter that has melted never comes back.
  const melted = (p: number) => [...meltText('XXXXXXXXXXXXXXXX', p, 3)].filter((c) => c !== 'X').length;
  expect(melted(0.3)).toBeLessThanOrEqual(melted(0.6));
  expect(meltText(text, 0.5, 1)).toBe(half);
});
