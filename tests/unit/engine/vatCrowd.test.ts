// Scenario: GPU Vertex Animation Textures (VAT) bake skinned clips, drive instanced crowds with
// zero per-frame CPU skinning, and bypass VAT in testMode for bit-identical golden screenshots.
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import type { Actor } from '../../../src/game/view/actors/actorState';
import { createCrowdDraw, shouldUseVatCrowd } from '../../../src/game/view/actors/crowdDraw';
import { FigureBatches } from '../../../src/game/view/actors/figureBatches';
import { CROWD } from '../../../src/game/view/actors/tuning';
import {
  bakeVertexAnimationTexture,
  createVatCrowdBatch,
  createVatCrowdMaterial,
  resolveVatClipRange,
  sampleVatFrame,
} from '../../../src/game/view/actors/vatCrowd';
import type { FrameInfo, ViewContext } from '../../../src/game/view/types';

/** Builds a minimal 2-bone SkinnedMesh and animation clips with genuine bone motion. */
function makeSkinnedRigFixture() {
  const geo = new THREE.BoxGeometry(0.4, 1.6, 0.4, 1, 2, 1);
  const pos = geo.getAttribute('position');
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      skinIndices.push(1, 0, 0, 0);
      skinWeights.push(1, 0, 0, 0);
    } else {
      skinIndices.push(0, 0, 0, 0);
      skinWeights.push(1, 0, 0, 0);
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const root = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = 'Hips';
  const upperBone = new THREE.Bone();
  upperBone.name = 'Chest';
  upperBone.position.set(0, 0.8, 0);
  rootBone.add(upperBone);

  const baseMat = new THREE.MeshStandardNodeMaterial({
    color: 0x336699,
    roughness: 0.4,
    metalness: 0.6,
  });
  const mesh = new THREE.SkinnedMesh(geo, baseMat);
  mesh.name = 'enemy_skinned';
  root.add(rootBone);
  root.add(mesh);
  root.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton([rootBone, upperBone]);
  mesh.bind(skeleton);

  const idleTrack = new THREE.VectorKeyframeTrack(
    'Chest.position',
    [0, 0.25, 0.5],
    [0, 0.8, 0, 0, 0.95, 0, 0, 0.8, 0],
  );
  const runTrack = new THREE.VectorKeyframeTrack(
    'Chest.position',
    [0, 0.25, 0.5],
    [0, 0.8, 0, 0.35, 1.05, 0.2, 0, 0.8, 0],
  );
  const hitTrack = new THREE.VectorKeyframeTrack(
    'Chest.position',
    [0, 0.15, 0.3],
    [0, 0.8, 0, 0, 0.75, -0.3, 0, 0.8, 0],
  );
  const deathTrack = new THREE.VectorKeyframeTrack('Chest.position', [0, 0.4], [0, 0.8, 0, 0, 0.1, -0.6]);

  const clips = [
    new THREE.AnimationClip('Idle', 0.5, [idleTrack]),
    new THREE.AnimationClip('Running_A', 0.5, [runTrack]),
    new THREE.AnimationClip('Hit_A', 0.3, [hitTrack]),
    new THREE.AnimationClip('Death_A', 0.4, [deathTrack]),
  ];

  return { root, mesh, skeleton, clips, baseMat, rootBone, upperBone };
}

function makeMockViewContext(testMode: boolean, crowdFull = 6): ViewContext {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
  camera.position.set(0, 14, 18);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();

  return {
    scene: new THREE.Scene(),
    camera,
    quality: {
      tier: 'mid',
      crowdFull,
      shadowCasters: 8,
    } as ViewContext['quality'],
    testMode,
    reducedMotion: false,
    reduceFlashing: false,
  } as unknown as ViewContext;
}

