// Scenario: Joint pose caching for JointedBatch crowds (no KayKit VAT substitution), JointedBatch
// dynamic row growth & dirty-upload skipping, bossWarmup post-warmup disposal, and Afterimages
// dead-ghost cleanup.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { revealForWarmup } from '../../../src/engine/warmup';
import type { Actor } from '../../../src/game/view/actors/actorState';
import { Afterimages, createAfterimageMaterial } from '../../../src/game/view/actors/afterimage';
import * as bossModels from '../../../src/game/view/actors/bossModels';
import {
  BOSS_WARMUP_NAME,
  createBossWarmup,
  releaseBossWarmup,
} from '../../../src/game/view/actors/bossWarmup';
import { CharacterRig } from '../../../src/game/view/actors/character';
import { createCrowdDraw } from '../../../src/game/view/actors/crowdDraw';
import { createFinishes } from '../../../src/game/view/actors/enemyMesh';
import { FigureBatches, type FigurePart } from '../../../src/game/view/actors/figureBatches';
import { JointedBatch } from '../../../src/game/view/actors/jointedBatch';
import type { MergedCharacter } from '../../../src/game/view/actors/rig';
import { AFTERIMAGE } from '../../../src/game/view/actors/tuning';
import { createJointPoseCache } from '../../../src/game/view/actors/vatCrowd';
import type { FrameInfo, ViewContext } from '../../../src/game/view/types';
import { createSim, destroySim } from '../../../src/sim/create';

afterEach(() => vi.restoreAllMocks());

