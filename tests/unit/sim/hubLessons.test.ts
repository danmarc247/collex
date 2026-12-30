import { expect, test } from 'vitest';
import { LESSONS, nextLesson, stationAvailable, trainingLevel } from '../../../src/sim/systems/hubLessons';

test('First shift', () => {
  expect(nextLesson(new Set(), 0, 30)).toBeUndefined();
  expect(
    ['merchant', 'gate', 'supervisor', 'proptable', 'dubbing', 'vending', 'gaffer'].filter((kind) =>
      stationAvailable(kind, 0, 0),
    ),
  ).toEqual(['merchant', 'gate', 'supervisor']);
});
test('A single lesson on returning', () => {
  const memory = new Set<string>();
  for (let clear = 1; clear <= LESSONS.length + 2; clear++) {
    const next = nextLesson(memory, clear, 30, clear >= 15);
    if (clear === 4 || clear === 12) {
      expect(next).toBeUndefined();
      continue;
    }
    expect(next).toBeDefined();
    if (!next) throw Error('missing lesson');
    memory.add(next.knot);
    memory.add(next.stamp);
    expect(nextLesson(new Set([...memory]), clear, 30, true)).toBeUndefined();
    if ('level' in next) expect(trainingLevel(memory)).toBe(next.level);
  }
  for (const l of LESSONS) expect(memory.has(l.knot), l.knot).toBe(true);
});
test('Advanced tools', () => {
  const memory = new Set<string>();
  for (let clear = 1; clear <= 15; clear++) {
    const next = nextLesson(memory, clear, 19);
    if (next) {
      memory.add(next.knot);
      memory.add(next.stamp);
    }
  }
  expect(trainingLevel(memory)).toBeLessThan(20);
  expect(nextLesson(memory, 16, 20)).toMatchObject({ level: 20, knot: 'teach_profile' });
  memory.add('teach_workshop');
  expect(nextLesson(memory, 17, 30, false)).toBeUndefined();
  expect(nextLesson(memory, 17, 30, true)?.knot).toBe('teach_challenge');
});