function makeMockEnemyActor(
  ent: number,
  dist: number,
  skinned: boolean,
  withClips: boolean,
): { actor: Actor; updateSpy: ReturnType<typeof vi.fn>; disposeFixture: () => void } {
  const fixture = makeSkinnedRigFixture();
  const lean = new THREE.Group();
  const root = new THREE.Group();
  root.position.set(0, 0, -dist + 2);
  lean.add(fixture.root);
  root.add(lean);

  const mesh = skinned
    ? fixture.mesh
    : (new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.4), fixture.baseMat) as unknown as THREE.SkinnedMesh);

  const clipMap = new Map<string, THREE.AnimationClip>();
  if (withClips) {
    for (const c of fixture.clips) clipMap.set(c.name, c);
  }
  const updateSpy = vi.fn();
  const rig = {
    root,
    lean,
    model: fixture.root,
    mesh,
    bones: fixture.skeleton.bones,
    clips: clipMap,
    current: 'Running_A',
    acc: 0,
    speedNow: 1,
    update: updateSpy,
  } as unknown as Actor['rig'];

  const actor: Actor = {
    ent,
    type: 'enemy',
    role: 'standin',
    meshId: skinned ? (withClips ? 'standin' : 'runner') : 'heretic',
    rig,
    kind: 'standin',
    elite: false,
    size: 1,
    height: 1.7,
    seed: (ent * 0.137) % 1,
    weaponKey: '',
    weapon: null,
    ornament: null,
    sciFiChassis: null,
    kit: null,
    ailments: 0,
    flashT0: -1e9,
    flinchT0: -1e9,
    mem: { asleepClip: 'Idle', wasAsleep: false, wakeT0: -1 },
    windup: 0,
    dodgeAngle: Number.NaN,
    corpse: false,
    deathStep: 0,
    deathTilt: 0,
    deathFlash: -1,
    deathFinished: false,
    seen: 1,
    dist2: dist * dist,
    x: 0,
    z: -dist + 2,
    cast: null,
    frameSkip: ent % 3,
    castingShadow: false,
    onScreen: true,
  };

  return {
    actor,
    updateSpy,
    disposeFixture: () => {
      fixture.mesh.geometry.dispose();
      fixture.baseMat.dispose();
      fixture.skeleton.dispose();
      if (!skinned) (mesh as unknown as THREE.Mesh).geometry.dispose();
    },
  };
}

