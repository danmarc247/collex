import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { applyLook } from '../../../src/engine/look';
import { autoTier, basePixelRatio, pickTier, QUALITY, TEST_QUALITY } from '../../../src/engine/quality';

const strong = { backend: 'webgpu', memoryGB: 8, cores: 10 } as const;

describe('MSAA per tier (spec smooth-frames)', () => {
  test('high and ultra run 4x MSAA without FXAA; low and mid run FXAA without MSAA; minimal runs neither', () => {
    expect([QUALITY.high.msaaSamples, QUALITY.ultra.msaaSamples]).toEqual([4, 4]);
    expect([QUALITY.high.fxaa, QUALITY.ultra.fxaa]).toEqual([false, false]);
    expect([QUALITY.low.msaaSamples, QUALITY.mid.msaaSamples]).toEqual([0, 0]);
    expect([QUALITY.low.fxaa, QUALITY.mid.fxaa]).toEqual([true, true]);
    expect([QUALITY.minimal.msaaSamples, QUALITY.minimal.fxaa]).toEqual([0, false]);
  });

  test('no tier runs both', () => {
    for (const q of Object.values(QUALITY)) expect(q.msaaSamples > 0 && q.fxaa).toBe(false);
  });

  test('frame budgets follow GAME.md: 16.6 ms up to mid, 8.3 ms for high and ultra', () => {
    expect(QUALITY.mid.frameBudgetMs).toBe(16.6);
    expect(QUALITY.high.frameBudgetMs).toBe(8.3);
  });
});

describe('tier choice', () => {
  test('a test run keeps the golden frame: low content, 4x MSAA, no FXAA, 1.75 cap', () => {
    const q = pickTier(true, 'auto', strong);
    expect(q).toBe(TEST_QUALITY);
    expect(q.tier).toBe('low');
    expect(q.msaaSamples).toBe(4);
    expect(q.fxaa).toBe(false);
    expect(basePixelRatio(q, 2, 1024, 768)).toBeCloseTo(1.4);
    expect(basePixelRatio(q, 2, 5120, 2880)).toBeCloseTo(1.4);
  });

  test('a URL tier wins, in test mode too; then the saved setting; auto asks the device', () => {
    expect(pickTier(true, 'auto', strong, 'ultra')).toBe(QUALITY.ultra);
    expect(pickTier(false, 'mid', strong, 'high')).toBe(QUALITY.high);
    expect(pickTier(false, 'low', strong)).toBe(QUALITY.low);
    expect(pickTier(false, 'auto', strong)).toBe(QUALITY.ultra);
  });

  test('auto: strong WebGPU device gets ultra, limits lower it', () => {
    expect(autoTier(strong)).toBe('ultra');
    expect(autoTier({ backend: 'webgpu' })).toBe('ultra');
    expect(autoTier({ ...strong, backend: 'webgl2' })).toBe('mid');
    expect(autoTier({ ...strong, cores: 6 })).toBe('high');
    expect(autoTier({ ...strong, memoryGB: 4 })).toBe('mid');
    expect(autoTier({ ...strong, cores: 4 })).toBe('mid');
    expect(autoTier({ ...strong, memoryGB: 2 })).toBe('low');
    expect(autoTier({ backend: 'webgl2', cores: 2 })).toBe('low');
  });
});

describe('base pixel ratio', () => {
  test('capped per tier on a 3x phone-like display', () => {
    expect(basePixelRatio(QUALITY.ultra, 3, 400, 800)).toBeCloseTo(1.75);
    expect(basePixelRatio(QUALITY.mid, 3, 400, 800)).toBeCloseTo(1.5 * 0.85);
    expect(basePixelRatio(QUALITY.minimal, 3, 400, 800)).toBeCloseTo(0.75);
  });

  test('a full-screen 5K canvas does not render at 1.75x on ultra', () => {
    const r = basePixelRatio(QUALITY.ultra, 2, 2560, 1440);
    expect(r).toBeLessThan(1.1);
    // Device pixels before the resolution scale stay within the tier's pixel budget.
    expect(2560 * 1440 * r * r).toBeLessThanOrEqual(QUALITY.ultra.maxPixels + 1);
  });

  test('a small retina window on ultra keeps 1.75x', () => {
    expect(basePixelRatio(QUALITY.ultra, 2, 1024, 768)).toBeCloseTo(1.75);
  });
});

test('Tiers are ordered', () => {
  const tiers = [QUALITY.minimal, QUALITY.low, QUALITY.mid, QUALITY.high, QUALITY.ultra];
  for (const [index, tier] of tiers.entries()) {
    const previous = tiers[index - 1];
    if (!previous) continue;
    expect(tier.resolutionScale).toBeGreaterThanOrEqual(previous.resolutionScale);
    expect(tier.shadowMapSize).toBeGreaterThanOrEqual(previous.shadowMapSize);
  }
});

test('Table values across the five device tiers', () => {
  const values = Object.values(QUALITY).map((q) => [
    q.tier,
    q.resolutionScale,
    q.shadowMapSize,
    q.pointLights,
    q.rainStreaks,
    q.shadowCasters,
    q.bloom,
    q.ao,
    q.msaaSamples,
    q.fxaa,
    q.pixelRatioCap,
    q.maxPixels,
    q.frameBudgetMs,
  ]);
  expect(values).toEqual([
    ['minimal', 0.75, 512, 2, 0, 4, false, false, 0, false, 1, 1_000_000, 16.6],
    ['low', 0.8, 1024, 4, 450, 6, false, false, 0, true, 1.25, 1_400_000, 16.6],
    ['mid', 0.85, 2048, 4, 300, 8, true, false, 0, true, 1.5, 2_100_000, 16.6],
    ['high', 0.95, 2048, 5, 450, 12, true, true, 4, false, 1.75, 2_200_000, 8.3],
    ['ultra', 1, 2048, 6, 650, 16, true, true, 4, false, 1.75, 2_500_000, 8.3],
  ]);
});

test('every tier above minimal has a shadow map of 1024 or 2048, filtered at its edges', () => {
  for (const [name, tier] of Object.entries(QUALITY)) {
    if (name !== 'minimal') expect([1024, 2048], name).toContain(tier.shadowMapSize);
  }
  const renderer = { shadowMap: { enabled: false, type: THREE.BasicShadowMap } };
  applyLook(renderer as unknown as THREE.WebGPURenderer);
  expect(renderer.shadowMap).toEqual({ enabled: true, type: THREE.PCFShadowMap });
});
