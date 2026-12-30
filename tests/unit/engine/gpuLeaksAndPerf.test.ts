/**
 * Regression tests for Collex-wmrl: standalone GPU attribute disposal, dropDrawn RenderObject
 * cleanup, outlines geometry fix, residencyTracker.remove(), DynamicDrawUsage elimination,
 * ascending TSL smoothstep edges, forceSinglePass materials, and zero-alloc CPU paths.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createAssetResidencyTracker } from '../../../src/engine/assets/memoryBudget';
import { residencyTracker, selectAssetScope } from '../../../src/engine/assets/residency';
import { createInput } from '../../../src/engine/input';
import { createTerminalHologramMaterial } from '../../../src/engine/materials/terminalHologram';
import { createAffixOverlays } from '../../../src/game/view/actors/affixOverlays';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { BossWatch, createBossFigure } from '../../../src/game/view/actors/bossFigure';
import { BOSS_MODELS, disposeBossModelCache, loadBossModel } from '../../../src/game/view/actors/bossModels';
import { BOSS_CLIPS } from '../../../src/game/view/actors/bossMotion';
import { createBossWarmup, releaseBossWarmup } from '../../../src/game/view/actors/bossWarmup';
import type { CharacterRig } from '../../../src/game/view/actors/character';
import { Drones } from '../../../src/game/view/actors/drones';
import { FigureBatches } from '../../../src/game/view/actors/figureBatches';
import { createHubNpcView, disposeSharedHubNpcCache } from '../../../src/game/view/actors/hubNpcView';
import { EnemyKits } from '../../../src/game/view/actors/kits';
import {
  createProvingDummiesRig,
  disposeSharedProvingDummyCache,
} from '../../../src/game/view/actors/provingDummies';
import { createWeaponMountRig, disposeSharedWeaponCache } from '../../../src/game/view/actors/weaponMounts';
import { createPhaseShiftShockwaveRenderer } from '../../../src/game/view/fx/bossTelegraphs/phaseShift/renderer';
import { DecalBatch } from '../../../src/game/view/fx/decals';
import { Drops } from '../../../src/game/view/fx/drops';
import { Projectiles } from '../../../src/game/view/fx/projectiles';
import { SectorFx } from '../../../src/game/view/fx/sectors';
import { playerPosition } from '../../../src/game/view/fx/sectors/frame';
import { PartBatch } from '../../../src/game/view/fx/sectors/partBatch';
import { SpriteBatch } from '../../../src/game/view/fx/sprites';
import { createBreakableHazardView } from '../../../src/game/view/level/breakableHazardView';
import { createFloorHazardView } from '../../../src/game/view/level/floorHazardView';
import { createFoundryHazardView } from '../../../src/game/view/level/foundryHazardView';
import { createHubLandmarksRig } from '../../../src/game/view/level/hubLandmarks';
import { createHubTelemetryWall } from '../../../src/game/view/level/hubTelemetryWall';
import { createHubWeaponRackRig } from '../../../src/game/view/level/hubWeaponRack';
import { QuadBatch } from '../../../src/game/view/level/kit/quadBatch';
import { createFixtures } from '../../../src/game/view/level/lights/fixturesView';
import { createProps } from '../../../src/game/view/level/props/propsView';
import { BodyBlobs } from '../../../src/game/view/wallVisibility/bodyBlobs';
import { WallOutlines } from '../../../src/game/view/wallVisibility/outlines';
import { createGalleryOpticView } from '../../../src/game/view/zones/galleryOpticView';
import { createHubGalleryView } from '../../../src/game/view/zones/hubGalleryView';
import { buildLevel } from '../../../src/sim/level';
import { observedEnemy, observeWorld } from '../../../src/sim/observations';
import {
  getLiveBossState,
  type LiveBossAttackTelegraph,
  registerLiveBoss,
} from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { must, type SimInternal } from '../../../src/sim/systems/internal';
import { createSector3ProgressState } from '../../../src/sim/systems/sector3Progress';
import { createHubGalleryState } from '../../../src/sim/systems/zones/hubGallery';
import { crewFromDisk } from '../fixtures/crewFiles';
import { refSim } from '../sim/helpers';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  disposeBossModelCache();
  disposeSharedWeaponCache();
  disposeSharedHubNpcCache();
  disposeSharedProvingDummyCache();
  selectAssetScope('core');
  residencyTracker.evictInactiveScopes('core');
});

describe('Task 1: standalone GPU BufferAttribute disposal', () => {
  test('foundryHazardView, galleryOpticView, hubNpcView, hubTelemetryWall, and hubWeaponRack dispose standalone attributes', async () => {
    const parent = new THREE.Group();
    const foundry = createFoundryHazardView(parent);
    const attrDispose = vi.spyOn(THREE.BufferAttribute.prototype, 'dispose');
    foundry.dispose();
    expect(
      attrDispose.mock.contexts.filter(
        (c) => c instanceof THREE.InstancedBufferAttribute && (c.itemSize === 4 || c.itemSize === 1),
      ).length,
    ).toBeGreaterThanOrEqual(3);
    attrDispose.mockRestore();

    const optic = createGalleryOpticView();
    const cores = optic.triptychGroup.getObjectByName('triptych_monolith_cores') as THREE.InstancedMesh;
    const alignedSpy = vi.spyOn(cores.userData.alignedAttr as THREE.BufferAttribute, 'dispose');
    const pulseSpy = vi.spyOn(cores.userData.pulseAttr as THREE.BufferAttribute, 'dispose');
    optic.dispose();
    expect(alignedSpy).toHaveBeenCalledOnce();
    expect(pulseSpy).toHaveBeenCalledOnce();

    await crewFromDisk();
    const npcView = createHubNpcView();
    const beaconSpy = vi.spyOn(npcView.beaconMesh.userData.intensityAttr as THREE.BufferAttribute, 'dispose');
    npcView.dispose();
    expect(beaconSpy).toHaveBeenCalledOnce();

    const wall = createHubTelemetryWall(parent);
    const litSpy = vi.spyOn(wall.plaquesMesh.userData.litAttr as THREE.BufferAttribute, 'dispose');
    wall.dispose();
    expect(litSpy).toHaveBeenCalledOnce();

    const rack = createHubWeaponRackRig();
    const unlockSpy = vi.spyOn(rack.slotBayMesh.userData.unlockAttr as THREE.BufferAttribute, 'dispose');
    const stateSpy = vi.spyOn(
      rack.calibrationPipsMesh.userData.stateAttr as THREE.BufferAttribute,
      'dispose',
    );
    const heatSpy = vi.spyOn(rack.calibrationPipsMesh.userData.heatAttr as THREE.BufferAttribute, 'dispose');
    rack.dispose();
    expect(unlockSpy).toHaveBeenCalledOnce();
    expect(stateSpy).toHaveBeenCalledOnce();
    expect(heatSpy).toHaveBeenCalledOnce();
  });

  test('SpriteBatch, DecalBatch, Drops, and Drones dispose all standalone instanced attributes', () => {
    const attrDispose = vi.spyOn(THREE.BufferAttribute.prototype, 'dispose');

    const sprites = new SpriteBatch(8, true, 'test');
    attrDispose.mockClear();
    sprites.dispose();
    expect(
      attrDispose.mock.contexts.filter(
        (c) => c instanceof THREE.InstancedBufferAttribute && c.itemSize === 4,
      ),
    ).toHaveLength(2);

    const decals = new DecalBatch(8, false, 'test');
    attrDispose.mockClear();
    decals.dispose();
    expect(
      attrDispose.mock.contexts.filter(
        (c) => c instanceof THREE.InstancedBufferAttribute && c.itemSize === 4,
      ),
    ).toHaveLength(3);

    const drops = new Drops((t) => createDropMaterial(t), 8, 8);
    attrDispose.mockClear();
    drops.dispose();
    expect(
      attrDispose.mock.contexts.filter(
        (c) => c instanceof THREE.InstancedBufferAttribute && (c.itemSize === 3 || c.itemSize === 4),
      ),
    ).toHaveLength(7);

    const drones = new Drones(8);
    attrDispose.mockClear();
    drones.dispose();
    expect(
      attrDispose.mock.contexts.filter(
        (c) => c instanceof THREE.InstancedBufferAttribute && c.itemSize === 4,
      ),
    ).toHaveLength(1);
  });
});

describe('Task 2: dropDrawn RenderObject cleanup & outlines.ts geometry fix', () => {
  test('BossFigure, bossWarmup, and weaponMounts dispatch dispose via dropDrawn', async () => {
    const root = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardNodeMaterial());
    root.add(mesh);
    const rig = {
      root: new THREE.Group(),
      lean: new THREE.Group(),
      afterUpdate: null,
    } as unknown as CharacterRig;
    rig.root.add(rig.lean);
    const figure = createBossFigure(
      { spec: BOSS_MODELS.corroded_noir, root, clips: [], dispose() {} },
      rig,
      1,
      true,
    );
    const bossDisposed = vi.fn();
    (figure.meshes[0] as THREE.Mesh & THREE.EventDispatcher<{ dispose: object }>).addEventListener(
      'dispose',
      bossDisposed,
    );
    figure.dispose();
    expect(bossDisposed).toHaveBeenCalledOnce();
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();

    const gltfScene = new THREE.Group();
    gltfScene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue({
      scene: gltfScene,
      animations: BOSS_CLIPS.map((n) => new THREE.AnimationClip(n, 1, [])),
    } as unknown as GLTF);
    const group = new THREE.Group();
    const sim = refSim(7);
    sim.level.theme = 'tenement';
    sim.level.tilesetId = 'corroded_noir';

    const attachMeshDisposeSpy = (obj: THREE.Object3D) => {
      const fn = vi.fn();
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh)
          (o as unknown as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', fn);
      });
      return fn;
    };

    const w1 = createBossWarmup(group, () => true);
    await w1.prepare(sim);
    const copy1 = group.getObjectByName('boss-warmup') as THREE.Group;
    const d1 = attachMeshDisposeSpy(copy1);
    copy1.visible = true;
    copy1.visible = false;
    expect(releaseBossWarmup(group)).toBe(true);
    expect(d1).toHaveBeenCalledOnce();
    w1.dispose();

    const w2 = createBossWarmup(group, () => true);
    await w2.prepare(sim);
    const d2 = attachMeshDisposeSpy(group.getObjectByName('boss-warmup') as THREE.Group);
    w2.releaseWarmup();
    expect(d2).toHaveBeenCalledOnce();
    w2.dispose();
    sim.world.destroy();

    const weaponRig = createWeaponMountRig();
    const firstWeaponMesh = weaponRig.slots.halberd.children.find(
      (c) => (c as THREE.Mesh).isMesh,
    ) as THREE.Mesh;
    const wd = vi.fn();
    (firstWeaponMesh as THREE.Mesh & THREE.EventDispatcher<{ dispose: object }>).addEventListener(
      'dispose',
      wd,
    );
    weaponRig.dispose();
    expect(wd).toHaveBeenCalledOnce();
    expect(weaponRig.group.children).toHaveLength(0);
  });

  test('WallOutlines uses passed outline geometry for non-skinned boss meshes and drops hidden copies on enter/dispose', () => {
    const sim = refSim(7);
    const level1 = sim.level;
    const level2 = buildLevel('tenement', 9, 0);
    const parent = new THREE.Group();
    const droneGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const markers = new DecalBatch(4, false, 'test');
    const outlines = new WallOutlines(parent, {
      batches: { shape: () => undefined },
      droneGeometry: droneGeo,
      markers,
      bossLines: [],
    });

    const bossMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial());
    const mergedOutlineGeo = new THREE.SphereGeometry(0.8);
    const eye = new THREE.Vector3(sim.level.start.x + 40, 1.5, sim.level.start.z + 40);
    const bossActor = {
      ent: 999,
      type: 'player',
      corpse: false,
      onScreen: true,
      dist2: 1,
      x: sim.level.start.x,
      z: sim.level.start.z,
      rig: { mesh: bossMesh },
      bossVisual: { meshes: [bossMesh], outline: mergedOutlineGeo },
    };

    outlines.begin(level1, eye);
    outlines.finish(sim, [bossActor]);
    const copyMesh = bossMesh.children.find((c) => c.name === 'behind-wall') as THREE.Mesh | undefined;
    expect(copyMesh?.geometry).toBe(mergedOutlineGeo);

    const disposedOnEnter = vi.fn();
    (copyMesh as THREE.Mesh & THREE.EventDispatcher<{ dispose: object }>).addEventListener(
      'dispose',
      disposedOnEnter,
    );
    outlines.begin(level1, eye);
    outlines.finish(sim, []);
    outlines.begin(level2, eye);
    expect(disposedOnEnter).toHaveBeenCalledOnce();
    expect(copyMesh?.parent).toBeNull();

    outlines.finish(sim, [bossActor]);
    const copyMesh2 = bossMesh.children.find((c) => c.name === 'behind-wall') as THREE.Mesh | undefined;
    const disposedOnDispose = vi.fn();
    (copyMesh2 as THREE.Mesh & THREE.EventDispatcher<{ dispose: object }>).addEventListener(
      'dispose',
      disposedOnDispose,
    );
    outlines.begin(level2, eye);
    outlines.finish(sim, []);
    outlines.dispose();
    expect(disposedOnDispose).toHaveBeenCalledOnce();
    expect(copyMesh2?.parent).toBeNull();

    markers.dispose();
    droneGeo.dispose();
    bossMesh.geometry.dispose();
    (bossMesh.material as THREE.Material).dispose();
    mergedOutlineGeo.dispose();
    sim.world.destroy();
  });
});

describe('Task 4: AssetResidencyTracker.remove() & disposeBossModelCache()', () => {
  test('remove() deletes entry without calling dispose(), and disposeBossModelCache() leaves zero zombie entries', async () => {
    const tracker = createAssetResidencyTracker('mid');
    const dispose = vi.fn();
    tracker.register({
      key: 'character:boss:test',
      kind: 'character',
      scope: 'sector-1',
      estimatedBytes: 1024 * 1024,
      dispose,
    });
    expect(tracker.remove('character:boss:test')).toBe(true);
    expect(tracker.remove('character:boss:test')).toBe(false);
    expect(dispose).not.toHaveBeenCalled();
    expect(tracker.has('character:boss:test')).toBe(false);
    expect(tracker.getStats().entryCount).toBe(0);

    const gltfScene = new THREE.Group();
    gltfScene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial()));
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce({
      scene: gltfScene,
      animations: [],
    } as unknown as GLTF);

    selectAssetScope('sector-1');
    const beforeCount = residencyTracker.getStats().entryCount;
    const spec = BOSS_MODELS.corroded_noir;
    expect(await loadBossModel(spec)).not.toBeNull();
    expect(residencyTracker.has(`character:boss:${spec.id}`)).toBe(true);

    disposeBossModelCache();
    expect(residencyTracker.has(`character:boss:${spec.id}`)).toBe(false);
    expect(residencyTracker.getStats().entryCount).toBe(beforeCount);
  });
});

describe('Task 5 & 6: StaticDrawUsage & ascending TSL smoothstep edges', () => {
  test('instanced attributes & matrices use StaticDrawUsage and zero DynamicDrawUsage remains in owned files', () => {
    const sprites = new SpriteBatch(8, true, 's');
    const decals = new DecalBatch(8, false, 'd');
    const drops = new Drops((t) => createDropMaterial(t), 8, 8);
    const drones = new Drones(8);
    const quad = new QuadBatch(4, [{ name: 'aLvl', size: 1, dynamic: true }]);
    const blobs = new BodyBlobs(new THREE.MeshBasicNodeMaterial());
    const proj = new Projectiles(createEnemyArsenalMaterial(), 8);
    const fig = new FigureBatches();
    fig.add({
      key: 'k',
      geometry: new THREE.BoxGeometry(),
      material: new THREE.MeshBasicNodeMaterial(),
      capacity: 4,
      tinted: true,
    });
    const parts = new PartBatch(
      'p',
      { a: new THREE.BoxGeometry().toNonIndexed() },
      new THREE.MeshBasicNodeMaterial(),
      4,
    );
    const parent = new THREE.Group();
    const foundry = createFoundryHazardView(parent);
    const breakable = createBreakableHazardView(parent);
    const floorHaz = createFloorHazardView(parent);
    const optic = createGalleryOpticView();
    const level = buildLevel('tenement', 7, 0);
    const props = createProps(level, new THREE.MeshStandardNodeMaterial());
    const fixtures = createFixtures(
      level,
      new THREE.MeshStandardNodeMaterial(),
      new THREE.MeshStandardNodeMaterial(),
    );
    try {
      for (const attr of [
        sprites.mesh.instanceMatrix,
        decals.mesh.instanceMatrix,
        drones.mesh.instanceMatrix,
        quad.geometry.getAttribute('aLvl') as THREE.BufferAttribute,
        blobs.mesh.instanceMatrix,
        proj.canisters.instanceMatrix,
        parts.mesh.instanceMatrix,
        parts.mesh.geometry.index,
        parts.mesh.geometry.getAttribute('iColor') as THREE.BufferAttribute,
        parts.mesh.geometry.getAttribute('iPart') as THREE.BufferAttribute,
      ]) {
        expect(attr?.usage).toBe(THREE.StaticDrawUsage);
      }
      const figMesh = fig.group.children[0] as THREE.InstancedMesh;
      expect(figMesh.instanceMatrix.usage).toBe(THREE.StaticDrawUsage);
      expect(figMesh.instanceColor?.usage).toBe(THREE.StaticDrawUsage);
      for (const root of [foundry.group, breakable.group, floorHaz.group, drops.group]) {
        root.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) expect(o.instanceMatrix.usage).toBe(THREE.StaticDrawUsage);
        });
      }
      const cores = optic.triptychGroup.getObjectByName('triptych_monolith_cores') as THREE.InstancedMesh;
      expect((cores.userData.alignedAttr as THREE.BufferAttribute).usage).toBe(THREE.StaticDrawUsage);
      expect((cores.userData.pulseAttr as THREE.BufferAttribute).usage).toBe(THREE.StaticDrawUsage);
      for (const m of props.meshes) {
        if (m instanceof THREE.InstancedMesh) expect(m.instanceMatrix.usage).toBe(THREE.StaticDrawUsage);
      }
      for (const m of fixtures.meshes) {
        const aLevel = m.geometry.getAttribute('aLevel') as THREE.BufferAttribute | undefined;
        if (aLevel) expect(aLevel.usage).toBe(THREE.StaticDrawUsage);
      }
    } finally {
      for (const d of [
        sprites,
        decals,
        drops,
        drones,
        quad,
        blobs,
        proj,
        fig,
        parts,
        foundry,
        breakable,
        floorHaz,
        optic,
        props,
        fixtures,
      ])
        d.dispose();
    }

    const dynamicCheckFiles = [
      'src/game/view/level/props/propsView.ts',
      'src/game/view/level/kit/quadBatch.ts',
      'src/game/view/level/lights/fixturesView.ts',
      'src/game/view/level/breakableHazardView.ts',
      'src/game/view/fx/sectors/partBatch.ts',
      'src/game/view/actors/figureBatches.ts',
      'src/game/view/fx/decals.ts',
      'src/game/view/fx/sprites.ts',
      'src/game/view/fx/drops.ts',
      'src/game/view/actors/drones.ts',
      'src/game/view/fx/worldText.ts',
      'src/game/view/level/foundryHazardView.ts',
      'src/game/view/zones/galleryOpticView.ts',
      'src/game/view/level/hubLandmarks/outpost1/lightboxes.ts',
      'src/game/view/level/hubLandmarks/outpost1/diorama.ts',
      'src/game/view/level/hubLandmarks/outpost2/diorama.ts',
    ];
    for (const rel of dynamicCheckFiles) {
      const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(src, rel).not.toContain('DynamicDrawUsage');
      expect(src, rel).not.toContain('instancedDynamicBufferAttribute');
    }
  });

  test('all 13 owned TSL shader files use strictly ascending smoothstep(lo, hi, x) edges', () => {
    const files = [
      'src/engine/fx/index.ts',
      'src/engine/materials/foundryZoneShaders.ts',
      'src/game/view/level/weather/rain.ts',
      'src/game/view/level/weather/splashes.ts',
      'src/game/view/level/lights/glowDecals.ts',
      'src/game/view/level/lights/fixtureMaterial.ts',
      'src/game/view/level/air/motes.ts',
      'src/game/view/level/contactLight.ts',
      'src/game/view/level/stations/portalVortex.ts',
      'src/game/view/level/breakableHazardView.ts',
      'src/game/view/level/hubLandmarks/outpost1/diorama.ts',
      'src/game/view/level/hubWeaponRack/pad.ts',
      'src/game/view/zones/hubGalleryView.ts',
    ];
    const numRe =
      /smoothstep\(\s*(?:float\()?\s*([0-9]+(?:\.[0-9]+)?)\s*\)?\s*,\s*(?:float\()?\s*([0-9]+(?:\.[0-9]+)?)\s*\)?\s*,/g;
    const symbolicRe = [
      /smoothstep\(\s*float\(WEATHER\.rainRadius\)\s*,/,
      /smoothstep\(\s*float\(H\)\s*,/,
      /smoothstep\(\s*R\s*,\s*R\s*\*/,
      /smoothstep\(\s*a\.w\.mul\(1\.2\)\s*,\s*float\(0\)/,
      /smoothstep\(\s*width\s*,\s*0\s*,/,
      /smoothstep\(\s*C\.foot\s*\*\s*1\.25\s*,\s*0\s*,/,
    ];
    for (const rel of files) {
      const src = readFileSync(resolve(process.cwd(), rel), 'utf8');
      for (const m of src.matchAll(numRe)) expect(Number(m[1]), `${rel}: ${m[0]}`).toBeLessThan(Number(m[2]));
      for (const re of symbolicRe) expect(src, `${rel} matched ${re}`).not.toMatch(re);
    }
  });
});