describe('GPU Vertex Animation Textures (vatCrowd)', () => {
  test('bakeVertexAnimationTexture bakes non-zero vertex displacements, clip ranges, and disposes cleanly', () => {
    const { mesh, clips, upperBone, baseMat, skeleton } = makeSkinnedRigFixture();
    const initialBonePos = upperBone.position.clone();

    const vat = bakeVertexAnimationTexture(mesh, clips, { fps: 20 });

    expect(vat.vertexCount).toBe(mesh.geometry.getAttribute('position').count);
    expect(vat.frameCount).toBeGreaterThan(clips.length);
    expect(vat.fps).toBe(20);
    expect(vat.texture.format).toBe(THREE.RGBAFormat);
    expect(vat.texture.type).toBe(THREE.FloatType);
    expect(vat.texture.minFilter).toBe(THREE.NearestFilter);
    expect(vat.texture.magFilter).toBe(THREE.NearestFilter);
    expect(vat.clipRanges.Idle).toBeDefined();
    expect(vat.clipRanges.Running_A).toBeDefined();
    expect(vat.clipRanges.Hit_A).toBeDefined();
    expect(vat.clipRanges.Death_A).toBeDefined();
    expect(vat.clipRanges.Death_A?.loop).toBe(false);
    expect(vat.clipRanges.Running_A?.loop).toBe(true);

    // Verify non-zero baked displacements exist in the Float32 texture data.
    const data = vat.texture.image.data as Float32Array;
    let maxDisplacement = 0;
    for (let i = 0; i < data.length; i += 4) {
      const mag = Math.hypot(data[i] as number, data[i + 1] as number, data[i + 2] as number);
      if (mag > maxDisplacement) maxDisplacement = mag;
    }
    expect(maxDisplacement).toBeGreaterThan(0.2);

    // Source rig bones must be restored to their original pose after baking.
    expect(upperBone.position.distanceTo(initialBonePos)).toBeLessThan(1e-6);

    // Verify semantic clip fallback and frame sampling.
    expect(resolveVatClipRange(vat, 'Death_B')?.name).toBe('Death_A');
    expect(resolveVatClipRange(vat, 'Hit_B')?.name).toBe('Hit_A');
    const runRange = vat.clipRanges.Running_A;
    expect(runRange).toBeDefined();
    if (runRange) {
      const sampled = sampleVatFrame(runRange, 0.25);
      expect(sampled.frameA).toBeGreaterThanOrEqual(runRange.startFrame);
      expect(sampled.blend).toBeGreaterThanOrEqual(0);
      expect(sampled.blend).toBeLessThanOrEqual(1);
    }

    // Clean idempotent disposal.
    const disposeSpy = vi.spyOn(vat.texture, 'dispose');
    expect(vat.disposed).toBe(false);
    vat.dispose();
    vat.dispose();
    expect(vat.disposed).toBe(true);
    expect(disposeSpy).toHaveBeenCalledTimes(1);

    mesh.geometry.dispose();
    baseMat.dispose();
    skeleton.dispose();
  });

  test('supports HalfFloatType packing and multi-row wrapping for wide meshes', () => {
    const { mesh, clips, baseMat, skeleton } = makeSkinnedRigFixture();
    const vat = bakeVertexAnimationTexture(mesh, clips, {
      fps: 12,
      halfFloat: true,
      maxTextureWidth: 8,
    });

    expect(vat.halfFloat).toBe(true);
    expect(vat.texture.type).toBe(THREE.HalfFloatType);
    expect(vat.texture.image.data).toBeInstanceOf(Uint16Array);
    expect(vat.width).toBe(8);
    expect(vat.rowsPerFrame).toBe(Math.ceil(vat.vertexCount / 8));
    expect(vat.height).toBe(vat.frameCount * vat.rowsPerFrame);

    const mat = createVatCrowdMaterial(baseMat, vat);
    expect(mat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
    expect(mat.positionNode).toBeTruthy();
    expect(mat.castShadowPositionNode).toBeTruthy();
    expect(mat.roughness).toBe(0.4);
    expect(mat.metalness).toBe(0.6);

    mat.dispose();
    vat.dispose();
    mesh.geometry.dispose();
    baseMat.dispose();
    skeleton.dispose();
  });

  test('createVatCrowdBatch updates N instances with zero CPU skinning, respects capacity, and disposes cleanly', () => {
    const { mesh, clips, baseMat, skeleton } = makeSkinnedRigFixture();
    const capacity = 32;
    const batch = createVatCrowdBatch(mesh, clips, capacity, { fps: 20 });

    // Unused skinning attributes are stripped from the instanced geometry.
    expect(batch.mesh.geometry.getAttribute('skinIndex')).toBeUndefined();
    expect(batch.mesh.geometry.getAttribute('skinWeight')).toBeUndefined();
    expect(batch.mesh.geometry.getAttribute('aVatFrame')).toBe(batch.frameAttribute);

    const skeletonSpy = vi.spyOn(skeleton, 'update');
    const m = new THREE.Matrix4();
    const c = new THREE.Color(0xff8844);

    batch.begin();
    for (let i = 0; i < capacity + 5; i++) {
      m.makeTranslation(i * 1.5, 0, -i);
      const ok = batch.push(m, i % 2 === 0 ? 'Running_A' : 'Idle', i * 0.07, c, 1);
      expect(ok).toBe(i < capacity);
    }
    batch.end();

    expect(batch.count).toBe(capacity);
    expect(batch.mesh.count).toBe(capacity);
    expect(batch.mesh.visible).toBe(true);
    // Zero per-frame Skeleton updates occurred while updating all 32 crowd instances.
    expect(skeletonSpy).toHaveBeenCalledTimes(0);

    // Verify instance matrices and aVatFrame values were written.
    const readMat = new THREE.Matrix4();
    batch.mesh.getMatrixAt(5, readMat);
    expect(readMat.elements[12]).toBeCloseTo(7.5, 5);
    expect(batch.frameAttribute.getW(5)).toBe(1);
    expect(batch.frameAttribute.getX(5)).toBeGreaterThanOrEqual(0);

    // Clean disposal.
    const geoSpy = vi.spyOn(batch.mesh.geometry, 'dispose');
    const matSpy = vi.spyOn(batch.mesh.material as THREE.Material, 'dispose');
    batch.dispose();
    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(batch.vatData.disposed).toBe(true);

    mesh.geometry.dispose();
    baseMat.dispose();
    skeleton.dispose();
  });

  test('shouldUseVatCrowd bypasses VAT in testMode and activates for far/overflow on-screen enemies', () => {
    const nearDist2 = 5 * 5;
    const farDist2 = (CROWD.farDistance + 4) ** 2;

    // testMode ALWAYS bypasses VAT for bit-identical golden screenshots.
    expect(shouldUseVatCrowd(farDist2, true, false, true)).toBe(false);
    expect(shouldUseVatCrowd(nearDist2, true, false, true)).toBe(false);

    // Off-screen never uses VAT.
    expect(shouldUseVatCrowd(farDist2, false, false, false)).toBe(false);

    // Near within crowdFull uses full skeletal rig.
    expect(shouldUseVatCrowd(nearDist2, true, true, false)).toBe(false);

    // Overflow beyond crowdFull or beyond farDistance activates VAT.
    expect(shouldUseVatCrowd(nearDist2, true, false, false)).toBe(true);
    expect(shouldUseVatCrowd(farDist2, true, true, false)).toBe(true);

    // Explicit opt-out disables VAT.
    expect(shouldUseVatCrowd(farDist2, true, false, false, false)).toBe(false);
  });

  test('createCrowdDraw routes overflow enemies to VAT with zero mixer updates, and bypasses VAT in testMode', () => {
    const frame: FrameInfo = {
      time: 1.25,
      dt: 1 / 60,
      alpha: 0,
      tick: 75,
      focus: { x: 0, z: 0 },
      azimuth: 0,
      damagePrefix: '',
    };

    // 1. Live mode (testMode = false): crowdFull = 4, 10 enemies on-screen -> 6 overflow go to VAT.
    const liveCtx = makeMockViewContext(false, 4);
    const liveGroup = new THREE.Group();
    const liveBatches = new FigureBatches();
    const liveActors = new Map<number, Actor>();
    const liveFixtures: ReturnType<typeof makeMockEnemyActor>[] = [];

    for (let i = 0; i < 10; i++) {
      const f = makeMockEnemyActor(i + 1, 2 + i * 0.5, true, true);
      liveFixtures.push(f);
      liveActors.set(f.actor.ent, f.actor);
    }

    const liveCrowd = createCrowdDraw(liveCtx, liveGroup, liveActors, liveBatches);
    liveBatches.begin();
    liveCrowd.runMixers(frame, 1);
    liveCrowd.drawFigures(frame.time);

    expect(liveCrowd.vatCount()).toBe(6);
    // Nearest 4 ran CPU rig.update; overflow 6 skipped CPU rig.update completely.
    for (let i = 0; i < 4; i++) {
      expect(liveFixtures[i]?.updateSpy).toHaveBeenCalledTimes(1);
    }
    for (let i = 4; i < 10; i++) {
      expect(liveFixtures[i]?.updateSpy).toHaveBeenCalledTimes(0);
    }

    liveCrowd.dispose();
    liveBatches.dispose();
    for (const f of liveFixtures) f.disposeFixture();

    // 2. Test mode (testMode = true): VAT is 100% bypassed, zero vat_crowds group created.
    const testCtx = makeMockViewContext(true, 4);
    const testGroup = new THREE.Group();
    const testBatches = new FigureBatches();
    const testActors = new Map<number, Actor>();
    const testFixtures: ReturnType<typeof makeMockEnemyActor>[] = [];

    for (let i = 0; i < 8; i++) {
      const f = makeMockEnemyActor(100 + i, 2 + i * 0.5, true, true);
      testFixtures.push(f);
      testActors.set(f.actor.ent, f.actor);
    }

    const testCrowd = createCrowdDraw(testCtx, testGroup, testActors, testBatches);
    testBatches.begin();
    testCrowd.runMixers(frame, 1);
    testCrowd.drawFigures(frame.time);

    expect(testCrowd.vatCount()).toBe(0);
    expect(testGroup.getObjectByName('vat_crowds')).toBeUndefined();

    testCrowd.dispose();
    testBatches.dispose();
    for (const f of testFixtures) f.disposeFixture();

    // 3. Graceful fallback when enemy lacks skinning or clips.
    const fbCtx = makeMockViewContext(false, 0);
    const fbGroup = new THREE.Group();
    const fbBatches = new FigureBatches();
    const fbActors = new Map<number, Actor>();
    const noSkin = makeMockEnemyActor(201, 10, false, true);
    const noClips = makeMockEnemyActor(202, 12, true, false);
    fbActors.set(noSkin.actor.ent, noSkin.actor);
    fbActors.set(noClips.actor.ent, noClips.actor);

    const fbCrowd = createCrowdDraw(fbCtx, fbGroup, fbActors, fbBatches);
    fbBatches.begin();
    expect(() => {
      fbCrowd.runMixers(frame, 1);
      fbCrowd.drawFigures(frame.time);
    }).not.toThrow();
    expect(fbCrowd.vatCount()).toBe(0);

    fbCrowd.dispose();
    fbBatches.dispose();
    noSkin.disposeFixture();
    noClips.disposeFixture();
  });
});
