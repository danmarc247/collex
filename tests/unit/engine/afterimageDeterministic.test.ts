import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import type { TierName } from '../../../src/engine/quality';
import {
  Afterimages,
  createAfterimageMaterial,
  DODGE_AFTERIMAGE_STEPS,
  shouldSpawnAfterimage,
} from '../../../src/game/view/actors/afterimage';
import { CharacterRig } from '../../../src/game/view/actors/character';
import type { MergedCharacter } from '../../../src/game/view/actors/rig';
import { AFTERIMAGE } from '../../../src/game/view/actors/tuning';

function makeMergedFixture(): MergedCharacter {
  const root = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = 'hips';
  const childBone = new THREE.Bone();
  childBone.name = 'spine';
  childBone.position.set(0, 0.5, 0);
  rootBone.add(childBone);
  root.add(rootBone);
  root.updateMatrixWorld(true);

  const geometry = new THREE.BoxGeometry(0.4, 1.0, 0.4);
  const count = geometry.attributes.position?.count ?? 0;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) skinWeight[i * 4] = 1;
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));

  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicNodeMaterial());
  mesh.name = 'body';
  const skeleton = new THREE.Skeleton([rootBone, childBone]);
  mesh.bind(skeleton, new THREE.Matrix4());
  root.add(mesh);

  return {
    scene: root,
    geometry,
    map: null,
    clips: new Map(),
    height: 1.7,
    sourceMeshes: 1,
    triangles: 12,
  };
}

describe('afterimage — three/webgpu & three/tsl compliance', () => {
  test('imports only allowed three/webgpu, three/tsl, and three/addons paths', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/view/actors/afterimage.ts'), 'utf8');
    const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);

    expect(imports).toContain('three/webgpu');
    expect(imports).toContain('three/tsl');
    expect(imports.some((spec) => spec === 'three')).toBe(false);
    expect(source).not.toMatch(
      /WebGLRenderer|ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
  });

  test('createAfterimageMaterial returns an additive TSL MeshBasicNodeMaterial', () => {
    const mat = createAfterimageMaterial(AFTERIMAGE.color);
    expect(mat).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    expect(mat.transparent).toBe(true);
    expect(mat.depthWrite).toBe(false);
    expect(mat.blending).toBe(THREE.AdditiveBlending);
    expect(mat.colorNode).toBeDefined();
    mat.dispose();
  });
});

describe('shouldSpawnAfterimage & DODGE_AFTERIMAGE_STEPS', () => {
  test('DODGE_AFTERIMAGE_STEPS equals [1, 4, 7, 10]', () => {
    expect(DODGE_AFTERIMAGE_STEPS).toEqual([1, 4, 7, 10]);
  });

  test('returns true only for steps [1, 4, 7, 10] on mid, high, and ultra tiers', () => {
    const activeTiers: TierName[] = ['mid', 'high', 'ultra'];
    const suppressedTiers: TierName[] = ['low', 'minimal'];

    for (const tier of activeTiers) {
      for (const step of DODGE_AFTERIMAGE_STEPS) {
        expect(shouldSpawnAfterimage(step, tier)).toBe(true);
      }
      for (const step of [-1, 0, 2, 3, 5, 6, 8, 9, 11, 12, 1.5, Number.NaN]) {
        expect(shouldSpawnAfterimage(step, tier)).toBe(false);
      }
    }

    for (const tier of suppressedTiers) {
      for (let step = 0; step <= 15; step++) {
        expect(shouldSpawnAfterimage(step, tier)).toBe(false);
      }
    }
  });
});

