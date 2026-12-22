/** The loading screen, the atlas and the place title call an outpost by the same name. */
import { describe, expect, test } from 'vitest';
import { transmissionOrigin } from '../../../src/game/hud/conversation';
import { placeName } from '../../../src/game/hud/strings';
import { placeLabel } from '../../../src/game/placeLabel';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { HUB_DEFS } from '../../../src/sim/level/hubs';

const TITLES = [
  'OUTPOST-04 // PROJECTION SANCTUARY',
  'OUTPOST II // SODIUM SANCTUARY',
  'OUTPOST III // OPTIC SANCTUARY',
  'OUTPOST IV // BLEACHED SANCTUARY',
  'OUTPOST V // COLLAPSE SANCTUARY',
];
describe.each(TITLES.map((title, depth) => ({ title, depth })))('$title', ({ title, depth }) => {
  const label = title.split(' // ')[0] as string;

  test('place title, loading screen, atlas and transmissions agree', () => {
    expect(placeName('hub', depth)).toBe(title);
    expect(placeLabel('hub', depth, undefined)).toBe(title);
    expect(TILESETS[HUB_DEFS[depth]?.id as keyof typeof TILESETS].label).toBe(title);
    expect(transmissionOrigin('hub', depth)?.toUpperCase()).toBe(label);
  });
});
