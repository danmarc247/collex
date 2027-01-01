/**
 * Verification tests for GPU bandwidth, VAT dead-code cleanup, wall LUT shader optimization,
 * and static level matrix freeze hygiene.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { SurfaceMaps } from '../../../src/engine/assets/loader';
import { createFinishes } from '../../../src/game/view/actors/enemyMesh';
import { JointedBatch } from '../../../src/game/view/actors/jointedBatch';
import * as vatCrowdModule from '../../../src/game/view/actors/vatCrowd';
import { getPuddleNoiseLut } from '../../../src/game/view/level/floor/floorMask';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { createWallMaterial } from '../../../src/game/view/level/walls/wallMaterial';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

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
    if (n.constructor?.name === 'FunctionOverloadingNode' || n.shaderNode?.layout?.name) count++;
    if (typeof n.traverse === 'function') {
      n.traverse((child) => {
        if (!child || (typeof child !== 'object' && typeof child !== 'function') || seen.has(child)) return;
        seen.add(child);
        const c = child as {
          constructor?: { name?: string };
          shaderNode?: { layout?: { name?: string } };
        };
        if (c.constructor?.name === 'FunctionOverloadingNode' || c.shaderNode?.layout?.name) count++;
      });
    }
  };
  visit(root);
  return count;
}

function makeDummyMaps(withEmissive = false): SurfaceMaps {
  const mk = () => {
    const t = new THREE.DataTexture(new Uint8Array([96, 128, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
  return withEmissive
    ? { color: mk(), normal: mk(), orm: mk(), emissive: mk(), tile: 3 }
    : { color: mk(), normal: mk(), orm: mk(), tile: 3 };
}

function disposeMaps(maps: SurfaceMaps): void {
  maps.color.dispose();
  maps.normal.dispose();
  maps.orm.dispose();
  maps.emissive?.dispose();
}

function rowDataSlice(batch: JointedBatch, row: number): Float32Array {
  const data = batch.tableTexture.image.data as Float32Array;
  const rowFloats = batch.tableTexture.image.width * 4;
  return data.subarray(row * rowFloats, (row + 1) * rowFloats);
}

describe('VAT baking dead-code cleanup', () => {
  test('vatBaker.ts is deleted and vatCrowd.ts exports only live JointPoseCache', () => {
    const vatBakerPath = resolve(process.cwd(), 'src/game/view/actors/vatBaker.ts');
    expect(existsSync(vatBakerPath)).toBe(false);

    const vatCrowdSrc = readFileSync(resolve(process.cwd(), 'src/game/view/actors/vatCrowd.ts'), 'utf8');
    expect(vatCrowdSrc).not.toContain('vatBaker');
    expect(vatCrowdSrc).not.toContain("from 'three/tsl'");

    expect(typeof vatCrowdModule.createJointPoseCache).toBe('function');
    const exports = Object.keys(vatCrowdModule);
    expect(exports).toEqual(['createJointPoseCache']);
  });
});

describe('JointedBatch 16-row initial buffer & dirty-tracked GPU uploads', () => {
  test('starts at 16 rows, skips uploads when unchanged (including float32 rounding), and clears ghost slots on removal/shrink', () => {
    const finishes = createFinishes();
    const box = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const batch = new JointedBatch(
      'chassis',
      [
        { key: 'pelvis', geometry: box, finish: 'dark', copies: 1, castShadow: false },
        { key: 'torso', geometry: box, finish: 'plate', copies: 1, castShadow: true },
        { key: 'arm', geometry: box, finish: 'plate', copies: 2, castShadow: false },
        { key: 'visor', geometry: box, finish: 'optic', copies: 1, castShadow: false },
      ],
      finishes,
      256,
    );

    try {
      expect(batch.rows).toBe(16);
      expect(batch.tableTexture.image.height).toBe(16);

      // Use non-dyadic float64 coordinates and sRGB->linear color values to verify Float32 rounding parity.
      const mPelvis0 = new THREE.Matrix4().makeTranslation(0.1, 0.3, -0.7);
      const mTorso0 = new THREE.Matrix4().makeRotationY(0.35).setPosition(0.1, 1.15, -0.7);
      const mArm0L = new THREE.Matrix4().makeTranslation(-0.33, 1.1, -0.7);
      const mArm0R = new THREE.Matrix4().makeTranslation(0.53, 1.1, -0.7);
      const mVisor0 = new THREE.Matrix4().makeTranslation(0.1, 1.45, -0.62);
      const mPelvis1 = new THREE.Matrix4().makeTranslation(3.3, 0.3, -2.1);
      const colPlate = new THREE.Color(0x33aaee);
      const colOptic = new THREE.Color(0x18e0d0);

      // Frame 1: 2 figures added -> must upload.
      const v0 = batch.tableTexture.version;
      batch.begin();
      expect(batch.open(0.25, 2, true)).toBe(true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.place('arm', mArm0R, colPlate);
      batch.place('visor', mVisor0, colOptic);
      expect(batch.open(0, 0, true)).toBe(true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      const v1 = batch.tableTexture.version;
      expect(v1).toBeGreaterThan(v0);
      expect(batch.count).toBe(2);
      expect(batch.matrices('arm', 0)).toHaveLength(2);

      // Frame 2: identical poses, colors, lit, ailments -> ZERO GPU upload!
      batch.begin();
      batch.open(0.25, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.place('arm', mArm0R, colPlate);
      batch.place('visor', mVisor0, colOptic);
      batch.open(0, 0, true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      expect(batch.tableTexture.version).toBe(v1);

      // Frame 3: pose changes on 1 joint -> MUST upload.
      const mTorso0Moved = mTorso0.clone().setPosition(0.15, 1.15, -0.7);
      batch.begin();
      batch.open(0.25, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0Moved, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.place('arm', mArm0R, colPlate);
      batch.place('visor', mVisor0, colOptic);
      batch.open(0, 0, true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      const v3 = batch.tableTexture.version;
      expect(v3).toBeGreaterThan(v1);

      // Frame 4: hit flash (`lit`) changes while matrices stay identical -> MUST upload.
      batch.begin();
      batch.open(0.8, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0Moved, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.place('arm', mArm0R, colPlate);
      batch.place('visor', mVisor0, colOptic);
      batch.open(0, 0, true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      const v4 = batch.tableTexture.version;
      expect(v4).toBeGreaterThan(v3);

      // Frame 5 (ghost joint guard): figure 0 omits second arm & visor (cloaked/fewer joints) -> MUST zero & upload!
      batch.begin();
      batch.open(0.8, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0Moved, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.open(0, 0, true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      const v5 = batch.tableTexture.version;
      expect(v5).toBeGreaterThan(v4);
      expect(batch.matrices('arm', 0)).toHaveLength(1);
      expect(batch.matrices('visor', 0)).toHaveLength(0);
      // Verify raw Float32Array texels for slot 3 (second arm) and slot 4 (visor) are strictly zeroed.
      const r0 = rowDataSlice(batch, 0);
      for (let i = 3 * 16; i < 5 * 16; i++) expect(r0[i]).toBe(0);

      // Frame 6: identical to Frame 5 -> ZERO upload!
      batch.begin();
      batch.open(0.8, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0Moved, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.open(0, 0, true);
      batch.place('pelvis', mPelvis1, colPlate);
      batch.end();
      expect(batch.tableTexture.version).toBe(v5);

      // Frame 7 (figure removed): figure 1 disappears, figure 0 unchanged -> MUST zero tail row 1 & upload!
      batch.begin();
      batch.open(0.8, 2, true);
      batch.place('pelvis', mPelvis0, colPlate);
      batch.place('torso', mTorso0Moved, colPlate);
      batch.place('arm', mArm0L, colPlate);
      batch.end();
      const v7 = batch.tableTexture.version;
      expect(v7).toBeGreaterThan(v5);
      expect(batch.count).toBe(1);
      const r1 = rowDataSlice(batch, 1);
      for (let i = 0; i < r1.length; i++) expect(r1[i]).toBe(0);

      // Frame 8: all figures disappear (1 -> 0) -> zeroes row 0 & uploads once; subsequent empty frame does 0 uploads.
      batch.begin();
      batch.end();
      const v8 = batch.tableTexture.version;
      expect(v8).toBeGreaterThan(v7);
      const r0AfterEmpty = rowDataSlice(batch, 0);
      for (let i = 0; i < r0AfterEmpty.length; i++) expect(r0AfterEmpty[i]).toBe(0);

      batch.begin();
      batch.end();
      expect(batch.tableTexture.version).toBe(v8);
    } finally {
      batch.dispose();
      box.dispose();
      for (const m of Object.values(finishes)) m.dispose();
    }
  });

  test('grows 16 -> 32 -> 64 -> 256 cleanly, disposes every replaced DataTexture, and skips steady-state uploads at 256', () => {
    const finishes = createFinishes();
    const box = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const batch = new JointedBatch(
      'chassis',
      [{ key: 'torso', geometry: box, finish: 'plate', copies: 1, castShadow: true }],
      finishes,
      256,
    );

    try {
      const m = new THREE.Matrix4();
      const c = new THREE.Color(0x5599cc);
      const writeN = (n: number) => {
        batch.begin();
        for (let i = 0; i < n; i++) {
          expect(batch.open(0, 0, i < 8)).toBe(true);
          batch.place('torso', m.makeTranslation(i * 0.3, 1, -i * 0.2), c);
        }
        batch.end();
      };

      expect(batch.rows).toBe(16);
      const tex16 = batch.tableTexture;
      const d16 = vi.spyOn(tex16, 'dispose');
      writeN(16);
      expect(batch.rows).toBe(16);
      expect(d16).not.toHaveBeenCalled();

      writeN(17);
      expect(batch.rows).toBe(32);
      expect(d16).toHaveBeenCalledOnce();
      const tex32 = batch.tableTexture;
      expect(tex32.image.height).toBe(32);
      const d32 = vi.spyOn(tex32, 'dispose');

      writeN(33);
      expect(batch.rows).toBe(64);
      expect(d32).toHaveBeenCalledOnce();
      const tex64 = batch.tableTexture;
      expect(tex64.image.height).toBe(64);
      const d64 = vi.spyOn(tex64, 'dispose');

      writeN(130);
      expect(batch.rows).toBe(256);
      expect(d64).toHaveBeenCalledOnce();
      const tex256 = batch.tableTexture;
      expect(tex256.image.height).toBe(256);
      expect(batch.matrices('torso', 129)[0]?.elements[12]).toBeCloseTo(129 * 0.3, 4);

      const vSteady = tex256.version;
      writeN(130);
      expect(tex256.version).toBe(vSteady);
    } finally {
      batch.dispose();
      box.dispose();
      for (const m of Object.values(finishes)) m.dispose();
    }
  });
});

describe('wallMaterial LUT shader optimization vs ?test=1 parity', () => {
  test('uses shared 256x256 LUT with 0 runtime mx_noise_float in live play and preserves mx_noise_float in testMode', () => {
    const puddleLut = getPuddleNoiseLut();
    const cases = [
      { id: 'projection_sanctuary' as const, minTestColorNoise: 2, minTestEmissiveNoise: 0, emissive: false },
      { id: 'corroded_noir' as const, minTestColorNoise: 4, minTestEmissiveNoise: 1, emissive: false },
      { id: 'subdeck_media' as const, minTestColorNoise: 4, minTestEmissiveNoise: 1, emissive: false },
      { id: 'polarized_prism' as const, minTestColorNoise: 2, minTestEmissiveNoise: 1, emissive: true },
      { id: 'white_void' as const, minTestColorNoise: 1, minTestEmissiveNoise: 0, emissive: false },
    ];

    for (const tc of cases) {
      const maps = makeDummyMaps(tc.emissive);
      const ts = TILESETS[tc.id];
      const liveMat = createWallMaterial(maps, true, ts, false);
      const testMat = createWallMaterial(maps, true, ts, true);

      try {
        // Live play: 0 runtime mx_noise_float calls across color, roughness, and emissive.
        expect(countNoiseCallSites(liveMat.colorNode), `${tc.id} live color`).toBe(0);
        expect(countNoiseCallSites(liveMat.roughnessNode), `${tc.id} live rough`).toBe(0);
        expect(countNoiseCallSites(liveMat.emissiveNode), `${tc.id} live emissive`).toBe(0);
        expect(collectTextures(liveMat.colorNode).has(puddleLut), `${tc.id} live LUT`).toBe(true);

        if (tc.minTestEmissiveNoise > 0) {
          expect(collectTextures(liveMat.emissiveNode).has(puddleLut), `${tc.id} live emissive LUT`).toBe(
            true,
          );
        }

        // ?test=1 mode: preserves exact runtime mx_noise_float node graph and skips LUT.
        expect(countNoiseCallSites(testMat.colorNode), `${tc.id} test color`).toBeGreaterThanOrEqual(
          tc.minTestColorNoise,
        );
        expect(collectTextures(testMat.colorNode).has(puddleLut), `${tc.id} test no LUT`).toBe(false);
        if (tc.minTestEmissiveNoise > 0) {
          expect(countNoiseCallSites(testMat.emissiveNode), `${tc.id} test emissive`).toBeGreaterThanOrEqual(
            tc.minTestEmissiveNoise,
          );
        }
      } finally {
        liveMat.dispose();
        testMat.dispose();
        disposeMaps(maps);
      }
    }
  });

  test('detects ?test=1 automatically from globalThis.location.search when testMode argument is omitted', () => {
    const maps = makeDummyMaps();
    const puddleLut = getPuddleNoiseLut();
    vi.stubGlobal('location', { search: '?test=1&seed=7&forceWebGL=1' });
    const mat = createWallMaterial(maps, true, TILESETS.corroded_noir);
    try {
      expect(countNoiseCallSites(mat.colorNode)).toBeGreaterThanOrEqual(4);
      expect(collectTextures(mat.colorNode).has(puddleLut)).toBe(false);
    } finally {
      mat.dispose();
      disposeMaps(maps);
    }
  });
});

describe('level view static matrix freeze hygiene', () => {
  test('freezes portalVortex.mesh and lightWalls.meshes before mounting', () => {
    const levelSrc = readFileSync(resolve(process.cwd(), 'src/game/view/level/index.ts'), 'utf8');
    const resources = readFileSync(resolve(process.cwd(), 'src/game/view/level/levelResources.ts'), 'utf8');
    expect(resources).toMatch(
      /if\s*\(\s*portalVortex\.mesh\s*\)\s*\{[^}]*freezeStatic\(\s*portalVortex\.mesh\s*\)/,
    );
    expect(levelSrc).toMatch(
      /for\s*\(\s*const\s+m\s+of\s+lightWalls\?\.meshes\s*\?\?\s*\[\]\s*\)\s*\{[^}]*freezeStatic\(\s*m\s*\)/,
    );
  });
});
