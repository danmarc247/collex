import { describe, expect, test } from 'vitest';
import { TILESET_ECOLOGIES } from '../../src/sim/enemies/ecology';

describe('Per-Tileset 5-Tier Enemy Ecology', () => {
  test('all 16 regional Zone tilesets define complete 5-tier enemy species & pack budgets', () => {
    const entries = Object.values(TILESET_ECOLOGIES);
    expect(entries.length).toBe(16);
    for (const eco of entries) {
      // 2-3 very small swarm species in packs of 10-30
      expect(eco.swarm.length).toBeGreaterThanOrEqual(2);
      expect(eco.swarm.length).toBeLessThanOrEqual(3);
      for (const s of eco.swarm) {
        expect(s.packMin).toBeGreaterThanOrEqual(10);
        expect(s.packMax).toBeLessThanOrEqual(30);
        expect(s.scale).toBeLessThanOrEqual(0.55);
      }
      // 5-7 small-to-medium core species in packs of 3-5
      expect(eco.core.length).toBeGreaterThanOrEqual(5);
      expect(eco.core.length).toBeLessThanOrEqual(7);
      for (const c of eco.core) {
        expect(c.packMin).toBeGreaterThanOrEqual(3);
        expect(c.packMax).toBeLessThanOrEqual(5);
      }
      // 3-5 large solo species
      expect(eco.heavy.length).toBeGreaterThanOrEqual(3);
      expect(eco.heavy.length).toBeLessThanOrEqual(5);
      for (const h of eco.heavy) {
        expect(h.packMin).toBe(1);
        expect(h.packMax).toBe(1);
        expect(h.scale).toBeGreaterThanOrEqual(1.35);
      }
      // 1-3 very large rare elites
      expect(eco.elite.length).toBeGreaterThanOrEqual(1);
      expect(eco.elite.length).toBeLessThanOrEqual(3);
      for (const e of eco.elite) {
        expect(e.scale).toBeGreaterThanOrEqual(1.7);
      }
      // 1 super-large boss
      expect(eco.boss.scale).toBeGreaterThanOrEqual(2.4);
    }
  });
});
