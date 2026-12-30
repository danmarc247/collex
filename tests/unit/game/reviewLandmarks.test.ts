import { expect, test } from 'vitest';
import { landmarkReviews } from '../../../src/game/contracts/reviewsLandmarks';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import {
  resolveLandmarkGlb,
  resolveLandmarkPlacement,
} from '../../../src/game/view/level/stations/landmarkAnchor';
import { resolveTileset } from '../../../src/game/view/level/tilesets';
import { destroySim, type SimInternal } from '../../../src/sim/create';
import { must } from '../../../src/sim/systems/internal';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

const FILE = {
  'landmark-cables': 'biome_corroded_pylon',
  'landmark-reels': 'subdeck_numbered_column',
  'landmark-horns': 'biome_sodium_pa_stack',
} as const;

test.each(landmarkReviews)('$id stands beside the new centrepiece, without enemies', (review) => {
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 7,
    scene: 'hub',
    testMode: false,
    useSaves: false,
  };
  const sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  const hero = must(sim.world.queryFirst(Player, Position)?.get(Position));
  const place = must(resolveLandmarkPlacement(sim.level));
  expect(resolveLandmarkGlb(sim.level, resolveTileset(sim.level))).toContain(FILE[review.id]);
  expect(Math.hypot(place.x - hero.x, place.z - hero.z)).toBeLessThan(3.5);
  expect(sim.world.query(Enemy).length).toBe(0);
  destroySim(sim);
});
