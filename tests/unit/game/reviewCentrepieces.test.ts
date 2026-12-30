import { expect, test } from 'vitest';
import { serviceReviews } from '../../../src/game/contracts/reviewsService';
import { turnForReview } from '../../../src/game/game/reviewService';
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
import { Player, Position } from '../../../src/sim/world/traits';

const CENTRE = {
  'service-centre-forge': 'biome_ferrofluid_vat',
  'service-centre-prism': 'biome_prism_spire',
  'service-centre-vault': 'biome_cyanotype_arch',
} as const;
const GEAR = { 'service-locker': 'locker', 'service-cart': 'cart' } as const;

function open(review: (typeof serviceReviews)[number]) {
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
  return { sim, away: (p: { x: number; z: number }) => Math.hypot(p.x - hero.x, p.z - hero.z) };
}

test.each(serviceReviews.filter((r) => r.id in CENTRE))('$id stands beside the new centrepiece', (review) => {
  const { sim, away } = open(review);
  expect(resolveLandmarkGlb(sim.level, resolveTileset(sim.level))).toContain(
    CENTRE[review.id as keyof typeof CENTRE],
  );
  expect(away(must(resolveLandmarkPlacement(sim.level)))).toBeLessThan(3.5);
  destroySim(sim);
});

test.each(serviceReviews.filter((r) => r.id in GEAR))('$id stands beside its furniture', (review) => {
  const { sim, away } = open(review);
  const kind = GEAR[review.id as keyof typeof GEAR];
  const near = sim.level.props.filter((p) => p.kind === kind).map(away);
  expect(Math.min(...near)).toBeLessThan(2.5);
  destroySim(sim);
});

test('only the rack turns the camera, because it stands with its back to the play view', () => {
  const turned = serviceReviews.filter((r) => turnForReview(r) !== 0).map((r) => r.id);
  expect(turned).toEqual(['service-rack']);
});
