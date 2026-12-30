import { expect, test } from 'vitest';
import { deviceReviews } from '../../../src/game/contracts/reviewsDevices';
import { type Device, placesOfDevice } from '../../../src/game/game/reviewDevices';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim, type SimInternal } from '../../../src/sim/create';
import { must } from '../../../src/sim/systems/internal';
import { Player, Position } from '../../../src/sim/world/traits';

const DEVICE: Partial<Record<(typeof deviceReviews)[number]['id'], Device>> = {
  'service-device-post': 'post',
  'service-device-portal': 'portal',
  'service-device-arch': 'arch',
  'service-device-gate': 'gate',
  'service-device-plinth': 'plinth',
  'service-device-prism': 'prism',
  'service-device-map': 'map',
  'service-device-map-two': 'mapTwo',
};

test.each(deviceReviews)('$id stands beside its device', (review) => {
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
  const device = DEVICE[review.id];
  const places = device
    ? placesOfDevice(sim, device)
    : review.id === 'service-device-console'
      ? sim.level.stations.filter((s) => s.kind === 'gate')
      : sim.level.props.filter((p) => p.kind === 'table');
  expect(Math.min(...places.map((p) => Math.hypot(p.x - hero.x, p.z - hero.z)))).toBeLessThan(3.2);
  destroySim(sim);
});
