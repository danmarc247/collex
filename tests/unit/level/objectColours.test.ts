/** Every shipped piece of furniture and every landmark, in every Zone in which the game draws it. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { chromaOf, lightnessOf } from '../../../src/game/view/level/harmony/colour';
import { harmonise, SIGNAL } from '../../../src/game/view/level/harmony/finishes';
import { ZONE_PALETTES } from '../../../src/game/view/level/harmony/zonePalettes';
import { TILESET_IDS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { objectUses, readColours } from '../fixtures/objectColours';
import { readFinishes } from '../fixtures/propFiles';

/** Rounding in the files. */
const SLACK = 0.01;
/** Share of a surface that may carry the painted accent of its Zone. */
const PAINTED = 0.07;

const strength = (hex: number) => chromaOf(new THREE.Color(hex));
/** Strongest colour of the bare material of a Zone, and of anything on its objects. */
function limitsOf(id: TilesetId) {
  const { base, second, metal, ink, accent } = ZONE_PALETTES[id];
  const material = Math.max(...[base, second, metal, ink].map(strength));
  return {
    material: material + SLACK,
    any: Math.max(material, strength(accent)) + SLACK,
    lightest: Math.max(...[base, second, metal].map((hex) => lightnessOf(new THREE.Color(hex)))) + SLACK,
  };
}

const uses = [...objectUses()].filter(([, where]) => where.length > 0);
const files = new Map(
  await Promise.all(uses.map(async ([file]) => [file, await readFinishes(file)] as const)),
);

describe('colours of objects', () => {
  test('every Zone draws a file for each of its object kinds', () => {
    const drawn = uses.flatMap(([, where]) => where);
    const kinds = [
      'crate',
      'barrel',
      'barrel_red',
      'dumpster',
      'ac_unit',
      'terminal',
      'floodlight_stand',
      'rubble',
    ];
    for (const id of TILESET_IDS)
      expect(new Set(drawn.filter(({ zone }) => zone === id).map(({ kind }) => kind)), id).toEqual(
        new Set([...kinds, 'landmark']),
      );
  });

  // Scenario: Saturation of an object
  test.each(uses)('%s stays within the palette of each of its Zones', (file, where) => {
    for (const { zone, role } of where) {
      const limit = limitsOf(zone);
      const worn = harmonise(files.get(file) as THREE.BufferGeometry, ZONE_PALETTES[zone], role);
      const material = readColours(worn, limit.material);
      expect(material.lightness, zone).toBeLessThan(limit.lightest);
      // The warning red marks what explodes, and nothing else.
      if (role === 'explosive') {
        expect(material.loudest, zone).toBeLessThan(strength(SIGNAL.explosive) + SLACK);
        continue;
      }
      expect(material.chroma, zone).toBeLessThan(limit.material);
      expect(material.loudShare, zone).toBeLessThan(PAINTED);
      expect(readColours(worn, limit.any).loudShare, zone).toBe(0);
    }
  });
});
