import { expect, test } from 'vitest';
import { nextPlaces, type PlaceNow } from '../../../src/game/nextPlaces';

const now = (place: PlaceNow['place'], cleared: string[] = [], more: Partial<PlaceNow> = {}): PlaceNow => ({
  place,
  onTitle: false,
  hasProgress: true,
  clearedZones: new Set(cleared),
  ...more,
});

// Scenario: Next place is chosen
test.each([
  [
    'title, new character',
    now('projection_sanctuary', [], { onTitle: true, hasProgress: false }),
    ['corroded_noir', 'projection_sanctuary'],
  ],
  ['title, character with progress', now('hub_foundry', [], { onTitle: true }), ['hub_foundry']],
  ['outpost, nothing cleared', now('projection_sanctuary'), ['corroded_noir']],
  ['outpost, first Zone cleared', now('projection_sanctuary', ['corroded_noir']), ['subdeck_media']],
  [
    'outpost, Sector cleared',
    now('projection_sanctuary', ['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
    ['hub_foundry'],
  ],
  [
    'last outpost, Sector cleared',
    now('hub_collapse', ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex']),
    ['wet_room_finale'],
  ],
  ['Zone', now('ferrofluid_forge'), ['hub_foundry']],
  ['finale', now('wet_room_finale'), ['hub_collapse']],
] as const)('Next place is chosen: %s', (_name, place, expected) => {
  expect(nextPlaces(place)).toEqual(expected);
});
