import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import type { SurfaceMaps } from '../../../src/engine/assets/loader';
import type { Vec2Node } from '../../../src/engine/fx';
import {
  createPipeline,
  EFFECT_SHIFT_THRESHOLD,
  LOOK,
  shouldUseEffectPipeline,
} from '../../../src/engine/look';
import {
  createBrushedMetalWearNode,
  createOilSlickGrimeNode,
  createVoronoiCracksNode,
  createWetConcreteWearNode,
  getWearLutTexture,
  WEAR_LUT_SIZE,
} from '../../../src/engine/materials/tslTextures';
import { createFloorMask, getPuddleNoiseLut } from '../../../src/game/view/level/floor/floorMask';
import { createFloorMaterial } from '../../../src/game/view/level/floor/floorMaterial';
import {
  createBarrelFireMaterial,
  createFixtureMaterial,
} from '../../../src/game/view/level/lights/fixtureMaterial';
import { createFixtures } from '../../../src/game/view/level/lights/fixturesView';
import { createGlowDecals } from '../../../src/game/view/level/lights/glowDecals';
import { KeyLight, keyShadowReach, SHADOW_JUMP_M } from '../../../src/game/view/level/lights/keyLight';
import type { PaintLayer } from '../../../src/game/view/level/paint/paintLayer';
import { FLOOR, KEY_LIGHT } from '../../../src/game/view/level/tuning';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { type Level, type LevelLight, Surface, Tile } from '../../../src/sim/level';

function collectTextures(root: unknown): Set<unknown> {
  const seen = new Set<object>();
  const textures = new Set<unknown>();
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    const n = node as {
      isTextureNode?: boolean;
      value?: unknown;
      traverse?: (cb: (child: unknown) => void) => void;
    };
    if (n.isTextureNode && n.value) textures.add(n.value);
    if (typeof n.traverse === 'function') {
      n.traverse((child) => {
        if (!child || typeof child !== 'object' || seen.has(child)) return;
        seen.add(child);
        const c = child as { isTextureNode?: boolean; value?: unknown };
        if (c.isTextureNode && c.value) textures.add(c.value);
      });
    }
  };
  visit(root);
  return textures;
}

function countNoiseCallSites(root: unknown): number {
  const seen = new Set<unknown>();
  let count = 0;
  const visit = (node: unknown) => {
    if (!node || (typeof node !== 'object' && typeof node !== 'function') || seen.has(node)) return;
    seen.add(node);
    const n = node as {
      constructor?: { name?: string };
      shaderNode?: { layout?: { name?: string } };
      traverse?: (cb: (child: unknown) => void) => void;
    };
    const isNoiseOrFn =
      n.constructor?.name === 'FunctionOverloadingNode' || Boolean(n.shaderNode?.layout?.name);
    if (isNoiseOrFn) count++;
    if (typeof n.traverse === 'function') {
      n.traverse((child) => {
        if (!child || (typeof child !== 'object' && typeof child !== 'function') || seen.has(child)) return;
        seen.add(child);
        const c = child as {
          constructor?: { name?: string };
          shaderNode?: { layout?: { name?: string } };
        };
        if (c.constructor?.name === 'FunctionOverloadingNode' || c.shaderNode?.layout?.name) {
          count++;
        }
      });
    }
  };
  visit(root);
  return count;
}

