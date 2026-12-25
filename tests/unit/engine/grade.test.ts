import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import {
  applyGradeCpu,
  createGradeFade,
  hexLinear,
  lerpGrade,
  luma,
  NEUTRAL_GRADE,
  type RGB,
} from '../../../src/engine/grade';
import { GRADES } from '../../../src/game/view/level/grades';
import { SECTORS, TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';

const ids = TILESET_IDS;
const hubs = SECTORS.map((s) => s.hub);
const zones = ids.filter((id) => !hubs.includes(id));
const noir = GRADES.corroded_noir;
const sub = GRADES.subdeck_media;
const grey = (n: number): RGB => [n, n, n];
test('all 21 tilesets have exactly one distinct grade and no orphans', () => {
  expect(ids).toHaveLength(21);
  expect(Object.keys(GRADES).sort()).toEqual([...ids].sort());
  expect(new Set(Object.values(GRADES).map((g) => JSON.stringify(g))).size).toBe(21);
  expect(zones).toHaveLength(16);
  expect(new Set(zones.map((id) => GRADES[id].saturation)).size).toBeGreaterThanOrEqual(10);
});
test('limits, disabled split, eight bleach records and exposure classes', () => {
  const bound = (x: number, lo: number, hi: number) => {
    expect(x).toBeGreaterThanOrEqual(lo);
    expect(x).toBeLessThanOrEqual(hi);
  };
  for (const id of ids) {
    const g = GRADES[id];
    for (const x of g.lift) bound(x, 0, 0.04);
    for (const x of g.gain) bound(x, 0.8, 1.2);
    bound(g.gamma, 0.9, 1.2);
    bound(g.saturation, 0.2, 1.15);
    bound(g.split, 0, 0.5);
    bound(g.bleach, 0, 0.35);
    bound(g.vignette, 0.2, 0.42);
    for (const tint of [g.shadowTint, g.highlightTint, g.bloomTint]) for (const x of tint) bound(x, 0, 1);
    if (luma(g.shadowTint) === 0) expect(g.split).toBe(0);
    expect(g.band).toEqual(TILESETS[id].whiteMode ? [175, 235] : hubs.includes(id) ? [25, 80] : [20, 90]);
  }
  expect(ids.filter((id) => GRADES[id].bleach > 0).sort()).toEqual(
    [
      'corroded_noir',
      'sodium_lightbox',
      'splintered_web',
      'wet_room_finale',
      'subdeck_media',
      'ferrofluid_forge',
      'hub_collapse',
      'triptych_monolith',
    ].sort(),
  );
});
test('only white tilesets lift every channel and use sub-unit gamma', () => {
  expect(ids.filter((id) => TILESETS[id].whiteMode).sort()).toEqual([
    'frost_monolith',
    'hub_bleach',
    'schematic_vellum',
    'white_void',
  ]);
  for (const id of ids) {
    const g = GRADES[id];
    if (TILESETS[id].whiteMode) {
      expect(Math.min(...g.lift)).toBeGreaterThanOrEqual(0.015);
      expect(g.gamma).toBeLessThan(1);
    } else {
      expect(Math.max(...g.lift)).toBeLessThanOrEqual(0.015);
      expect(g.gamma).toBeGreaterThanOrEqual(1);
    }
  }
});
test('neutral is identity across independent HDR channel combinations', () => {
  const samples = [0, 0.0002, 0.18, 1, 4];
  for (const r of samples)
    for (const g of samples)
      for (const b of samples) {
        const rgb: RGB = [r, g, b];
        const actual = applyGradeCpu(rgb, NEUTRAL_GRADE);
        for (const i of [0, 1, 2] as const) expect(actual[i]).toBeCloseTo(rgb[i], 6);
      }
});
test('corroded noir mid grey through saturation, split tone and bleach', () => {
  const check = (rgb: RGB, expected: RGB) => {
    for (const i of [0, 1, 2] as const) expect(Math.abs(rgb[i] - expected[i])).toBeLessThan(0.004);
  };
  check(applyGradeCpu(grey(0.18), { ...noir, split: 0, bleach: 0 }), [0.2015, 0.2034, 0.2085]);
  check(applyGradeCpu(grey(0.18), { ...noir, bleach: 0 }), [0.19, 0.205, 0.227]);
  check(applyGradeCpu(grey(0.18), noir), [0.198, 0.209, 0.224]);
  expect(hexLinear('#808080')[0]).toBeCloseTo(0.215861, 6);
});
test('black stays black across all 17 dark tilesets', () => {
  for (const id of ids.filter((id) => !TILESETS[id].whiteMode)) {
    const strict = ['corroded_noir', 'splintered_web', 'wet_room_finale'].includes(id);
    expect(Math.max(...applyGradeCpu(grey(0), GRADES[id])), id).toBeLessThanOrEqual(strict ? 0.004 : 0.015);
  }
});
test('forge split tone preserves luma while warming dark grey', () => {
  const g = { ...GRADES.ferrofluid_forge, bleach: 0, saturation: 1 };
  const base = applyGradeCpu(grey(0.05), { ...g, split: 0 });
  const result = applyGradeCpu(grey(0.05), g);
  expect(Math.abs(luma(result) / luma(base) - 1)).toBeLessThan(0.03);
  expect(result[0]).toBeGreaterThan(result[2]);
});
test('smooth fade reaches midpoint at step 27 and finishes on step 54', () => {
  const fade = createGradeFade(noir);
  fade.target(sub, 100);
  expect(fade.at(127).saturation).toBeCloseTo(0.8, 6);
  expect(fade.at(127).shadowTint[0]).toBeCloseTo((noir.shadowTint[0] + sub.shadowTint[0]) / 2, 9);
  expect(fade.at(154)).toEqual(sub);
  expect(fade.at(200)).toEqual(sub);
});
test('interruption starts from the actual displayed values and test mode snaps', () => {
  const fade = createGradeFade(noir);
  fade.target(sub, 0);
  const before = fade.at(20);
  expect(before.saturation).toBeCloseTo(0.7 + 0.2 * (20 / 54) ** 2 * (3 - 40 / 54), 7);
  fade.target(GRADES.white_void, 20);
  expect(fade.at(20)).toEqual(before);
  fade.target(noir, 23, true);
  expect(fade.at(23)).toEqual(noir);
});
test('grading imports no additional post effects, textures or noise', () => {
  for (const name of ['grade', 'gradeNode']) {
    const source = readFileSync(`src/engine/${name}.ts`, 'utf8');
    expect(source).not.toMatch(/noise|rgbShift|film|lensflare|\bdof\b|fxaa|texture/i);
  }
});

test('actual TSL path includes bloom tint within 40 arithmetic nodes and has no sampling', async () => {
  const { createGradeNode } = await import('../../../src/engine/gradeNode');
  const { vec3 } = await import('three/tsl');
  const graph = createGradeNode(true);
  const root = graph.apply(graph.tint(vec3(0.18)));
  let cost = 0;
  root.traverse((n) => {
    const node = n as typeof n & { isTextureNode?: boolean; isOperatorNode?: boolean; isMathNode?: boolean };
    expect(node.isTextureNode).toBeFalsy();
    if (node.isOperatorNode || node.isMathNode) cost++;
  });
  expect(cost).toBeGreaterThan(10);
  expect(cost).toBeLessThanOrEqual(40);
  expect(createGradeNode(false).bloomTint).toBeNull();
});

test('regular play uses restrained per-tileset grading, ?grade=0 disables it, and ?test=1 stays opt-in', async () => {
  const { gradePreview, createLevelGrade, REGULAR_PLAY_GRADE_STRENGTH } = await import(
    '../../../src/game/game/levelGrade'
  );
  expect(REGULAR_PLAY_GRADE_STRENGTH).toBe(0.65);
  expect(gradePreview(false, '')).toBe(true);
  expect(gradePreview(false, '?grade=0')).toBe(false);
  expect(gradePreview(false, '?grade=0&tileset=amber_dew')).toBe(false);
  expect(gradePreview(true, '')).toBe(false);
  expect(gradePreview(true, '?test=1')).toBe(false);
  expect(gradePreview(true, '?grade=1')).toBe(true);
  expect(gradePreview(true, '?tileset=amber_dew')).toBe(true);
  expect(gradePreview(true, '?grade=0&tileset=amber_dew')).toBe(false);
  const { reviews } = await import('../../../src/game/contracts/reviews');
  const graded = reviews.filter((review) => gradePreview(false, '', review)).map((review) => review.id);
  expect(graded).toEqual(['grade-noir', 'grade-blueprint', 'grade-sodium', 'grade-abyss']);
  const gradedNoir = reviews.find((review) => review.id === 'grade-noir');
  expect(gradePreview(false, '?grade=0', gradedNoir)).toBe(false);

  const controls = {} as import('../../../src/engine/look').PostControls;
  const drive = createLevelGrade(controls, false);
  const level = { theme: 'tenement', tilesetId: 'corroded_noir' } as import('../../../src/sim/level').Level;
  const restrainedNoir = lerpGrade(NEUTRAL_GRADE, noir, REGULAR_PLAY_GRADE_STRENGTH);
  const restrainedSub = lerpGrade(NEUTRAL_GRADE, sub, REGULAR_PLAY_GRADE_STRENGTH);
  drive(level, 0, false);
  drive(level, 54, false);
  expect(controls.gradeTarget).toEqual(restrainedNoir);
  const next = { ...level, tilesetId: 'subdeck_media' };
  drive(next, 60, false);
  drive(next, 87, false);
  const midSat = (restrainedNoir.saturation + restrainedSub.saturation) / 2;
  expect(controls.gradeTarget?.saturation).toBeCloseTo(midSat);
  drive(next, 87, true);
  expect(controls.gradeTarget).toEqual(NEUTRAL_GRADE);
  drive(next, 87, false);
  expect(controls.gradeTarget?.saturation).toBeCloseTo(midSat);
  drive({ ...level, theme: 'reference' }, 88, false);
  expect(controls.gradeTarget).toEqual(NEUTRAL_GRADE);

  const reviewControls = {} as import('../../../src/engine/look').PostControls;
  const reviewDrive = createLevelGrade(reviewControls, false, gradedNoir);
  reviewDrive(level, 0, false);
  reviewDrive(level, 54, false);
  expect(reviewControls.gradeTarget).toEqual(noir);
});

test('Test preview: ?tileset puts its grade in use, and &grade=0 leaves the picture neutral', async () => {
  const { gradePreview, createLevelGrade } = await import('../../../src/game/game/levelGrade');
  const search = '?test=1&tileset=cyanotype_vault';
  vi.stubGlobal('window', { location: { search } });
  try {
    expect(gradePreview(true, search)).toBe(true);
    const controls = {} as import('../../../src/engine/look').PostControls;
    const level = { theme: 'tenement', tilesetId: 'corroded_noir' } as import('../../../src/sim/level').Level;
    createLevelGrade(controls, true)(level, 0, false);
    expect(controls.gradeTarget).toEqual(GRADES.cyanotype_vault);
    // Without the preview the pipeline has no grade stage at all.
    expect(gradePreview(true, `${search}&grade=0`)).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

const gallery = process.env.COLLEX_GRADE_GALLERY;
if (gallery) {
  test('the fixed-camera gallery contains the 42 measured images and all graded means and highlights meet their bands', async () => {
    const { default: sharp } = await import('sharp');
    const data: {
      id: keyof typeof GRADES;
      grade: number;
      file: string;
      mean: number;
      clipped: number;
      crushed: number;
      tick: number;
      backend: string;
    }[] = JSON.parse(readFileSync(`${gallery}/measurements.json`, 'utf8'));
    const index = readFileSync(`${gallery}/index.html`, 'utf8');
    expect(data).toHaveLength(42);
    for (const id of ids) {
      const pair = data.filter((r) => r.id === id);
      expect(pair.map((r) => r.grade)).toEqual([0, 1]);
      expect(pair[0]?.tick).toBe(pair[1]?.tick);
      for (const row of pair) {
        expect(row.backend).toBe('webgl2');
        expect(row.file).toBe(`${id}-${row.grade}.png`);
        expect(index).toContain(`src="${row.file}"`);
        const pixels = await sharp(`${gallery}/${row.file}`).greyscale().raw().toBuffer();
        expect(pixels.length).toBe(640 * 360);
        let sum = 0,
          clips = 0,
          crushed = 0;
        for (const v of pixels) {
          sum += v;
          if (v >= 253) clips++;
          if (v <= 2) crushed++;
        }
        expect(sum / pixels.length).toBeCloseTo(row.mean, 6);
        expect((clips * 100) / pixels.length).toBeCloseTo(row.clipped, 6);
        expect((crushed * 100) / pixels.length).toBeCloseTo(row.crushed, 6);
        if (row.grade) {
          const [lo, hi] = GRADES[id].band;
          expect(row.mean, id).toBeGreaterThanOrEqual(lo);
          expect(row.mean, id).toBeLessThanOrEqual(hi);
          expect(row.clipped, id).toBeLessThan(1);
        }
      }
    }
  });
}
