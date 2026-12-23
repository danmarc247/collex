import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, test } from 'vitest';
import type { SurfaceMaps } from '../../../src/engine/assets/loader';
import type { Vec2Node } from '../../../src/engine/fx/tsl';
import { usageCount } from '../../../src/engine/libraryRegistry';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import { floorMeanColor, TILESET_FLOOR } from '../../../src/game/view/level/floor/floorSurfaces';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { TILESETS, type TilesetId } from '../../../src/game/view/level/tilesets';
import { FLOOR } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { createWallMaterial } from '../../../src/game/view/level/walls/wallMaterial';
import { resetUsage } from '../../../src/shared/usage';
import { Surface } from '../../../src/sim/level/schema';

const FLOOR_MATERIAL_PATH = resolve(
  import.meta.dirname,
  '../../../src/game/view/level/floor/floorMaterial.ts',
);
const WALL_MATERIAL_PATH = resolve(import.meta.dirname, '../../../src/game/view/level/walls/wallMaterial.ts');

const SECTOR1_TILESETS: readonly TilesetId[] = [
  'projection_sanctuary',
  'corroded_noir',
  'subdeck_media',
  'cyanotype_vault',
];

const WHITE_MODE_TILESETS: readonly TilesetId[] = [
  'hub_bleach',
  'white_void',
  'schematic_vellum',
  'frost_monolith',
];

function makeDummyMaps(tile = 3): SurfaceMaps {
  const color = new THREE.DataTexture(new Uint8Array([40, 44, 48, 255]), 1, 1);
  const normal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  const orm = new THREE.DataTexture(new Uint8Array([255, 200, 30, 255]), 1, 1);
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

function collectNodeConstructors(root: unknown): string[] {
  const seen = new Set<object>();
  const names: string[] = [];
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    const maybe = node as {
      isNode?: boolean;
      constructor?: { name?: string };
      traverse?: (cb: (child: unknown) => void) => void;
    };
    if (maybe.isNode && maybe.constructor?.name) {
      names.push(maybe.constructor.name);
    }
    if (typeof maybe.traverse === 'function') {
      maybe.traverse((child) => {
        if (child && typeof child === 'object' && !seen.has(child)) {
          seen.add(child);
          const c = child as { isNode?: boolean; constructor?: { name?: string } };
          if (c.isNode && c.constructor?.name) {
            names.push(c.constructor.name);
          }
        }
      });
    }
  };
  visit(root);
  return names;
}

describe('Sector 1 procedural tsl-textures wear integration', () => {
  beforeEach(() => {
    resetUsage();
  });

  test('fires markUsed("tsl-textures") for Sector 1 floor materials when detail is enabled', () => {
    const maps = makeDummyMaps();
    const paint = makeDummyPaint();
    const uniforms = createLevelUniforms();
    const look = FLOOR[Surface.CONCRETE];
    expect(look).toBeDefined();
    if (!look) return;

    expect(usageCount('tsl-textures')).toBe(0);

    for (const id of SECTOR1_TILESETS) {
      const ts = TILESETS[id];
      const surfaceLook = TILESET_FLOOR[id];
      const before = usageCount('tsl-textures');
      const mat = createFloorMaterial({
        maps,
        look,
        paint,
        uniforms,
        detail: true,
        flooded: false,
        surfaceKind: Surface.CONCRETE,
        tileset: ts,
        surface: { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) },
      });
      expect(usageCount('tsl-textures')).toBe(before + 1);
      expect(mat.isMeshStandardNodeMaterial).toBe(true);
      expect((mat.colorNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.roughnessNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      mat.dispose();
    }
  });

  test('fires markUsed("tsl-textures") for Sector 1 wall materials when detail is enabled', () => {
    const maps = makeDummyMaps();
    const uniforms = createLevelUniforms();

    expect(usageCount('tsl-textures')).toBe(0);

    for (const id of SECTOR1_TILESETS) {
      const ts = TILESETS[id];
      const before = usageCount('tsl-textures');
      const mat = createWallMaterial(maps, uniforms, true, ts);
      expect(usageCount('tsl-textures')).toBe(before + 1);
      expect(mat.isMeshStandardNodeMaterial).toBe(true);
      expect((mat.colorNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.roughnessNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      expect((mat.outputNode as unknown as { isNode?: boolean })?.isNode).toBe(true);
      mat.dispose();
    }
  });

  test('skips procedural wear when detail is false or whiteMode is active', () => {
    const maps = makeDummyMaps();
    const paint = makeDummyPaint();
    const uniforms = createLevelUniforms();
    const look = FLOOR[Surface.CONCRETE];
    expect(look).toBeDefined();
    if (!look) return;

    for (const id of SECTOR1_TILESETS) {
      const ts = TILESETS[id];
      const surfaceLook = TILESET_FLOOR[id];
      const floorMat = createFloorMaterial({
        maps,
        look,
        paint,
        uniforms,
        detail: false,
        flooded: false,
        tileset: ts,
        surface: { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) },
      });
      const wallMat = createWallMaterial(maps, uniforms, false, ts);
      floorMat.dispose();
      wallMat.dispose();
    }

    for (const id of WHITE_MODE_TILESETS) {
      const ts = TILESETS[id];
      const surfaceLook = TILESET_FLOOR[id];
      const floorMat = createFloorMaterial({
        maps,
        look,
        paint,
        uniforms,
        detail: true,
        flooded: false,
        tileset: ts,
        surface: { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) },
      });
      const wallMat = createWallMaterial(maps, uniforms, true, ts);
      floorMat.dispose();
      wallMat.dispose();
    }

    expect(usageCount('tsl-textures')).toBe(0);
  });

  test('keeps WebGPU + WebGL 2 parity and routes only through the tslTextures adapter', () => {
    const floorSrc = readFileSync(FLOOR_MATERIAL_PATH, 'utf8');
    const wallSrc = readFileSync(WALL_MATERIAL_PATH, 'utf8');

    for (const src of [floorSrc, wallSrc]) {
      expect(src).toContain('engine/materials/tslTextures');
      expect(src).not.toMatch(/from\s+['"]tsl-textures['"]/);
      expect(src).not.toMatch(
        /\bWebGLRenderer\b|\bShaderMaterial\b|\bRawShaderMaterial\b|\bonBeforeCompile\b/,
      );
      expect(src).not.toMatch(/\bEffectComposer\b|\.compute\s*\(|\bstorage\s*\(/);
      expect(src).not.toMatch(/from\s+['"]three['"]/);
    }

    const maps = makeDummyMaps();
    const paint = makeDummyPaint();
    const uniforms = createLevelUniforms();
    const look = FLOOR[Surface.CONCRETE];
    if (!look) return;

    for (const id of ['corroded_noir', 'subdeck_media'] as const) {
      const ts = TILESETS[id];
      const surfaceLook = TILESET_FLOOR[id];
      const floorMat = createFloorMaterial({
        maps,
        look,
        paint,
        uniforms,
        detail: true,
        flooded: false,
        tileset: ts,
        surface: { look: surfaceLook, mean: floorMeanColor(surfaceLook.set) },
      });
      const wallMat = createWallMaterial(maps, uniforms, true, ts);

      for (const node of [
        floorMat.colorNode,
        floorMat.roughnessNode,
        wallMat.colorNode,
        wallMat.roughnessNode,
      ]) {
        for (const ctor of collectNodeConstructors(node)) {
          expect(ctor).not.toMatch(/Compute|StorageBuffer/i);
        }
      }

      floorMat.dispose();
      wallMat.dispose();
    }
  });
});
