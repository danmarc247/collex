import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { color, positionWorld, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { beforeEach, describe, expect, test } from 'vitest';
import type { Vec3Node } from '../../../src/engine/fx/tsl';
import { usageCount } from '../../../src/engine/libraryRegistry';
import {
  applyProceduralWear,
  COLLEX_SURFACE_PALETTE,
  createBrushedMetalWearNode,
  createOilSlickGrimeNode,
  createProceduralWearNodes,
  createVoronoiCracksNode,
  createWetConcreteWearNode,
  TSL_TEXTURE_PRESETS,
  type TslTexturePresetId,
} from '../../../src/engine/materials/tslTextures';
import { resetUsage } from '../../../src/shared/usage';

const ADAPTER_PATH = resolve(import.meta.dirname, '../../../src/engine/materials/tslTextures.ts');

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

describe('tslTextures adapter', () => {
  beforeEach(() => {
    resetUsage();
  });

  test('exports all named Collex hard-sci-fi presets in TSL_TEXTURE_PRESETS', () => {
    const ids = Object.keys(TSL_TEXTURE_PRESETS) as TslTexturePresetId[];
    expect(ids).toEqual(['wet-concrete-wear', 'brushed-metal-wear', 'oil-slick-grime', 'voronoi-cracks']);

    for (const id of ids) {
      const spec = TSL_TEXTURE_PRESETS[id];
      expect(spec.id).toBe(id);
      expect(spec.label.length).toBeGreaterThan(0);
      expect(spec.description.length).toBeGreaterThan(0);
      expect(spec.generators.length).toBeGreaterThan(0);
      expect(spec.roughnessRange[0]).toBeGreaterThanOrEqual(0.04);
      expect(spec.roughnessRange[1]).toBeLessThanOrEqual(0.98);
      expect(spec.roughnessRange[0]).toBeLessThan(spec.roughnessRange[1]);
    }
  });

  test('every preset builds composable colorNode and roughnessNode and marks library usage', () => {
    const builders = [
      ['wet-concrete-wear', () => createWetConcreteWearNode()],
      ['brushed-metal-wear', () => createBrushedMetalWearNode()],
      ['oil-slick-grime', () => createOilSlickGrimeNode()],
      ['voronoi-cracks', () => createVoronoiCracksNode()],
    ] as const;

    expect(usageCount('tsl-textures')).toBe(0);

    for (const [expectedId, build] of builders) {
      const before = usageCount('tsl-textures');
      const nodes = build();
      expect(usageCount('tsl-textures')).toBe(before + 1);
      expect(nodes.preset).toBe(expectedId);
      expect((nodes.colorNode as unknown as { isNode?: boolean }).isNode).toBe(true);
      expect((nodes.roughnessNode as unknown as { isNode?: boolean }).isNode).toBe(true);

      const mat = new THREE.MeshStandardNodeMaterial();
      const applied = applyProceduralWear(mat, nodes);
      expect(applied).toBe(nodes);
      expect(mat.colorNode).toBe(nodes.colorNode);
      expect(mat.roughnessNode).toBe(nodes.roughnessNode);
      expect(mat.isMeshStandardNodeMaterial).toBe(true);
    }
  });

  test('applyProceduralWear accepts preset IDs and custom world-space / uniform options', () => {
    const uWetness = uniform(0.8);
    const mat = new THREE.MeshStandardNodeMaterial();

    const applied = applyProceduralWear(mat, 'wet-concrete-wear', {
      position: positionWorld as unknown as Vec3Node,
      scale: 1.2,
      seed: 42,
      wetness: uWetness,
      baseColor: new THREE.Color(COLLEX_SURFACE_PALETTE.wetConcrete),
      wearColor: COLLEX_SURFACE_PALETTE.night,
      dryRoughness: 0.9,
      wetRoughness: 0.12,
    });

    expect(applied.preset).toBe('wet-concrete-wear');
    expect(mat.colorNode).toBe(applied.colorNode);
    expect(mat.roughnessNode).toBe(applied.roughnessNode);
    expect(usageCount('tsl-textures')).toBe(1);
  });

  test('supports Vec3Node color overrides and preset-specific parameters', () => {
    const tintNode = color(COLLEX_SURFACE_PALETTE.industrialCyan) as unknown as Vec3Node;

    const metal = createBrushedMetalWearNode({
      corrosionAmount: 0.1,
      iterations: 3,
      baseColor: tintNode,
    });
    const oil = createOilSlickGrimeNode({
      iridescence: 0.9,
      sheenColor: COLLEX_SURFACE_PALETTE.neonMagenta,
    });
    const cracks = createVoronoiCracksNode({
      reticulation: 6,
      crackStrength: 0.4,
      wearColor: COLLEX_SURFACE_PALETTE.ochreOil,
    });
    const viaFactory = createProceduralWearNodes('oil-slick-grime', { seed: 7 });

    for (const nodeSet of [metal, oil, cracks, viaFactory]) {
      expect((nodeSet.colorNode as unknown as { isNode?: boolean }).isNode).toBe(true);
      expect((nodeSet.roughnessNode as unknown as { isNode?: boolean }).isNode).toBe(true);
    }
    expect(usageCount('tsl-textures')).toBe(4);
  });

  test('sanitizes non-finite and out-of-range parameters safely', () => {
    const concrete = createWetConcreteWearNode({
      scale: Number.NaN,
      seed: Number.POSITIVE_INFINITY,
      wetness: Number.NaN,
      grimeDensity: 5,
      dryRoughness: 2,
      wetRoughness: -1,
    });
    const metal = createBrushedMetalWearNode({
      iterations: 999,
      corrosionAmount: -99,
    });

    expect((concrete.colorNode as unknown as { isNode?: boolean }).isNode).toBe(true);
    expect((concrete.roughnessNode as unknown as { isNode?: boolean }).isNode).toBe(true);
    expect((metal.colorNode as unknown as { isNode?: boolean }).isNode).toBe(true);
    expect((metal.roughnessNode as unknown as { isNode?: boolean }).isNode).toBe(true);
  });

  test('uses zero compute-only or legacy WebGL patterns for WebGPU + WebGL 2 parity', () => {
    const src = readFileSync(ADAPTER_PATH, 'utf8');
    expect(src).not.toMatch(/\bWebGLRenderer\b|\bShaderMaterial\b|\bRawShaderMaterial\b|\bonBeforeCompile\b/);
    expect(src).not.toMatch(
      /\bEffectComposer\b|\.compute\s*\(|\bstorage\s*\(|\bworkgroupArray\b|\binstanceIndex\b/,
    );
    expect(src).not.toMatch(/from\s+['"]three['"]/);

    for (const id of Object.keys(TSL_TEXTURE_PRESETS) as TslTexturePresetId[]) {
      const nodes = createProceduralWearNodes(id);
      const colorCtors = collectNodeConstructors(nodes.colorNode);
      const roughCtors = collectNodeConstructors(nodes.roughnessNode);
      for (const ctor of [...colorCtors, ...roughCtors]) {
        expect(ctor).not.toMatch(/Compute|StorageBuffer/i);
      }
    }
  });
});
