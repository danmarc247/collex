/** Flooded slabs of Corroded Noir (change asset-renewal): broken plates instead of one closed mirror. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import { getWearAtlas } from '../../../src/game/view/level/harmony/wearAtlas';
import { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESET_IDS, TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { Surface } from '../../../src/sim/level/schema';

const pixel = () => new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);

function slab(id: TilesetId, flooded: boolean, detail = true) {
  const kind = flooded ? Surface.FLOODED : Surface.CONCRETE;
  const look = FLOOR[kind];
  if (!look) throw Error('floor look missing');
  const paint = new PaintLayer(8, 8, 'low');
  const material = createFloorMaterial({
    maps: { color: pixel(), normal: pixel(), orm: pixel(), tile: 3 },
    look,
    paint,
    uniforms: createLevelUniforms(),
    detail,
    flooded,
    surfaceKind: kind,
    tileset: TILESETS[id],
    surface: { look: TILESET_FLOOR[id], mean: floorMeanColor(TILESET_FLOOR[id].set) },
    testMode: false,
  });
  paint.dispose();
  return material;
}

/** How often the wear picture is read for the roughness of a slab. */
function wearReads(material: THREE.MeshStandardNodeMaterial): number {
  const seen = new Set<object>();
  let reads = 0;
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    const n = node as { isTextureNode?: boolean; value?: unknown; getChildren?: () => Iterable<unknown> };
    if (n.isTextureNode && n.value === getWearAtlas()) reads++;
    for (const child of n.getChildren?.() ?? []) visit(child);
  };
  visit(material.roughnessNode);
  return reads;
}

describe('Broken plates', () => {
  // Scenario: Flooded slab beside a dry one
  test('only Corroded Noir breaks its flooded slabs', () => {
    expect(TILESET_IDS.filter((id) => TILESET_FLOOR[id].brokenFlood)).toEqual(['corroded_noir']);
    expect(wearReads(slab('corroded_noir', true))).toBeGreaterThan(wearReads(slab('subdeck_media', true)));
  });

  test('the lower tiers read no picture for it', () => {
    expect(wearReads(slab('corroded_noir', true, false))).toBe(0);
  });
});
