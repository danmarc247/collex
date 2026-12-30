import { describe, expect, test } from 'vitest';
import { arriving, leaving, shows } from '../../../src/game/view/detail/crossfade';
import {
  CROWD_DETAIL_BAND,
  CROWD_RANK_FADE_SECONDS,
  createCrowdDetailState,
  updateCrowdDetail,
} from '../../../src/game/view/detail/crowdDetail';

describe('crowd body detail', () => {
  test('full and crowd bodies cover each pixel exactly once', () => {
    for (let x = 0; x < 64; x++) {
      for (let y = 0; y < 64; y++) {
        for (const p of [0, 0.125, 0.5, 0.875, 1]) {
          expect(
            Number(shows(leaving(p), x + 0.5, y + 0.5)) + Number(shows(arriving(p), x + 0.5, y + 0.5)),
          ).toBe(1);
        }
      }
    }
  });

  test('distance progress is stable when the camera stands still', () => {
    const state = createCrowdDetailState();
    const distance = (CROWD_DETAIL_BAND.start + CROWD_DETAIL_BAND.end) / 2;
    const first = updateCrowdDetail(state, distance, true, 1 / 60, false);
    for (let i = 0; i < 10; i++) {
      expect(updateCrowdDetail(state, distance, true, 1 / 60, false)).toBe(first);
    }
  });

  test('walking through the narrow band changes by less than a quarter per frame', () => {
    const state = createCrowdDetailState();
    const step = 0.13;
    let before = updateCrowdDetail(state, CROWD_DETAIL_BAND.start, true, 1 / 60, false);
    for (let distance = CROWD_DETAIL_BAND.start + step; distance <= CROWD_DETAIL_BAND.end; distance += step) {
      const current = updateCrowdDetail(state, distance, true, 1 / 60, false);
      expect(Math.abs(current - before)).toBeLessThan(0.25);
      before = current;
    }
  });

  test('losing a full-body rank fades over a short fixed time', () => {
    const state = createCrowdDetailState();
    updateCrowdDetail(state, CROWD_DETAIL_BAND.start, true, 1 / 60, false);
    const firstCrowdStep = updateCrowdDetail(state, CROWD_DETAIL_BAND.start, false, 1 / 60, false);
    expect(firstCrowdStep).toBeGreaterThan(0);
    expect(firstCrowdStep).toBeLessThan(1);
    const perFrame = 1 / (CROWD_RANK_FADE_SECONDS * 60);
    expect(firstCrowdStep).toBeLessThanOrEqual(perFrame + 1e-6);
    for (let i = 1; i < CROWD_RANK_FADE_SECONDS * 60; i++) {
      const current = updateCrowdDetail(state, CROWD_DETAIL_BAND.start, false, 1 / 60, false);
      expect(current).toBeGreaterThanOrEqual(firstCrowdStep);
      expect(current).toBeLessThanOrEqual(1);
    }
    expect(updateCrowdDetail(state, CROWD_DETAIL_BAND.start, false, 1 / 60, false)).toBe(1);
  });

  test('reduced motion applies a changed rank immediately', () => {
    const state = createCrowdDetailState();
    updateCrowdDetail(state, CROWD_DETAIL_BAND.start, true, 1 / 60, false);
    expect(updateCrowdDetail(state, CROWD_DETAIL_BAND.start, false, 1 / 60, true)).toBe(1);
  });
});
