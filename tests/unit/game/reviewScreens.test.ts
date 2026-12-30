/** Spec r188-rendering: the review jumps for Outpost live terminals and the recorded apparition. */
import { afterEach, expect, test } from 'vitest';
import { type Review, reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { recordingSpot } from '../../../src/game/view/recording';
import { destroySim, type SimInternal } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { walkable } from '../../../src/sim/world/nav';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

function startReview(id: Review['id']): SimInternal {
  const review = reviews.find((r) => r.id === id);
  expect(review).toBeDefined();
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  return sim;
}

test('live-terminals places the hero on walkable floor near a camera-facing Outpost sign', () => {
  const s = startReview('live-terminals');
  const hero = observeWorld(s).players[0]?.position;
  expect(hero).toBeDefined();
  if (!hero) return;
  expect(walkable(s.nav, hero.x, hero.z)).toBe(true);
  const nearestSign = Math.min(
    ...s.level.lights
      .filter((l) => l.kind === 'sign' && l.rot < 2)
      .map((l) => Math.hypot(l.x - hero.x, l.z - hero.z)),
  );
  expect(nearestSign).toBeLessThan(5);
});

test('recorded-apparition places the hero beside the Outpost III relay booth with clear view of K-03', () => {
  const s = startReview('recorded-apparition');
  expect(s.level.depth).toBe(2);
  const hero = observeWorld(s).players[0]?.position;
  const rec = recordingSpot(s);
  expect(hero).toBeDefined();
  expect(rec).not.toBeNull();
  if (!hero || !rec) return;
  expect(walkable(s.nav, hero.x, hero.z)).toBe(true);
  const dist = Math.hypot(rec.x - hero.x, rec.z - hero.z);
  expect(dist).toBeGreaterThan(1.5);
  expect(dist).toBeLessThan(4);
});
