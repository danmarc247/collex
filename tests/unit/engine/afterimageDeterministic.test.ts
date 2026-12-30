import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  Afterimages,
  createAfterimageMaterial,
  DODGE_AFTERIMAGE_STEPS,
  dodgePhase,
} from '../../../src/game/view/actors/afterimage';
import { CharacterRig } from '../../../src/game/view/actors/character';
import { AFTERIMAGE } from '../../../src/game/view/actors/tuning';

/** A rig that wears a costume with bones of its own, as the hero does. */
function dressedRig(): { rig: CharacterRig; costume: THREE.SkinnedMesh; dispose(): void } {
  const skinned = (bones: THREE.Bone[]) => {
    const geometry = new THREE.BoxGeometry(0.4, 1, 0.4);
    const count = geometry.getAttribute('position').count;
    const weights = new Float32Array(count * 4).map((_, i) => (i % 4 ? 0 : 1));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicNodeMaterial());
    mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    return mesh;
  };
  const chain = () => {
    const hips = Object.assign(new THREE.Bone(), { name: 'hips' });
    const spine = Object.assign(new THREE.Bone(), { name: 'spine' });
    spine.position.set(0, 0.5, 0);
    hips.add(spine);
    return [hips, spine];
  };
  const bare = new THREE.Group();
  const bones = chain();
  bare.add(bones[0] as THREE.Bone, skinned(bones));
  const rig = new CharacterRig({ scene: bare, clips: new Map() });
  const figure = new THREE.Group();
  const own = chain();
  const costume = skinned(own);
  figure.add(own[0] as THREE.Bone, costume);
  rig.root.add(figure);
  rig.costume = costume;
  return {
    rig,
    costume,
    dispose() {
      rig.dispose();
      costume.geometry.dispose();
      (costume.material as THREE.Material).dispose();
    },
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

test('a roll has four ghost moments: steps 1, 4, 7 and 10', () => {
  expect(DODGE_AFTERIMAGE_STEPS).toEqual([1, 4, 7, 10]);
  expect(Array.from({ length: 14 }, (_, i) => dodgePhase(i))).toEqual([
    0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4,
  ]);
});

describe('Afterimages deterministic stateSteps spawning & tier suppression', () => {
  test('spawns exactly on stateSteps 1, 4, 7, 10 on mid+ tiers and freezes each pose', () => {
    const { rig, dispose } = dressedRig();
    const afterimages = new Afterimages('mid');

    try {
      const spawnsPerStep: number[] = [];
      let prevCount = 0;

      for (let step = 0; step <= 12; step++) {
        rig.root.position.set(step * 0.5, 0, step * 0.25);
        const bone = rig.bones[1] as THREE.Bone;
        bone.rotation.y = step * 0.1;

        // Call twice on the same stateStep to verify no duplicate ghost is emitted at >60Hz.
        const t = step / 60;
        afterimages.update(rig, step, t, 'mid');
        afterimages.update(rig, step, t + 0.005, 'mid');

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
      afterimages.update(rig, null, 10 / 60 + AFTERIMAGE.life + 0.01, 'mid');
      expect(afterimages.visibleCount).toBe(0);

      // Verify a subsequent dodge starts spawning again at step 1.
      rig.root.position.set(20, 0, 0);
      afterimages.update(rig, 1, 1.0, 'mid');
      expect(afterimages.visibleCount).toBe(1);
    } finally {
      afterimages.dispose();
      dispose();
    }
  });

  test.each([2, 3, 4])('a picture only every %i steps still leaves a trail', (stride) => {
    const { rig, dispose } = dressedRig();
    const afterimages = new Afterimages('mid');
    try {
      for (let step = 0; step <= 13; step += stride) afterimages.update(rig, step, step / 60);
      expect(afterimages.visibleCount).toBe(stride === 4 ? 3 : 4);
    } finally {
      afterimages.dispose();
      dispose();
    }
  });

  test('suppresses all afterimages on low and minimal tiers', () => {
    const { rig, dispose } = dressedRig();

    for (const tier of ['low', 'minimal'] as const) {
      const afterimages = new Afterimages(tier);
      try {
        expect(afterimages.group.children.length).toBe(0);
        for (let step = 0; step <= 12; step++) {
          afterimages.update(rig, step, step / 60, tier);
          expect(afterimages.visibleCount).toBe(0);
        }
      } finally {
        afterimages.dispose();
      }
    }

    // Switching tier down to low/minimal mid-dodge immediately hides active ghosts.
    const dynamic = new Afterimages('high');
    try {
      dynamic.update(rig, 1, 1 / 60, 'high');
      expect(dynamic.visibleCount).toBe(1);
      dynamic.update(rig, 4, 4 / 60, 'low');
      expect(dynamic.visibleCount).toBe(0);
      dynamic.update(rig, 7, 7 / 60, 'minimal');
      expect(dynamic.visibleCount).toBe(0);
    } finally {
      dynamic.dispose();
      dispose();
    }
  });

  test('ghosts copy the costume and freeze its place', () => {
    const { rig, costume, dispose } = dressedRig();
    (costume.parent as THREE.Object3D).position.set(3, 0, -2);
    const afterimages = new Afterimages();
    try {
      afterimages.update(rig, 1, 2.0, 'ultra');
      expect(afterimages.visibleCount).toBe(1);
      const visible = afterimages.group.children.find((c) => c.visible);
      expect(visible?.position.x).toBeCloseTo(3, 5);
      expect(visible?.position.z).toBeCloseTo(-2, 5);
    } finally {
      afterimages.dispose();
      dispose();
    }
  });

  test('a rig without a costume leaves no ghosts', () => {
    const { rig, dispose } = dressedRig();
    rig.costume = null;
    const afterimages = new Afterimages();
    try {
      for (let step = 0; step <= 12; step++) afterimages.update(rig, step, step / 60);
      expect(afterimages.group.children).toHaveLength(0);
    } finally {
      afterimages.dispose();
      dispose();
    }
  });
});
