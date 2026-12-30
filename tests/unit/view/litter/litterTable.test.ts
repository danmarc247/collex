/** Spec ground-litter: what lies about in each Zone, how large and how dark it is. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { chromaOf } from '../../../../src/game/view/level/harmony/colour';
import { LITTER_HEIGHT } from '../../../../src/game/view/level/litter';
import { LITTER, PART_HABITS, partsOf } from '../../../../src/game/view/level/litter/litterTable.data';
import { buildPart, partSize } from '../../../../src/game/view/level/litter/parts';
import { SIZE } from '../../../../src/game/view/level/litter/placeLitter';
import { SECTORS } from '../../../../src/shared/tilesets';
import { TIER_COLORS } from '../../../../src/sim/items';

const zones = SECTORS.flatMap((s) => [...s.zones, ...(s.finale ? [s.finale] : [])]);
const luminance = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const palestDrop = Math.min(
  ...Object.values(TIER_COLORS)
    .map((hex) => chromaOf(new THREE.Color(hex)))
    .filter((c) => c > 0.05),
);
const darkestDrop = Math.min(...Object.values(TIER_COLORS).map((hex) => luminance(new THREE.Color(hex))));

// Scenario: Every Zone has its own litter
test('each of the 16 Zones has two to four kinds, and no two Zones of a Sector have the same set', () => {
  expect(Object.keys(LITTER).sort()).toEqual([...zones].sort());
  expect(zones).toHaveLength(16);
  for (const sector of SECTORS) {
    const sets = [...sector.zones, ...(sector.finale ? [sector.finale] : [])].map((id) => {
      const kinds = partsOf(LITTER[id as keyof typeof LITTER]).map(([part]) => part);
      expect(kinds.length, id).toBeGreaterThanOrEqual(2);
      expect(kinds.length, id).toBeLessThanOrEqual(4);
      return kinds.sort().join('+');
    });
    expect(new Set(sets).size, sector.name).toBe(sets.length);
  }
});

test('every modelled part lies in some Zone', () => {
  const used = new Set(Object.values(LITTER).flatMap((row) => partsOf(row).map(([part]) => part)));
  expect([...used].sort()).toEqual(Object.keys(PART_HABITS).sort());
});

describe.each(Object.entries(LITTER))('%s', (_, row) => {
  test.each(partsOf(row))('%s is small, flat and darker than any drop', (part, paint) => {
    const size = partSize(part);
    expect(size.triangles).toBeGreaterThanOrEqual(24);
    expect(size.triangles).toBeLessThanOrEqual(120);
    expect(LITTER_HEIGHT + size.height * SIZE[1]).toBeLessThan(0.12);
    const geometry = buildPart(part, paint);
    const colour = geometry.getAttribute('color');
    let brightest = 0;
    for (let i = 0; i < colour.count; i++)
      brightest = Math.max(
        brightest,
        luminance(new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i))),
      );
    // The lightest piece of a kind is 1.08 times its paint.
    expect(brightest * 1.08).toBeLessThan(darkestDrop * 0.8);
    for (const hex of paint) expect(chromaOf(new THREE.Color(hex))).toBeLessThan(palestDrop / 2);
    geometry.dispose();
  });
});