function makeDummyMaps(): SurfaceMaps {
  const mk = () => {
    const t = new THREE.DataTexture(new Uint8Array([96, 128, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
  return { color: mk(), normal: mk(), orm: mk(), tile: 3 };
}

function makeDummyPaint(): PaintLayer {
  const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  tex.needsUpdate = true;
  return { sample: (world: Vec2Node) => texture(tex, world) } as unknown as PaintLayer;
}

function makeFloorLevel(w: number, h: number, surfaceKind: number = Surface.ASPHALT): Level {
  const tiles = new Array<number>(w * h).fill(Tile.FLOOR);
  const surface = new Array<number>(w * h).fill(surfaceKind);
  tiles[0] = Tile.WALL;
  return {
    v: 1,
    theme: 'tenement',
    seed: 7,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props: [],
    lights: [
      {
        kind: 'tube',
        x: 3,
        y: 2.5,
        z: 3,
        color: 0x18e0d0,
        intensity: 1.5,
        radius: 4,
        flicker: 'steady',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [],
    start: { x: 2, z: 2 },
    exit: { x: 4, z: 4 },
  };
}

describe('GPU shader & post-processing performance optimizations', () => {
  test('pre-baked 256x256 RGBA wear LUT is cached, tileable, varied across all 4 channels, and sampled by wear presets', () => {
    const t0 = performance.now();
    const lut = getWearLutTexture();
    const elapsedMs = performance.now() - t0;

    expect(lut).toBe(getWearLutTexture());
    expect(elapsedMs).toBeLessThan(200);
    expect(lut.wrapS).toBe(THREE.RepeatWrapping);
    expect(lut.wrapT).toBe(THREE.RepeatWrapping);
    expect(lut.minFilter).toBe(THREE.LinearFilter);
    expect(lut.magFilter).toBe(THREE.LinearFilter);

    const img = lut.image as { width: number; height: number; data: Uint8Array };
    expect(img.width).toBe(WEAR_LUT_SIZE);
    expect(img.height).toBe(WEAR_LUT_SIZE);
    expect(img.data.length).toBe(WEAR_LUT_SIZE * WEAR_LUT_SIZE * 4);

    // Every channel (R Voronoi, G brushed+rust, B fBM clouds, A micro-grain) has meaningful contrast.
    for (let ch = 0; ch < 4; ch++) {
      let minVal = 255;
      let maxVal = 0;
      for (let i = ch; i < img.data.length; i += 4) {
        const v = img.data[i] ?? 0;
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
      expect(maxVal - minVal, `channel ${ch}`).toBeGreaterThan(120);
    }

    // All three hot wear presets sample the shared 2D LUT directly with zero runtime 3D noise FnNodes,
    // unlike the unbaked oil-slick preset which still invokes tsl-textures Fn graphs.
    expect(countNoiseCallSites(createOilSlickGrimeNode().colorNode)).toBeGreaterThan(0);
    for (const nodes of [
      createVoronoiCracksNode(),
      createBrushedMetalWearNode(),
      createWetConcreteWearNode(),
    ]) {
      const textures = collectTextures(nodes.colorNode);
      expect(textures.has(lut)).toBe(true);
      expect(countNoiseCallSites(nodes.colorNode)).toBe(0);
      expect(countNoiseCallSites(nodes.roughnessNode)).toBe(0);
    }
  });

  test('floorMask bakes static puddle mask into B channel; live floorMaterial & glowDecals skip runtime puddle noise while testMode keeps legacy parity', () => {
    const asphaltLevel = makeFloorLevel(20, 20, Surface.ASPHALT);
    const mask = createFloorMask(asphaltLevel);
    const img = mask.image as { width: number; height: number; data: Uint8Array };

    let floorPixels = 0;
    let puddlePixels = 0;
    let wallNonZeroB = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      const r = img.data[i] ?? 0;
      const b = img.data[i + 2] ?? 0;
      if (r === 255) {
        floorPixels++;
        if (b > 0) puddlePixels++;
      } else if (b !== 0) {
        wallNonZeroB++;
      }
    }
    expect(floorPixels).toBeGreaterThan(100);
    expect(wallNonZeroB).toBe(0);
    // Asphalt wet bias produces a realistic wet puddle fraction across the floor (not all dry, not all flooded).
    expect(puddlePixels / floorPixels).toBeGreaterThan(0.1);
    expect(puddlePixels / floorPixels).toBeLessThan(0.75);

    // Flooded floor tiles bake full puddles (B = 255).
    const floodedLevel = makeFloorLevel(6, 6, Surface.FLOODED);
    const floodedMask = createFloorMask(floodedLevel);
    const fData = (floodedMask.image as { data: Uint8Array }).data;
    let floodedFull = 0;
    for (let i = 0; i < fData.length; i += 4) {
      if ((fData[i] ?? 0) === 255) {
        expect(fData[i + 2]).toBe(255);
        floodedFull++;
      }
    }
    expect(floodedFull).toBeGreaterThan(10);

    // Floor material: live play uses pre-baked puddle LUT / floorMask.B; testMode preserves legacy puddleMask.
    const maps = makeDummyMaps();
    const paint = makeDummyPaint();
    const uniforms = createLevelUniforms();
    const look = FLOOR[Surface.ASPHALT];
    expect(look).toBeDefined();
    if (!look) return;

    const liveFloor = createFloorMaterial({
      maps,
      look,
      paint,
      uniforms,
      detail: false,
      flooded: false,
      testMode: false,
    });
    const testFloor = createFloorMaterial({
      maps,
      look,
      paint,
      uniforms,
      detail: false,
      flooded: false,
      testMode: true,
    });
    const liveFloorWithMask = createFloorMaterial({
      maps,
      look,
      paint,
      uniforms,
      detail: false,
      flooded: false,
      mask,
      level: asphaltLevel,
      testMode: false,
    });
    const puddleLut = getPuddleNoiseLut();
    expect(collectTextures(liveFloor.roughnessNode).has(puddleLut)).toBe(true);
    expect(collectTextures(liveFloorWithMask.roughnessNode).has(mask)).toBe(true);
    expect(countNoiseCallSites(liveFloor.roughnessNode)).toBe(0);
    expect(countNoiseCallSites(liveFloorWithMask.roughnessNode)).toBe(0);
    expect(collectTextures(testFloor.roughnessNode).has(puddleLut)).toBe(false);
    expect(countNoiseCallSites(testFloor.roughnessNode)).toBeGreaterThanOrEqual(4);

    // Glow decals: live play reads floorMask.B (0 runtime noise calls on pool); testMode keeps legacy puddleMask.
    const liveGlow = createGlowDecals(asphaltLevel, mask, uniforms, false, false);
    const testGlow = createGlowDecals(asphaltLevel, mask, uniforms, false, true);
    const livePoolMat = liveGlow.meshes[0]?.material as THREE.MeshBasicNodeMaterial;
    const testPoolMat = testGlow.meshes[0]?.material as THREE.MeshBasicNodeMaterial;
    expect(countNoiseCallSites(livePoolMat.colorNode)).toBe(0);
    expect(countNoiseCallSites(testPoolMat.colorNode)).toBeGreaterThanOrEqual(3);

    liveFloor.dispose();
    liveFloorWithMask.dispose();
    testFloor.dispose();
    liveGlow.dispose();
    testGlow.dispose();
    mask.dispose();
    floodedMask.dispose();
    maps.color.dispose();
    maps.normal.dispose();
    maps.orm.dispose();
  });

  test('splits barrel_fire alpha-cut maskNode out of the shared opaque fixture material for Early-Z', () => {
    const uniforms = createLevelUniforms();
    const opaqueMat = createFixtureMaterial(uniforms);
    const flameMat = createBarrelFireMaterial(uniforms);

    expect(opaqueMat.maskNode).toBeNull();
    expect(opaqueMat.maskShadowNode).toBeNull();
    expect(countNoiseCallSites(opaqueMat.emissiveNode)).toBe(0);

    expect(flameMat.maskNode).not.toBeNull();
    expect(flameMat.maskShadowNode).not.toBeNull();
    expect(countNoiseCallSites(flameMat.maskNode)).toBeGreaterThan(0);

    const makeLight = (kind: LevelLight['kind'], x: number): LevelLight => ({
      kind,
      x,
      y: 2,
      z: 0,
      color: 0xffb347,
      intensity: 1,
      radius: 4,
      flicker: 'steady',
      rot: 0,
    });
    const lights: LevelLight[] = [
      makeLight('tube', 0),
      makeLight('sign', 2),
      makeLight('flood', 4),
      makeLight('crt', 6),
      makeLight('sodium', 8),
      makeLight('emergency', 10),
      makeLight('barrel_fire', 12),
    ];
    const poleMat = new THREE.MeshStandardNodeMaterial();
    const view = createFixtures({ lights }, opaqueMat, poleMat);
    try {
      for (const kind of ['tube', 'sign', 'flood', 'crt', 'sodium', 'emergency'] as const) {
        const mesh = view.meshes.find((m) => m.name === `fixture-${kind}`);
        expect(mesh?.material).toBe(opaqueMat);
      }
      const barrelMesh = view.meshes.find((m) => m.name === 'fixture-barrel_fire');
      expect(barrelMesh).toBeDefined();
      expect(barrelMesh?.material).not.toBe(opaqueMat);
      const barrelMat = barrelMesh?.material as THREE.MeshStandardNodeMaterial;
      expect(barrelMat.name).toBe('fixture-barrel-fire');
      expect(barrelMat.maskNode).not.toBeNull();
      expect(barrelMat.maskShadowNode).not.toBeNull();
    } finally {
      view.dispose();
      opaqueMat.dispose();
      flameMat.dispose();
      poleMat.dispose();
    }
  });

  test('look.ts gates sub-pixel shifts on restPipeline and runs grade.apply once in inline rgbShift', () => {
    expect(EFFECT_SHIFT_THRESHOLD).toBe(0.0005);
    expect(shouldUseEffectPipeline(0, 0, 0)).toBe(false);
    // 0.008 recon/tension shift -> uShift = 0.000096 (0.12 px) stays on restPipeline.
    expect(shouldUseEffectPipeline(0.008 * 0.012, 0, 0)).toBe(false);
    expect(shouldUseEffectPipeline(0.0005, 0, 0)).toBe(false);
    // Visible hit/friction shift enters effectPipeline.
    expect(shouldUseEffectPipeline(0.0006, 0, 0)).toBe(true);
    expect(shouldUseEffectPipeline(0, 0.05, 0)).toBe(true);
    expect(shouldUseEffectPipeline(0, 0, 0.1)).toBe(true);

    // Verify inline rgbShift applies grade.apply once after combining RGB, not inside sampleOutAt.
    const lookSrc = readFileSync(resolve(process.cwd(), 'src/engine/look.ts'), 'utf8');
    const inlineBlock = lookSrc.slice(
      lookSrc.indexOf('if (!quality.ao && !quality.dof && !quality.flares)'),
      lookSrc.indexOf('const shiftedNode = rgbShift(out, uShift, 0.6);'),
    );
    const sampleOutBlock = inlineBlock.slice(
      inlineBlock.indexOf('const sampleOutAt ='),
      inlineBlock.indexOf('shifted = v4('),
    );
    expect(sampleOutBlock).not.toContain('grade.apply(');
    expect(inlineBlock.match(/grade\.apply\(/g)).toHaveLength(1);

    // Verify pipeline switches between restPipeline and effectPipeline at EFFECT_SHIFT_THRESHOLD.
    const mockRenderer = {
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: LOOK.exposure,
      outputColorSpace: THREE.SRGBColorSpace,
      domElement: { style: { opacity: '' } },
      backend: { isWebGLBackend: true },
      render: vi.fn(),
    } as unknown as THREE.WebGPURenderer;
    const renderSpy = vi.spyOn(THREE.RenderPipeline.prototype, 'render').mockImplementation(() => {});
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
    const pipe = createPipeline(mockRenderer, scene, camera, { bloom: false, testMode: false });
    try {
      pipe.controls.shift = 0;
      pipe.render();
      const restInst = renderSpy.mock.contexts[0];

      // Sub-pixel shift (0.02 * 0.012 = 0.00024 <= 0.0005) stays on restPipeline.
      pipe.controls.shift = 0.02;
      pipe.render();
      expect(renderSpy.mock.contexts[1]).toBe(restInst);

      // Visible hit shift (0.2 * 0.012 = 0.0024 > 0.0005) switches to effectPipeline.
      pipe.controls.shift = 0.2;
      pipe.render();
      expect(renderSpy.mock.contexts[2]).not.toBe(restInst);
    } finally {
      pipe.dispose();
      renderSpy.mockRestore();
    }
  });

  test('KeyLight tightens live halfSize to 24 (preserving 36 in testMode) and paces walking shadow cadence', () => {
    expect(KEY_LIGHT.halfSize).toBe(24);
    expect(KEY_LIGHT.testHalfSize).toBe(36);
    expect(keyShadowReach(false)).toBeLessThan(keyShadowReach(true));

    const parent = new THREE.Group();
    const testKey = new KeyLight(parent, 1024, undefined, { testMode: true });
    expect(testKey.sun.shadow.camera.right).toBe(36);
    expect(testKey.sun.shadow.camera.left).toBe(-36);
    testKey.dispose();

    // Live combat walking at 6 m/s (0.1 m per 60 Hz frame) paces at 30 Hz instead of firing every frame.
    const combatKey = new KeyLight(parent, 1024, undefined, { testMode: false, inHub: false });
    expect(combatKey.sun.shadow.camera.right).toBe(24);
    expect(combatKey.sun.shadow.camera.left).toBe(-24);
    combatKey.follow(0, 0, 1 / 60, false);
    combatKey.sun.shadow.needsUpdate = false;
    const combatWalk: boolean[] = [];
    for (let i = 1; i <= 6; i++) {
      combatKey.follow(i * 0.1, 0, 1 / 60, false);
      combatWalk.push(combatKey.sun.shadow.needsUpdate);
      combatKey.sun.shadow.needsUpdate = false;
    }
    expect(combatWalk).toEqual([false, true, false, true, false, true]);

    // Teleport >= SHADOW_JUMP_M updates immediately regardless of dt.
    combatKey.follow(0.6 + SHADOW_JUMP_M + 0.5, 0, 0.001, false);
    expect(combatKey.sun.shadow.needsUpdate).toBe(true);
    combatKey.dispose();

    // Live hub walking at 6 m/s paces at 15 Hz (every 4th frame at 60 Hz).
    const hubKey = new KeyLight(parent, 1024, undefined, { testMode: false, inHub: true });
    hubKey.follow(0, 0, 1 / 60, true);
    hubKey.sun.shadow.needsUpdate = false;
    const hubWalk: boolean[] = [];
    for (let i = 1; i <= 8; i++) {
      hubKey.follow(i * 0.1, 0, 1 / 60, true);
      hubWalk.push(hubKey.sun.shadow.needsUpdate);
      hubKey.sun.shadow.needsUpdate = false;
    }
    expect(hubWalk).toEqual([false, false, false, true, false, false, false, true]);
    hubKey.dispose();
  });

  test('decay.css eliminates full-viewport mix-blend-mode while preserving scanline classes', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/game/hud/styles/decay.css'), 'utf8');
    expect(css).not.toContain('mix-blend-mode');
    expect(css).toContain('.decay-fx');
    expect(css).toContain('.decay-fx.decay-on');
    expect(css).toContain('.decay-fx.decay-jitter');
  });
});