describe('Task 7: forceSinglePass, MeshStandardNodeMaterial, and zero-alloc CPU paths', () => {
  test('double-sided flat/additive transparent materials set forceSinglePass and crystal uses MeshStandardNodeMaterial', () => {
    const parent = new THREE.Group();
    const holo = createTerminalHologramMaterial({ accentHex: 0x18e0d0 });
    const drops = new Drops((t) => createDropMaterial(t), 4, 4);
    const affix = createAffixOverlays(
      parent,
      { reduceFlashing: false } as unknown as Parameters<typeof createAffixOverlays>[1],
      new Map(),
    );
    const foundry = createFoundryHazardView(parent);
    const floorHaz = createFloorHazardView(parent);
    const breakable = createBreakableHazardView(parent);
    const phaseShift = createPhaseShiftShockwaveRenderer({ parent });
    const dummies = createProvingDummiesRig(parent);
    const landmarks = createHubLandmarksRig(parent);
    const optic = createGalleryOpticView();
    const hubGallery = createHubGalleryView(
      createHubGalleryState(42, createSector3ProgressState({ outpost3Authorized: true })),
    );
    try {
      expect(holo.material.forceSinglePass).toBe(true);
      expect(optic.crystalMaterial).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(optic.crystalMaterial).not.toBeInstanceOf(THREE.MeshPhysicalNodeMaterial);
      for (const root of [parent, drops.group, optic.group, hubGallery.group]) {
        root.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const m = o.material;
          if (m instanceof THREE.Material && m.transparent && m.side === THREE.DoubleSide) {
            expect(m.forceSinglePass, `${o.name} (${m.name})`).toBe(true);
          }
        });
      }
    } finally {
      for (const d of [
        holo,
        drops,
        affix,
        foundry,
        floorHaz,
        breakable,
        phaseShift,
        dummies,
        landmarks,
        optic,
        hubGallery,
      ])
        d.dispose();
    }
  });

  test('pollGamepad, BossWatch.read, SectorFx/playerPosition, and EnemyKits.kitOf avoid per-frame allocations', () => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', { body: {}, activeElement: null });
    vi.stubGlobal('navigator', {
      getGamepads: () => [null, { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }],
    });
    const input = createInput(new EventTarget() as unknown as HTMLElement);
    const fromSpy = vi.spyOn(Array, 'from');
    try {
      input.pollGamepad();
      expect(fromSpy).not.toHaveBeenCalled();
      expect(input.pad.active).toBe(true);
      expect(Object.is(input.pad.moveY, 0)).toBe(true);
      expect(Object.is(input.pad.aimY, 0)).toBe(true);
    } finally {
      input.dispose();
      fromSpy.mockRestore();
    }

    const sim = refSim(7) as SimInternal;
    const boss = spawnEnemy(sim, 'understudy', 5, 5, {
      pack: 1,
      elite: true,
      level: 5,
      awake: true,
      angle: 0,
    });
    registerLiveBoss(sim, boss, { zoneId: 'corroded_noir' });
    const live = must(getLiveBossState(sim.world, boss));
    const watch = new BossWatch();
    const chase = { state: 'chase', steps: 0, speed: 0, attack: 0, windup: 0 } as const;
    const decals = new DecalBatch(8, false, 's');
    const sectorFx = new SectorFx(decals);
    const batches = new FigureBatches();
    const kits = new EnemyKits(batches, 8, () => {});
    try {
      live.activeAttackTelegraph = { progress: 0.3, active: true } as unknown as LiveBossAttackTelegraph;
      const first = watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 1);
      const firstCast = first.cast;
      live.activeAttackTelegraph = { progress: 0.7, active: true } as unknown as LiveBossAttackTelegraph;
      const second = watch.read(must(observedEnemy(observeWorld(sim), Number(boss))), chase, 2);
      expect(second).toBe(first);
      expect(second.cast).toBe(firstCast);
      expect(second.cast?.progress).toBe(0.7);

      const p1 = playerPosition(sim, 0);
      const p2 = playerPosition(sim, 0.5);
      expect(p1).not.toBeNull();
      expect(p2).toBe(p1);

      const frames: unknown[] = [];
      vi.spyOn(sectorFx.hazards, 'update').mockImplementation((f) => frames.push(f));
      sectorFx.update(sim, 0, 0);
      sectorFx.update(sim, 0.5, 1 / 60);
      expect(frames).toHaveLength(2);
      expect(frames[1]).toBe(frames[0]);

      (kits as unknown as { table: Record<string, string> }).table = { drone: 'test_drone' };
      (kits as unknown as { tableIds: Set<string> }).tableIds = new Set(['test_drone']);
      sim.sector2EntityMeta = { 1: { archetypeId: 'test_drone' } } as unknown as typeof sim.sector2EntityMeta;
      const valuesSpy = vi.spyOn(Object, 'values');
      kits.kitOf(sim, 1, 'drone');
      expect(valuesSpy).not.toHaveBeenCalled();
    } finally {
      kits.dispose();
      batches.dispose();
      sectorFx.dispose();
      decals.dispose();
      sim.world.destroy();
    }
  });
});
