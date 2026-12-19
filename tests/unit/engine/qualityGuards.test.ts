import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  BANNED_ACT1_FANTASY_TERMS,
  BANNED_ACT1_FILM_SET_TERMS,
  BANNED_ACT1_TERMS,
  EXPOSURE_GUARD,
  measureExposureMetrics,
  scanBannedAct1Terms,
  verifyFontFloorPx,
} from '../../../src/engine/qualityGuards';

function makeSolidRgba(
  pixelCount: number,
  r: number,
  g: number,
  b: number,
  a = 255,
  useClamped = false,
): Uint8Array | Uint8ClampedArray {
  const buf = useClamped ? new Uint8ClampedArray(pixelCount * 4) : new Uint8Array(pixelCount * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  }
  return buf;
}

function setPixel(buf: Uint8Array | Uint8ClampedArray, index: number, r: number, g: number, b: number): void {
  const offset = index * 4;
  buf[offset] = r;
  buf[offset + 1] = g;
  buf[offset + 2] = b;
  buf[offset + 3] = 255;
}

describe('qualityGuards module purity', () => {
  test('contains zero three, DOM, or Math.random references', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../../src/engine/qualityGuards.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]three/);
    expect(source).not.toMatch(/\b(window|document|HTMLElement|getComputedStyle)\b/);
    expect(source).not.toMatch(/Math\.random\s*\(/);
  });
});

describe('measureExposureMetrics', () => {
  test('computes exact Rec.709 channel weights and ignores alpha', () => {
    const red = measureExposureMetrics(makeSolidRgba(1, 255, 0, 0, 0));
    const green = measureExposureMetrics(makeSolidRgba(1, 0, 255, 0, 128));
    const blue = measureExposureMetrics(makeSolidRgba(1, 0, 0, 255, 255));

    expect(red.meanLuminance).toBeCloseTo(0.2126 * 255, 6);
    expect(green.meanLuminance).toBeCloseTo(0.7152 * 255, 6);
    expect(blue.meanLuminance).toBeCloseTo(0.0722 * 255, 6);
  });

  test('supports both Uint8Array and Uint8ClampedArray and passes within [90, 160]', () => {
    const midGray = measureExposureMetrics(makeSolidRgba(100, 120, 120, 120, 255, true));
    expect(midGray).toEqual({
      pixelCount: 100,
      meanLuminance: 120,
      clippedCount: 0,
      crushedCount: 0,
      clippedPct: 0,
      crushedPct: 0,
      passes: true,
    });
  });

  test('enforces inclusive mean luminance bounds [90, 160]', () => {
    expect(measureExposureMetrics(makeSolidRgba(10, 90, 90, 90)).passes).toBe(true);
    expect(measureExposureMetrics(makeSolidRgba(10, 160, 160, 160)).passes).toBe(true);
    expect(measureExposureMetrics(makeSolidRgba(10, 89, 89, 89)).passes).toBe(false);
    expect(measureExposureMetrics(makeSolidRgba(10, 161, 161, 161)).passes).toBe(false);
  });

  test('enforces clipped highlight threshold (>= 252) and < 1% limit', () => {
    const buf = makeSolidRgba(1000, 120, 120, 120);
    // 251 is not clipped
    for (let i = 0; i < 20; i++) setPixel(buf, i, 251, 251, 251);
    expect(measureExposureMetrics(buf).clippedCount).toBe(0);

    // 9 pixels at 252 => 0.9% (< 1%) -> passes
    for (let i = 0; i < 9; i++) setPixel(buf, i, 252, 252, 252);
    const underLimit = measureExposureMetrics(buf);
    expect(underLimit.clippedCount).toBe(9);
    expect(underLimit.clippedPct).toBeCloseTo(0.9, 6);
    expect(underLimit.passes).toBe(true);

    // 10th pixel at 252 => 1.0% (not < 1%) -> fails
    setPixel(buf, 9, 252, 252, 252);
    const atLimit = measureExposureMetrics(buf);
    expect(atLimit.clippedCount).toBe(10);
    expect(atLimit.clippedPct).toBeCloseTo(1, 6);
    expect(atLimit.passes).toBe(false);
  });

  test('enforces crushed shadow threshold (<= 3) and < 2% limit', () => {
    const buf = makeSolidRgba(1000, 120, 120, 120);
    // 4 is not crushed
    for (let i = 0; i < 30; i++) setPixel(buf, i, 4, 4, 4);
    expect(measureExposureMetrics(buf).crushedCount).toBe(0);

    // 19 pixels at 3 => 1.9% (< 2%) -> passes
    for (let i = 0; i < 19; i++) setPixel(buf, i, 3, 3, 3);
    const underLimit = measureExposureMetrics(buf);
    expect(underLimit.crushedCount).toBe(19);
    expect(underLimit.crushedPct).toBeCloseTo(1.9, 6);
    expect(underLimit.passes).toBe(true);

    // 20th pixel at 3 => 2.0% (not < 2%) -> fails
    setPixel(buf, 19, 3, 3, 3);
    const atLimit = measureExposureMetrics(buf);
    expect(atLimit.crushedCount).toBe(20);
    expect(atLimit.crushedPct).toBeCloseTo(2, 6);
    expect(atLimit.passes).toBe(false);
  });

  test('handles empty buffers and rejects non-RGBA lengths', () => {
    expect(EXPOSURE_GUARD.minMean).toBe(90);
    expect(EXPOSURE_GUARD.maxMean).toBe(160);

    const empty = measureExposureMetrics(new Uint8Array(0));
    expect(empty.pixelCount).toBe(0);
    expect(empty.passes).toBe(false);

    expect(() => measureExposureMetrics(new Uint8Array(3))).toThrow(RangeError);
  });
});

