import { expect, test } from 'vitest';
import { letters } from '../../../src/game/hud/debug/wordmark';
import { hotbarGlyphs, mapGlyphs, stationGlyph, stations, symbolGlyph } from '../../../src/game/hud/glyphs';
import { STATION_KINDS } from '../../../src/shared/worldVocab';

test('one distinct drawing per station, with a generic fallback for a new kind', () => {
  expect(STATION_KINDS.filter((k) => !Object.hasOwn(stations, k))).toEqual([]);
  expect(new Set(STATION_KINDS.map((k) => stationGlyph(k).d)).size).toBe(8);
  expect(stationGlyph('unknown')).toBe(mapGlyphs.station);
  expect(stationGlyph('constructor')).toBe(mapGlyphs.station);
});
test('glyph paths stay inside the live area and preserve their outline at small sizes', () => {
  expect(Object.keys(mapGlyphs)).toHaveLength(6);
  expect(Object.keys(hotbarGlyphs)).toHaveLength(7);
  const all = [
    symbolGlyph,
    ...Object.values(stations),
    ...Object.values(mapGlyphs),
    ...Object.values(hotbarGlyphs),
  ];
  expect(new Set(all.map((g) => g.key)).size).toBe(22);
  for (const g of all) {
    expect(g.d).toBe(g.body);
    for (const n of g.d.match(/-?[0-9.]+/g) ?? [])
      expect(Number(n) >= 2 && Number(n) <= 22, g.key).toBe(true);
    for (const c of g.circles) {
      expect(Math.min(c.cx, c.cy) - c.r).toBeGreaterThanOrEqual(2);
      expect(Math.max(c.cx, c.cy) + c.r).toBeLessThanOrEqual(22);
    }
  }
  expect(mapGlyphs.unexplored.dashed).toBe(true);
  expect(mapGlyphs.unexplored.accent).toBeNull();
});
test('six COLLEX letters keep the shifted and unshifted strokes in their own 16px cell', () => {
  expect(letters.map((l) => l.name).join('')).toBe('COLLEX');
  for (const [i, l] of letters.entries()) {
    for (const [side, d] of [l.upper, l.lower].entries()) {
      const pairs = [...d.matchAll(/([\d.]+) ([\d.]+)/g)];
      expect(pairs.length).toBeGreaterThanOrEqual(2);
      for (const [, x, y] of pairs) {
        const local = Number(x) - i * 24;
        expect(local).toBeGreaterThanOrEqual(4);
        expect(local).toBeLessThanOrEqual(20);
        expect(Number(y)).toBeGreaterThanOrEqual(side ? 14.5 : 2);
        expect(Number(y)).toBeLessThanOrEqual(side ? 22 : 13.5);
      }
    }
  }
});