function makeSkinnedBox(w: number, h: number, d: number, bones: THREE.Bone[], mat: THREE.Material) {
  const geo = new THREE.BoxGeometry(w, h, d, 1, bones.length > 1 ? 2 : 1, 1);
  const pos = geo.getAttribute('position');
  const si = new Uint16Array(pos.count * 4);
  const sw = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    si[i * 4] = bones.length > 1 && pos.getY(i) > 0 ? 1 : 0;
    sw[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const mesh = new THREE.SkinnedMesh(geo, mat);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  return { geo, mesh, skeleton };
}

function makeSkinnedRigFixture() {
  const root = new THREE.Group();
  const rootBone = new THREE.Bone();
  rootBone.name = 'Hips';
  const upperBone = new THREE.Bone();
  upperBone.name = 'Chest';
  upperBone.position.set(0, 0.8, 0);
  rootBone.add(upperBone);
  const baseMat = new THREE.MeshStandardNodeMaterial({ color: 0x336699, roughness: 0.4, metalness: 0.6 });
  const { mesh, skeleton } = makeSkinnedBox(0.4, 1.6, 0.4, [rootBone, upperBone], baseMat);
  mesh.name = 'enemy_skinned';
  root.add(rootBone, mesh);
  root.updateMatrixWorld(true);
  const t = (v: number[], s: number[]) => new THREE.VectorKeyframeTrack('Chest.position', s, v);
  const clips = [
    new THREE.AnimationClip('Idle', 0.5, [t([0, 0.8, 0, 0, 0.95, 0, 0, 0.8, 0], [0, 0.25, 0.5])]),
    new THREE.AnimationClip('Running_A', 0.5, [t([0, 0.8, 0, 0.35, 1.05, 0.2, 0, 0.8, 0], [0, 0.25, 0.5])]),
    new THREE.AnimationClip('Death_A', 0.4, [t([0, 0.8, 0, 0, 0.1, -0.6], [0, 0.4])]),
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
    quality: { tier: 'mid', crowdFull, shadowCasters: 8 } as ViewContext['quality'],
    testMode,
    reducedMotion: false,
    reduceFlashing: false,
  } as unknown as ViewContext;
}

function makeChassisEnemyActor(ent: number, x: number, z: number, frameSkip = 0) {
  const fixture = makeSkinnedRigFixture();
  const handBone = Object.assign(new THREE.Bone(), { name: 'handslotr' });
  handBone.position.set(0.3, 0.2, 0.1);
  fixture.upperBone.add(handBone);
  const weapon = Object.assign(new THREE.Object3D(), { name: 'weapon_enemy:standin' });
  weapon.position.set(0, 0.05, 0.2);
  handBone.add(weapon);
  const ornament = Object.assign(new THREE.Object3D(), { name: 'elite_filigree' });
  ornament.position.set(0, 1.8, 0);
  const lean = new THREE.Group();
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  lean.add(fixture.root);
  root.add(lean, ornament);
  const parts: FigurePart[] = [
    { key: 'pelvis', node: fixture.rootBone, local: null, color: new THREE.Color(0x222222) },
    { key: 'torso', node: fixture.upperBone, local: null, color: new THREE.Color(0x444444) },
    {
      key: 'breast',
      node: fixture.upperBone,
      local: new THREE.Matrix4().makeTranslation(0, 0.1, 0.05),
      color: new THREE.Color(0x888888),
    },
  ];
  const updateSpy = vi.fn((dt: number) => {
    fixture.upperBone.rotation.y += dt * 1.5;
  });
  const rig = {
    root,
    lean,
    model: fixture.root,
    mesh: fixture.mesh,
    bones: [...fixture.skeleton.bones, handBone],
    clips: new Map(fixture.clips.map((c) => [c.name, c])),
    current: 'Running_A',
    acc: 0,
    speedNow: 1,
    update: updateSpy,
  } as unknown as Actor['rig'];
  const actor = {
    ent,
    type: 'enemy',
    role: 'standin',
    meshId: 'standin',
    rigKey: 'standin',
    rig,
    kind: 'standin',
    elite: false,
    size: 1,
    height: 1.7,
    seed: (ent * 0.137) % 1,
    weaponKey: 'enemy:standin',
    weapon,
    ornament,
    sciFiChassis: { parts, dispose() {} },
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
    dist2: x * x + z * z,
    x,
    z,
    cast: null,
    frameSkip,
    castingShadow: false,
    onScreen: true,
  } as Actor;
  const disposeFixture = () => {
    fixture.mesh.geometry.dispose();
    fixture.baseMat.dispose();
    fixture.skeleton.dispose();
  };
  return { actor, fixture, weapon, ornament, updateSpy, disposeFixture };
}

function makeMergedHeroFixture(): MergedCharacter {
  const root = new THREE.Group();
  const rootBone = Object.assign(new THREE.Bone(), { name: 'hips' });
  const childBone = Object.assign(new THREE.Bone(), { name: 'spine' });
  childBone.position.set(0, 0.5, 0);
  rootBone.add(childBone);
  root.add(rootBone);
  root.updateMatrixWorld(true);
  const { geo, mesh } = makeSkinnedBox(0.4, 1, 0.4, [rootBone, childBone], new THREE.MeshBasicNodeMaterial());
  mesh.name = 'body';
  root.add(mesh);
  return {
    scene: root,
    geometry: geo,
    map: null,
    clips: new Map(),
    height: 1.7,
    sourceMeshes: 1,
    triangles: 12,
  };
}

describe('JointPoseCache & crowdDraw LOD matrix-skip (real chassis fidelity)', () => {
  test('renders all enemies via JointedBatch (never KayKit vat_crowds) and skips 40-bone updateMatrixWorld on LOD-skipped moving frames', () => {
    const ctx = makeMockViewContext(false, 2);
    const group = new THREE.Group();
    const batches = new FigureBatches();
    const finishes = createFinishes();
    const box = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    batches.addFigure({
      key: 'chassis',
      joints: [
        { key: 'pelvis', geometry: box, finish: 'dark', copies: 1, castShadow: false },
        { key: 'torso', geometry: box, finish: 'dark', copies: 1, castShadow: true },
        { key: 'breast', geometry: box, finish: 'plate', copies: 1, castShadow: false },
      ],
      finishes,
      figures: 256,
    });
    const wepMat = new THREE.MeshBasicNodeMaterial();
    batches.add({ key: 'weapon_enemy:standin', geometry: box, material: wepMat, capacity: 256 });
    batches.add({ key: 'elite_filigree', geometry: box, material: wepMat, capacity: 256 });

    const actors = new Map<number, Actor>();
    const rigs = Array.from({ length: 6 }, (_, i) => {
      const f = makeChassisEnemyActor(i + 1, (i - 2.5) * 1.2, -2 - i * 2.5, 0);
      actors.set(f.actor.ent, f.actor);
      return f;
    });
    const crowd = createCrowdDraw(ctx, group, actors, batches);
    const overflow = rigs[5] as (typeof rigs)[number];
    const mwSpy = vi.spyOn(overflow.actor.rig.root, 'updateMatrixWorld');

    try {
      const f0: FrameInfo = { time: 1.0, dt: 1 / 60, alpha: 1, tick: 60, focus: { x: 0, z: 0 }, azimuth: 0 };
      batches.begin();
      crowd.runMixers(f0, 0);
      crowd.drawFigures(f0.time);

      expect(group.getObjectByName('vat_crowds')).toBeUndefined();
      expect(batches.figure('chassis')?.count).toBe(6);
      expect(overflow.updateSpy).toHaveBeenCalledTimes(1);
      expect(mwSpy).toHaveBeenCalledTimes(1);

      // Frame 1: mixer skipped (1 % 3 !== 0), yet enemy moves, turns, leans, and rotates ornament.
      overflow.actor.x += 0.45;
      overflow.actor.z -= 0.3;
      overflow.actor.rig.root.position.set(overflow.actor.x, 0, overflow.actor.z);
      overflow.actor.rig.root.rotation.y = 1.15;
      overflow.actor.flinchT0 = 1.01;
      overflow.ornament.rotation.y = 0.7;

      batches.begin();
      crowd.runMixers({ ...f0, time: 1 + 1 / 60, tick: 61 }, 1);
      crowd.drawFigures(1 + 1 / 60);

      expect(overflow.updateSpy).toHaveBeenCalledTimes(1);
      expect(mwSpy).toHaveBeenCalledTimes(1);
      expect(crowd.poseCacheReplays()).toBeGreaterThan(0);
      expect(batches.figure('chassis')?.count).toBe(6);

      // Fast-replayed world matrices must match a full root.updateMatrixWorld(true) traversal.
      const cachedTorso = overflow.fixture.upperBone.matrixWorld.clone();
      const cachedWeapon = overflow.weapon.matrixWorld.clone();
      const cachedOrn = overflow.ornament.matrixWorld.clone();
      overflow.actor.rig.root.updateMatrixWorld(true);
      for (let i = 0; i < 16; i++) {
        expect(cachedTorso.elements[i]).toBeCloseTo(
          overflow.fixture.upperBone.matrixWorld.elements[i] as number,
          5,
        );
        expect(cachedWeapon.elements[i]).toBeCloseTo(overflow.weapon.matrixWorld.elements[i] as number, 5);
        expect(cachedOrn.elements[i]).toBeCloseTo(overflow.ornament.matrixWorld.elements[i] as number, 5);
      }

      // Frame 3: mixer updates again -> full updateMatrixWorld refreshes JointPoseCache.
      const callsBefore = mwSpy.mock.calls.length;
      batches.begin();
      crowd.runMixers({ ...f0, time: 1 + 3 / 60, tick: 63 }, 3);
      crowd.drawFigures(1 + 3 / 60);
      expect(overflow.updateSpy).toHaveBeenCalledTimes(2);
      expect(mwSpy).toHaveBeenCalledTimes(callsBefore + 1);
    } finally {
      crowd.dispose();
      batches.dispose();
      box.dispose();
      wepMat.dispose();
      for (const m of Object.values(finishes)) m.dispose();
      for (const r of rigs) r.disposeFixture();
    }
  });

  test('createJointPoseCache deduplicates shared part bones and guards singular matrices', () => {
    const lean = new THREE.Group();
    const chest = new THREE.Bone();
    chest.position.set(0, 1, 0);
    lean.add(chest);
    lean.updateMatrixWorld(true);
    const cache = createJointPoseCache();
    expect(cache.capture(lean, [{ node: chest }, { node: chest }], null)).toBe(true);
    expect(cache.size).toBe(1);
    lean.scale.set(0, 0, 0);
    lean.updateMatrixWorld(true);
    expect(cache.capture(lean, [{ node: chest }], null)).toBe(false);
    expect(cache.valid).toBe(false);
  });
});

describe('JointedBatch tight initial row capacity, dynamic growth, and dirty-upload skipping', () => {
  test('starts at 16 rows, grows cleanly 16 -> 32 -> 64 -> 256 without losing instances, disposes old textures, and skips unchanged uploads', () => {
    const finishes = createFinishes();
    const box = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const batch = new JointedBatch(
      'chassis',
      [{ key: 'torso', geometry: box, finish: 'plate', copies: 1, castShadow: true }],
      finishes,
      256,
    );
    try {
      expect(batch.rows).toBe(16);
      const tex16 = batch.tableTexture;
      expect(tex16.image.height).toBe(16);
      const dispose16 = vi.spyOn(tex16, 'dispose');
      const m = new THREE.Matrix4();
      const c = new THREE.Color(0x33aaee);

      const writeRows = (n: number, scaleX = 1) => {
        batch.begin();
        for (let i = 0; i < n; i++) {
          expect(batch.open(i === 10 ? 0.5 : 0, i === 10 ? 3 : 0, i < 12)).toBe(true);
          batch.place('torso', m.makeTranslation(i * scaleX, 0.5, -i), c);
        }
        batch.end();
      };

      writeRows(16);
      expect(batch.rows).toBe(16);
      expect(dispose16).not.toHaveBeenCalled();

      // Identical frame skips GPU DataTexture upload.
      const v16 = tex16.version;
      writeRows(16);
      expect(tex16.version).toBe(v16);

      // Growing 16 -> 32 disposes tex16.
      writeRows(17);
      expect(batch.rows).toBe(32);
      expect(dispose16).toHaveBeenCalledOnce();
      const tex32 = batch.tableTexture;
      expect(tex32.image.height).toBe(32);
      const dispose32 = vi.spyOn(tex32, 'dispose');

      // Growing 32 -> 64 disposes tex32.
      writeRows(33);
      expect(batch.rows).toBe(64);
      expect(dispose32).toHaveBeenCalledOnce();
      const tex64 = batch.tableTexture;
      expect(tex64.image.height).toBe(64);
      const dispose64 = vi.spyOn(tex64, 'dispose');

      // Growing 64 -> 256 disposes tex64 and preserves all 130 figures.
      writeRows(130, 2);
      expect(batch.count).toBe(130);
      expect(batch.rows).toBe(256);
      expect(batch.tableTexture.image.height).toBe(256);
      expect(dispose64).toHaveBeenCalledOnce();
      expect(batch.matrices('torso', 10)[0]?.elements[12]).toBeCloseTo(20, 5);
      expect(batch.light('torso', 10)).toBeCloseTo(0.5, 5);
      expect(batch.ailments('torso', 10)).toBe(3);
      expect(batch.matrices('torso', 129)[0]?.elements[12]).toBeCloseTo(258, 5);

      const v256 = batch.tableTexture.version;
      writeRows(130, 2);
      expect(batch.tableTexture.version).toBe(v256);

      for (let i = 130; i < 256; i++) expect(batch.open()).toBe(true);
      expect(batch.open()).toBe(false);
    } finally {
      batch.dispose();
      box.dispose();
      for (const m of Object.values(finishes)) m.dispose();
    }
  });
});

describe('bossWarmup post-warmup disposal', () => {
  test('detaches boss-warmup and disposes all SkinnedMesh skeletons after revealForWarmup -> restore', async () => {
    const fixture = makeSkinnedRigFixture();
    vi.spyOn(bossModels, 'loadBossModel').mockResolvedValue({
      spec: bossModels.BOSS_MODELS.corroded_noir,
      root: fixture.root,
      clips: [],
      dispose() {},
    });
    const group = new THREE.Group();
    const warmup = createBossWarmup(group, () => true);
    const sim = createSim({ scene: 'tenement', seed: 7, skipPrologue: true });
    try {
      await warmup.prepare(sim);
      const parked = group.getObjectByName(BOSS_WARMUP_NAME);
      expect(parked?.visible).toBe(false);
      const skelSpies: ReturnType<typeof vi.spyOn>[] = [];
      parked?.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) skelSpies.push(vi.spyOn(o.skeleton, 'dispose'));
      });
      expect(skelSpies.length).toBeGreaterThan(0);
      expect(releaseBossWarmup(group)).toBe(false);
      const restore = revealForWarmup(group);
      expect(parked?.visible).toBe(true);
      restore();
      expect(parked?.visible).toBe(false);
      expect(releaseBossWarmup(group)).toBe(true);
      expect(group.getObjectByName(BOSS_WARMUP_NAME)).toBeUndefined();
      for (const spy of skelSpies) expect(spy).toHaveBeenCalledOnce();

      await warmup.prepare(sim);
      warmup.releaseWarmup();
      expect(group.getObjectByName(BOSS_WARMUP_NAME)).toBeUndefined();
    } finally {
      warmup.dispose();
      destroySim(sim);
      fixture.mesh.geometry.dispose();
      fixture.baseMat.dispose();
      fixture.skeleton.dispose();
    }
  });
});

