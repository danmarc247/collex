import { describe, expect, it } from 'vitest';
import { generateItemLore, generateSectorLore } from '../../../src/sim/lore/traceryLore';

describe('Tracery hard sci-fi lore generator (src/sim/lore/traceryLore.ts)', () => {
  it('pins the seed 12345 station log at the default depth', () => {
    expect(generateSectorLore(12345)).toMatchInlineSnapshot(
      `"LOG K4-812: Cryo-Bulkhead 11 reports unregistered synthetic pack convergence across Sodium Corridor 07. Do not break perimeter lock before sector clearance."`,
    );
  });
  it('is 100% deterministic per seed and depth/itemId', () => {
    expect(generateSectorLore(7, 2)).toBe(generateSectorLore(7, 2));
    expect(generateItemLore(42, 101)).toBe(generateItemLore(42, 101));
  });

  it('produces varied non-empty dispatches across seeds with zero unresolved #tags# or film-set terms', () => {
    const banned = /\b(movie|director|greenroom|gaffer|take|cut|audience)\b/i;
    const seen = new Set<string>();
    for (let s = 1; s <= 12; s++) {
      const sec = generateSectorLore(s, s % 5);
      const itm = generateItemLore(s, s * 17);
      expect(sec.length).toBeGreaterThan(20);
      expect(itm.length).toBeGreaterThan(20);
      expect(sec).not.toContain('#');
      expect(itm).not.toContain('#');
      expect(banned.test(sec)).toBe(false);
      expect(banned.test(itm)).toBe(false);
      seen.add(sec);
    }
    expect(seen.size).toBeGreaterThan(4);
  });
});