describe('Afterimages deterministic stateSteps spawning & tier suppression', () => {
  test('spawns exactly on stateSteps 1, 4, 7, 10 on mid+ tiers and freezes each pose', () => {
    const merged = makeMergedFixture();
    const rigMat = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig(merged, rigMat);
    const afterimages = new Afterimages(merged, undefined, 'mid');

    try {
      const spawnsPerStep: number[] = [];
      let prevCount = 0;

      for (let step = 0; step <= 12; step++) {
        rig.root.position.set(step * 0.5, 0, step * 0.25);
        const bone = rig.bones[1] as THREE.Bone;
        bone.rotation.y = step * 0.1;

        // Call twice on the same stateStep to verify no duplicate ghost is emitted at >60Hz.
        const t = step / 60;
        afterimages.update(rig, true, step + 100, t, step, 'mid');
        afterimages.update(rig, true, step + 100, t + 0.005, step, 'mid');

        const now = afterimages.visibleCount;
        if (now > prevCount) spawnsPerStep.push(step);
        prevCount = now;
      }

      expect(spawnsPerStep).toEqual([1, 4, 7, 10]);
      expect(afterimages.visibleCount).toBe(4);

      // Verify each spawned ghost kept the frozen world position of its spawn step.
      const positions = afterimages.group.children
        .filter((c) => c.visible)
        .map((c) => c.position.x)
        .sort((a, b) => a - b);
      expect(positions).toEqual([0.5, 2.0, 3.5, 5.0]);

      // Verify ghosts fade over AFTERIMAGE.life and hide once expired.
      afterimages.update(rig, false, 120, 10 / 60 + AFTERIMAGE.life + 0.01, 0, 'mid');
      expect(afterimages.visibleCount).toBe(0);

      // Verify a subsequent dodge starts spawning again at step 1.
      rig.root.position.set(20, 0, 0);
      afterimages.update(rig, true, 121, 1.0, 1, 'mid');
      expect(afterimages.visibleCount).toBe(1);
    } finally {
      afterimages.dispose();
      rig.dispose();
      rigMat.dispose();
      merged.geometry.dispose();
    }
  });

  test('suppresses all afterimages on low and minimal tiers', () => {
    const merged = makeMergedFixture();
    const rigMat = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig(merged, rigMat);

    for (const tier of ['low', 'minimal'] as const) {
      const afterimages = new Afterimages(merged, undefined, tier);
      try {
        expect(afterimages.group.children.length).toBe(0);
        for (let step = 0; step <= 12; step++) {
          afterimages.update(rig, true, step, step / 60, step, tier);
          expect(afterimages.visibleCount).toBe(0);
        }
      } finally {
        afterimages.dispose();
      }
    }

    // Switching tier down to low/minimal mid-dodge immediately hides active ghosts.
    const dynamic = new Afterimages(merged, undefined, 'high');
    try {
      dynamic.update(rig, true, 1, 1 / 60, 1, 'high');
      expect(dynamic.visibleCount).toBe(1);
      dynamic.update(rig, true, 4, 4 / 60, 4, 'low');
      expect(dynamic.visibleCount).toBe(0);
      dynamic.update(rig, true, 7, 7 / 60, 7, 'minimal');
      expect(dynamic.visibleCount).toBe(0);
    } finally {
      dynamic.dispose();
      rig.dispose();
      rigMat.dispose();
      merged.geometry.dispose();
    }
  });

  test('preserves legacy 4-arg update signature compatibility and costume ghost cloning', () => {
    const merged = makeMergedFixture();
    const rigMat = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig(merged, rigMat);

    // Attach a mock K-04 costume mesh on its own figure root.
    const figureRoot = new THREE.Group();
    figureRoot.position.set(3, 0, -2);
    const cBone = new THREE.Bone();
    const cGeom = new THREE.BoxGeometry(0.3, 1.0, 0.3);
    const count = cGeom.attributes.position?.count ?? 0;
    const si = new Uint16Array(count * 4);
    const sw = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) sw[i * 4] = 1;
    cGeom.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    cGeom.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const costumeMesh = new THREE.SkinnedMesh(cGeom, new THREE.MeshBasicNodeMaterial());
    costumeMesh.bind(new THREE.Skeleton([cBone]), new THREE.Matrix4());
    figureRoot.add(cBone, costumeMesh);
    rig.root.add(figureRoot);
    rig.costume = costumeMesh;

    const ghostMat = createAfterimageMaterial(AFTERIMAGE.color);
    const afterimages = new Afterimages(merged, ghostMat);

    try {
      // Legacy 4-argument call (used by ActorsView before stateSteps wiring).
      afterimages.update(rig, true, 4, 4 / 60);
      expect(afterimages.visibleCount).toBe(1);

      // Deterministic 6-argument call clones the costume and freezes its world position.
      afterimages.update(rig, false, 5, 5 / 60 + 1);
      expect(afterimages.visibleCount).toBe(0);

      afterimages.update(rig, true, 6, 2.0, 1, 'ultra');
      expect(afterimages.visibleCount).toBe(1);
      const visible = afterimages.group.children.find((c) => c.visible);
      expect(visible?.position.x).toBeCloseTo(3, 5);
      expect(visible?.position.z).toBeCloseTo(-2, 5);
    } finally {
      afterimages.dispose();
      ghostMat.dispose();
      cGeom.dispose();
      (costumeMesh.material as THREE.Material).dispose();
      rig.dispose();
      rigMat.dispose();
      merged.geometry.dispose();
    }
  });
});
