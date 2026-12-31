import { expect, test, vi } from 'vitest';
import { createAssetResidencyTracker } from '../../../src/engine/assets/memoryBudget';

const MB = 1024 * 1024;

/** A tracker whose `use()` loads an asset the first time and touches it later, as the loader does. */
function setup() {
  const tracker = createAssetResidencyTracker('low');
  const released: string[] = [];
  const use = (key: string, scope: 'core' | 'sector-1' = 'sector-1') => {
    if (tracker.touch(key)) return false;
    const dispose = vi.fn(() => void released.push(key));
    tracker.register({ key, kind: 'surface', scope, estimatedBytes: MB, dispose });
    return true;
  };
  const visit = (place: string, ...keys: string[]) => {
    tracker.enterPlace(place);
    const loaded = keys.filter((key) => use(key));
    const result = tracker.evictOldPlaces();
    return { loaded, result };
  };
  return { tracker, released, use, visit };
}

test('a third place releases what only the first one used, and nothing it shares', () => {
  const { released, visit } = setup();
  visit('outpost', 'plaster', 'brick');
  visit('zone-a', 'asphalt');
  expect(released).toEqual([]);
  const { loaded, result } = visit('zone-b', 'brick', 'tiles');
  expect(loaded).toEqual(['tiles']);
  expect(released).toEqual(['plaster']);
  expect(result).toEqual({ evictedCount: 1, freedBytes: MB });
});

test('returning to the Outpost right away loads nothing again', () => {
  const { released, visit } = setup();
  visit('outpost', 'plaster');
  for (let trip = 0; trip < 3; trip++) {
    visit('zone-a', 'asphalt');
    expect(visit('outpost', 'plaster').loaded).toEqual([]);
  }
  expect(released).toEqual([]);
});

test('another floor of the same place does not count as a new place', () => {
  const { released, visit } = setup();
  visit('outpost', 'plaster');
  visit('zone-a', 'asphalt');
  visit('zone-a', 'asphalt');
  visit('zone-a', 'asphalt');
  expect(released).toEqual([]);
  expect(visit('outpost', 'plaster').loaded).toEqual([]);
});

test('core assets stay however long ago they were used', () => {
  const { released, use, visit } = setup();
  visit('outpost');
  use('hero', 'core');
  for (const place of ['zone-a', 'zone-b', 'zone-c']) visit(place);
  expect(released).toEqual([]);
});

test('the sector hub survives all three zones and gives up its slot to the next hub', () => {
  const { visit, tracker } = setup();
  visit('hub_foundry', 'desk', 'shared');
  visit('sodium_lightbox', 'lamp', 'shared');
  visit('ferrofluid_forge', 'vat');
  visit('amber_dew', 'resin');
  expect(tracker.has('lamp')).toBe(true);
  expect(visit('hub_foundry', 'desk', 'shared').loaded).toEqual([]);
  visit('hub_gallery', 'plinth', 'shared');
  expect(tracker.has('lamp')).toBe(false);
  visit('bloom_gallery', 'flower');
  visit('triptych_monolith', 'frame');
  expect(tracker.has('desk')).toBe(false);
  expect(visit('hub_gallery', 'plinth', 'shared').loaded).toEqual([]);
});

test('under pressure obsolete zone data goes before the current sector hub', () => {
  const { tracker, visit } = setup();
  visit('hub_collapse', 'mast');
  visit('splintered_web', 'thread');
  tracker.register({
    key: 'large',
    kind: 'surface',
    scope: 'sector-1',
    estimatedBytes: 255 * MB,
    dispose: vi.fn(),
  });
  tracker.enforceBudget('sector-1');
  expect(tracker.has('mast')).toBe(true);
});
