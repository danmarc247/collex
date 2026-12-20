import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import type { SurfaceMaps } from '../../../src/engine/assets/loader';
import type { Vec2Node } from '../../../src/engine/fx/tsl';
import {
  createFloorMaterial,
  DRY_FLOOR_MIN_ROUGHNESS,
  FLOOR_ENV_MAP_INTENSITY,
  PUDDLE_MIN_ROUGHNESS,
} from '../../../src/game/view/level/floor/floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { Surface } from '../../../src/sim/level/schema';

const FLOOR_MATERIAL_PATH = resolve(
  import.meta.dirname,
  '../../../src/game/view/level/floor/floorMaterial.ts',
);

function makeDummyMaps(tile = 3): SurfaceMaps {
  const color = new THREE.DataTexture(new Uint8Array([42, 46, 52, 255]), 1, 1);
  const normal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  const orm = new THREE.DataTexture(new Uint8Array([255, 180, 20, 255]), 1, 1);
  color.needsUpdate = true;
  normal.needsUpdate = true;
  orm.needsUpdate = true;
  return { color, normal, orm, tile };
}

function makeDummyPaint(): PaintLayer {
  const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  tex.needsUpdate = true;
  return {
    sample: (world: Vec2Node) => texture(tex, world),
  } as unknown as PaintLayer;
}

describe('floorMaterial roughness floors & specular blowout guard', () => {
  test('exports wet-noir puddle and dry floor roughness floors above blowout thresholds', () => {
    expect(PUDDLE_MIN_ROUGHNESS).toBeGreaterThanOrEqual(0.22);
    expect(PUDDLE_MIN_ROUGHNESS).toBeGreaterThanOrEqual(0.24);
    expect(PUDDLE_MIN_ROUGHNESS).toBeLessThanOrEqual(0.28);

    expect(DRY_FLOOR_MIN_ROUGHNESS).toBeGreaterThanOrEqual(0.55);
    expect(DRY_FLOOR_MIN_ROUGHNESS).toBeGreaterThan(PUDDLE_MIN_ROUGHNESS);
    expect(DRY_FLOOR_MIN_ROUGHNESS).toBeLessThan(1);

    expect(FLOOR_ENV_MAP_INTENSITY).toBeGreaterThan(0);
    expect(FLOOR_ENV_MAP_INTENSITY).toBeLessThanOrEqual(0.85);
  });

  test('removes mirror-like 0.04 roughness clamps and stays strictly three/webgpu + three/tsl', () => {
    const src = readFileSync(FLOOR_MATERIAL_PATH, 'utf8');
    expect(src).not.toMatch(/\.clamp\(\s*0\.04\b/);
    expect(src).not.toMatch(/\.clamp\(\s*0\.08\b/);
    expect(src).toContain('PUDDLE_MIN_ROUGHNESS');
    expect(src).toContain('DRY_FLOOR_MIN_ROUGHNESS');
    expect(src).not.toMatch(
      /\bWebGLRenderer\b|\bShaderMaterial\b|\bRawShaderMaterial\b|\bonBeforeCompile\b|\bEffectComposer\b/,
    );
    expect(src).not.toMatch(/from\s+['"]three['"]/);
  });

  test('constructs floor materials cleanly across dry, flooded, detail, and tileset variants', () => {
    const maps = makeDummyMaps();
    const paint = makeDummyPaint();
    const uniforms = createLevelUniforms();

    const cases: Array<{
      surfaceKind: number;
      flooded: boolean;
      detail: boolean;
      tilesetId?: TilesetId;
    }> = [
      { surfaceKind: Surface.CONCRETE, flooded: false, detail: false },
      { surfaceKind: Surface.ASPHALT, flooded: false, detail: true },
      { surfaceKind: Surface.FLOODED, flooded: true, detail: true },
      { surfaceKind: Surface.CONCRETE, flooded: false, detail: true, tilesetId: 'corroded_noir' },
      { surfaceKind: Surface.GRATE, flooded: false, detail: true, tilesetId: 'corroded_noir' },
      { surfaceKind: Surface.FLOODED, flooded: true, detail: false, tilesetId: 'subdeck_media' },
      { surfaceKind: Surface.CONCRETE, flooded: false, detail: true, tilesetId: 'hub_bleach' },
    ];

    for (const c of cases) {
      const look = FLOOR[c.surfaceKind];
      expect(look).toBeDefined();
      if (!look) continue;

      const ts = c.tilesetId ? TILESETS[c.tilesetId] : undefined;
      const surfaceLook = c.tilesetId ? TILESET_FLOOR[c.tilesetId] : undefined;
      const mat = createFloorMaterial({
        maps,
        look,
        paint,
        uniforms,
        detail: c.detail,
        flooded: c.flooded,
        surfaceKind: c.surfaceKind,
        ...(ts ? { tileset: ts } : {}),
        ...(surfaceLook ? { surface: { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) } } : {}),
      });

      expect(mat.isMeshStandardNodeMaterial).toBe(true);
      expect(mat.envMapIntensity).toBeGreaterThan(0);
      expect(mat.envMapIntensity).toBeLessThanOrEqual(0.85);
      expect((mat.colorNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.roughnessNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.normalNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.metalnessNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.aoNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.emissiveNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      mat.dispose();
    }
  });
});