describe('scanBannedAct1Terms', () => {
  test('accepts clean Act I sci-fi UI copy', () => {
    const uiCopy = [
      'OUTPOST-04 // SECTOR 01 DEPLOYMENT',
      'Unit K-04 reporting to Proving Bay.',
      'Equip Rebar-Halberd and verify supply management directory.',
      'Extraction portal online.',
    ].join('\n');

    expect(scanBannedAct1Terms(uiCopy)).toEqual({
      clean: true,
      matches: [],
    });
  });

  test('detects all banned film-set and fantasy terms case-insensitively', () => {
    expect(BANNED_ACT1_TERMS).toHaveLength(12);

    for (const term of [...BANNED_ACT1_FILM_SET_TERMS, ...BANNED_ACT1_FANTASY_TERMS]) {
      const upper = scanBannedAct1Terms(`Notice: ${term.toUpperCase()} active.`);
      expect(upper.clean).toBe(false);
      expect(upper.matches).toEqual([term]);
    }
  });

  test('respects word boundaries and avoids false positives on substrings', () => {
    const safeWords = 'Sector directory management command snapdragon';
    expect(scanBannedAct1Terms(safeWords)).toEqual({ clean: true, matches: [] });

    const hyphenAndWhitespace = "Greenroom-04: Director's box\n  office & FILM\tSET with mana.";
    expect(scanBannedAct1Terms(hyphenAndWhitespace)).toEqual({
      clean: false,
      matches: ['greenroom', 'director', 'box office', 'film set', 'mana'],
    });
  });

  test('deduplicates repeated occurrences of the same banned term', () => {
    const repeated = 'Goblin patrol! Another goblin near the Wizard and wizard tower.';
    expect(scanBannedAct1Terms(repeated)).toEqual({
      clean: false,
      matches: ['wizard', 'goblin'],
    });
  });
});

describe('verifyFontFloorPx', () => {
  test('passes when all computed font sizes meet or exceed default 12px floor', () => {
    expect(verifyFontFloorPx([12, 13.5, 16, 24])).toEqual({
      passes: true,
      floorPx: 12,
      checkedCount: 4,
      minPx: 12,
      violations: [],
    });
  });

  test('reports exact violations when computed font sizes fall below floor', () => {
    expect(verifyFontFloorPx([14, 11.9, 12, 9.5])).toEqual({
      passes: false,
      floorPx: 12,
      checkedCount: 4,
      minPx: 9.5,
      violations: [
        { index: 1, computedPx: 11.9, floorPx: 12 },
        { index: 3, computedPx: 9.5, floorPx: 12 },
      ],
    });
  });

  test('supports custom floorPx, empty lists, and flags non-finite sizes', () => {
    expect(verifyFontFloorPx([], 12)).toEqual({
      passes: true,
      floorPx: 12,
      checkedCount: 0,
      minPx: null,
      violations: [],
    });

    expect(verifyFontFloorPx([14, 13], 14)).toEqual({
      passes: false,
      floorPx: 14,
      checkedCount: 2,
      minPx: 13,
      violations: [{ index: 1, computedPx: 13, floorPx: 14 }],
    });

    const nonFinite = verifyFontFloorPx([16, Number.NaN, Number.POSITIVE_INFINITY]);
    expect(nonFinite.passes).toBe(false);
    expect(nonFinite.minPx).toBe(16);
    expect(nonFinite.violations).toHaveLength(2);
    expect(nonFinite.violations[0]?.index).toBe(1);
    expect(nonFinite.violations[1]?.index).toBe(2);
  });

  test('rejects invalid floorPx values', () => {
    expect(() => verifyFontFloorPx([12], -1)).toThrow(RangeError);
    expect(() => verifyFontFloorPx([12], Number.NaN)).toThrow(RangeError);
  });
});
