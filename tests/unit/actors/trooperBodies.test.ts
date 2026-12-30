/** openspec: art-direction-overhaul, named-enemy-kits. Two roles that the simulation gives one name. */
import { expect, test } from 'vitest';
import { bodyOf, SECTOR_KITS } from '../../../src/game/view/actors/kits/table';
import { sector2ProgressionOps } from '../../../src/sim/sectors/sector2Adapter';
import { sector3ProgressionOps } from '../../../src/sim/sectors/sector3Adapter';

// Scenario: One name, two roles
test.each([
  [2, sector2ProgressionOps.resolveFoundryArchetype('standin'), 'foundry_smelter', 'foundry_hand'],
  [3, sector3ProgressionOps.resolveGalleryArchetype('standin'), 'refractive_sentinel', 'gallery_usher'],
] as const)(
  'Sector %i: the trooper wears its own body under the shared name',
  (sector, name, caster, trooper) => {
    expect(name).toBe(caster);
    expect(bodyOf(name, 'standin')).toBe(trooper);
    expect(bodyOf(name, 'heretic')).toBe(caster);
    expect(SECTOR_KITS[sector].standin).toBe(trooper);
    expect(SECTOR_KITS[sector].heretic).toBe(caster);
  },
);

test('a name that belongs to one role decides alone', () => {
  // Scenario: Sector II archetype decides
  expect(bodyOf('slag_brute', 'standin')).toBe('slag_brute');
  expect(bodyOf('ferrofluid_hound', 'runner')).toBe('ferrofluid_hound');
});
