import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import { SECTORS, TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import type { PropKind } from '../../../src/sim/level/schema';

const PROPS_DIR = resolve(import.meta.dirname, '../../../public/assets/props');

const EXPECTED_KINDS: readonly PropKind[] = [
  'crate',
  'barrel',
  'barrel_red',
  'dumpster',
  'ac_unit',
  'terminal',
  'floodlight_stand',
  'rubble',
];

describe('propSpecsFor', () => {
  // Scenario: Props per tileset
  test('Every tileset returns all 8 prop kinds backed by existing ph_*.glb files', () => {
    expect(TILESET_IDS).toHaveLength(21);
    for (const id of TILESET_IDS) {
      const specs = propSpecsFor(TILESETS[id]);
      const kinds = specs.map(([kind]) => kind);
      expect(kinds, `${id} prop kinds`).toHaveLength(EXPECTED_KINDS.length);
      expect(new Set(kinds), `${id} unique prop kinds`).toEqual(new Set(EXPECTED_KINDS));

      for (const [kind, modelName, height, tint] of specs) {
        expect(
          modelName.startsWith('ph_') || modelName.startsWith('grit_'),
          `${id}.${kind} model ${modelName}`,
        ).toBe(true);
        const glbPath = join(PROPS_DIR, `${modelName}.glb`);
        expect(existsSync(glbPath), `${id}.${kind} missing ${glbPath}`).toBe(true);
        expect(Number.isFinite(height) && height > 0, `${id}.${kind} height`).toBe(true);
        expect(Number.isInteger(tint) && tint >= 0 && tint <= 0xffffff, `${id}.${kind} tint`).toBe(true);
      }
    }
  });

  test('All Sector hubs, zones, and finale use varied Poly Haven prop sets', () => {
    const setsBySignature = new Set<string>();
    for (const group of SECTORS) {
      const groupIds = [group.hub, ...group.zones, ...(group.finale ? [group.finale] : [])];
      for (const id of groupIds) {
        const specs = propSpecsFor(TILESETS[id]);
        setsBySignature.add(specs.map(([k, m]) => `${k}:${m}`).join('|'));
      }
    }
    expect(setsBySignature.size).toBe(TILESET_IDS.length);
  });
});
