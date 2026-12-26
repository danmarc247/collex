import { expect, test } from 'vitest';
import { buildLevel, buildWetRoomFinale, FINALE_CHAIR, validateLevel } from '../../../src/sim/level';

test.each(['tenement', 'foundry', 'stacks'] as const)('short alleys on a populated route in %s', (theme) => {
  for (let seed = 1; seed <= 40; seed++) {
    const l = buildLevel(theme, seed, 1);
    expect(l.w).toBeLessThanOrEqual(108);
    const rooms = l.rooms.filter((r) => r.kind !== 'corridor');
    const occupied = new Set(l.spawns.map((s) => s.room));
    expect(rooms[0]?.kind).toBe('start');
    expect(rooms.at(-1)?.kind).toBe('exit');
    for (let i = 1; i < rooms.length; i++) {
      expect(l.links).toContainEqual([i - 1, i]);
      if (i > 1 && i < rooms.length - 1)
        expect(occupied.has(i) || occupied.has(i - 1), `${theme} ${seed} ${i}`).toBe(true);
    }
    expect(l.links.every(([a, b]) => b - a <= 3)).toBe(true);
    expect(l.spawns.length).toBeGreaterThanOrEqual(theme === 'stacks' ? 220 : 150);
  }
});
test('short finale approach keeps the stage reachable', () => {
  const l = buildWetRoomFinale(7);
  expect(l.w).toBe(38);
  expect(l.start.z - FINALE_CHAIR.z).toBeCloseTo(12, 0);
  expect(validateLevel(l).ok).toBe(true);
});