describe('Afterimages dead-ghost cleanup & matrixWorldAutoUpdate suppression', () => {
  test('avoids eager KayKit ghosts, disposes base ghosts on costume attach, toggles matrixWorldAutoUpdate, and eliminates array literals', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/game/view/actors/afterimage.ts'), 'utf8');
    expect(src).not.toContain('[this.ghosts, this.costumeGhosts]');

    const merged = makeMergedHeroFixture();
    const rigMat = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig(merged, rigMat);
    const ghostMat = createAfterimageMaterial(AFTERIMAGE.color);
    const afterimages = new Afterimages(merged, ghostMat, 'mid');
    const figureRoot = new THREE.Group();
    const cBone = new THREE.Bone();
    const cMat = new THREE.MeshBasicNodeMaterial();
    const { geo: cGeom, mesh: costumeMesh } = makeSkinnedBox(0.3, 1.0, 0.3, [cBone], cMat);
    figureRoot.add(cBone, costumeMesh);
    rig.root.add(figureRoot);
    try {
      expect(afterimages.group.children.length).toBe(0);
      afterimages.update(null, null, 0, 'mid');
      expect(afterimages.group.children.length).toBe(0);

      afterimages.update(rig, null, 0.1, 'mid');
      expect(afterimages.group.children.length).toBe(4);
      const baseSkelSpies: ReturnType<typeof vi.spyOn>[] = [];
      for (const child of afterimages.group.children) {
        expect(child.visible).toBe(false);
        expect(child.matrixWorldAutoUpdate).toBe(false);
        expect(child.matrixAutoUpdate).toBe(false);
        child.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) baseSkelSpies.push(vi.spyOn(o.skeleton, 'dispose'));
        });
      }

      rig.costume = costumeMesh;
      afterimages.update(rig, null, 0.2, 'mid');
      expect(afterimages.group.children.length).toBe(4);
      for (const spy of baseSkelSpies) expect(spy).toHaveBeenCalledOnce();

      afterimages.update(rig, 1, 1.0, 'mid');
      expect(afterimages.visibleCount).toBe(1);
      expect(afterimages.group.children.find((c) => c.visible)?.matrixWorldAutoUpdate).toBe(true);
      for (const c of afterimages.group.children.filter((x) => !x.visible))
        expect(c.matrixWorldAutoUpdate).toBe(false);

      afterimages.update(rig, null, 1.0 + AFTERIMAGE.life + 0.05, 'mid');
      expect(afterimages.visibleCount).toBe(0);
      for (const c of afterimages.group.children) expect(c.matrixWorldAutoUpdate).toBe(false);
    } finally {
      afterimages.dispose();
      ghostMat.dispose();
      cGeom.dispose();
      cMat.dispose();
      rig.dispose();
      rigMat.dispose();
      merged.geometry.dispose();
    }
  });
});

