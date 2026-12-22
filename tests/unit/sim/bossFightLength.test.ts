import { expect, test } from 'vitest';
import { ROUTE } from '../fixtures/campaignRoute';
import { guardSeconds } from './floorGuardFight';
import { must } from './helpers';
import { fightSeconds } from './zoneBossFight';

test.each(ROUTE.flatMap((stop) => stop.zones))(
  '$id zone boss lasts 60 to 180 seconds against the halberd with and without skills',
  ({ id }) => {
    for (const skills of [true, false]) {
      const seconds = fightSeconds(id, 'halberd', 7, skills);
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(180);
    }
  },
  60000,
);

test.each(
  ROUTE.slice(1).flatMap((stop) => stop.zones.map((zone, index) => ({ zone, index, depth: stop.depth }))),
)(
  '$zone.id first floor guard lasts 20 to 40 seconds with skills',
  ({ depth, index, zone }) => {
    const times = [1, 2, 3]
      .map((seed) =>
        guardSeconds(depth, index, seed, { level: zone.level + 1, tier: 3, weapon: 'halberd', skills: true }),
      )
      .sort((a, b) => a - b);
    const median = must(times[1]);
    expect(median).toBeGreaterThanOrEqual(20);
    expect(median).toBeLessThanOrEqual(40);
  },
  60000,
);

test.each(ROUTE.slice(3).flatMap((stop) => stop.zones))(
  '$id lasts 60 to 180 seconds against a shotgun',
  ({ id }) => {
    const seconds = fightSeconds(id, 'shotgun', 7);
    expect(seconds).toBeGreaterThanOrEqual(60);
    expect(seconds).toBeLessThanOrEqual(180);
  },
  60000,
);