describe('Field motion', () => {
  test('stops discarded clips when several actions arrive before the next frame', () => {
    const merged = makeMergedHeroFixture();
    const clips = new Map<string, THREE.AnimationClip>();
    for (let i = 0; i < 6; i++) clips.set(String(i), new THREE.AnimationClip(String(i), 1, []));
    const material = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig({ ...merged, clips }, material);
    try {
      for (const name of clips.keys()) rig.play(name, 0.15);
      rig.update(0.1);
      expect(
        [...clips.values()].filter((c) => rig.mixer.clipAction(c).isRunning()).map((c) => c.name),
      ).toEqual(['5']);
    } finally {
      rig.dispose();
      material.dispose();
      merged.geometry.dispose();
    }
  });

  test('Carries stride between different clip lengths and resets pooled figures', () => {
    const merged = makeMergedHeroFixture();
    const walk = new THREE.AnimationClip('Walking_A', 2, []);
    const run = new THREE.AnimationClip('Running_A', 1, []);
    const hit = new THREE.AnimationClip('Hit', 0.35, []);
    const clips = new Map([walk, run, hit].map((c) => [c.name, c]));
    const material = new THREE.MeshBasicNodeMaterial();
    const rig = new CharacterRig({ ...merged, clips }, material);
    try {
      rig.loopPhase = 0.25;
      rig.play(walk.name, 0);
      rig.update(0.2);
      rig.play(run.name, 0.2);
      expect(rig.mixer.clipAction(run).time).toBeCloseTo(0.35);
      rig.update(0.05);
      expect(rig.mixer.clipAction(run).getEffectiveWeight()).toBeCloseTo(0.15625);
      rig.play(hit.name, 0.14, 1, true);
      rig.update(0.02);
      expect(rig.mixer.clipAction(hit).time).toBe(0);
      const weight = [...clips.values()].reduce(
        (v, c) => v + rig.mixer.clipAction(c).getEffectiveWeight(),
        0,
      );
      expect(weight).toBeCloseTo(1);
      rig.reset();
      rig.play(walk.name, 0);
      expect(rig.mixer.clipAction(walk).time).toBe(0);
    } finally {
      rig.dispose();
      material.dispose();
      merged.geometry.dispose();
    }
  });
});
