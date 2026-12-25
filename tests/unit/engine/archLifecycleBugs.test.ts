/**
 * Regression tests for Wave 2D Three.js r188 lifecycle, disposal, and hot-path fixes:
 * - P0 #4: CharacterRig.dispose() disposes its SkinnedMesh skeleton bone texture
 * - P0 #2: sharedWeaponCache ref-counting across ActorsView HMR + live RigViewport
 * - P1 #8: statsOverlay and inspectorToggle async import/init disposal guards
 * - Neon PMREM environment disposal + strict isWebGLBackend boolean check
 * - Static matrix freezing (portalVortex, ComplianceTerminalView), galleryOpticView dirty/range sync,
 *   and bbox-first resolveLandmarkPlacement exact-winner parity
 */
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { residencyTracker, selectAssetScope } from '../../../src/engine/assets/residency';
import { BOSS_MODELS, disposeBossModelCache, loadBossModel } from '../../../src/game/view/actors/bossModels';
import { CharacterRig } from '../../../src/game/view/actors/character';
import type { MergedCharacter } from '../../../src/game/view/actors/rig';
import {
  acquireSharedWeaponCache,
  createWeaponMountRig,
  disposeSharedWeaponCache,
  getSharedWeaponCache,
  releaseSharedWeaponCache,
} from '../../../src/game/view/actors/weaponMounts';
import { disposeNeonEnvironment, neonEnvironment } from '../../../src/game/view/level/atmosphere/environment';
import {
  loadMergedLandmarkTemplate,
  resolveLandmarkPlacement,
} from '../../../src/game/view/level/stations/landmarkAnchor';
import { createLightWalls } from '../../../src/game/view/level/stations/lightWallView';
import { loadHubOperatorTemplate } from '../../../src/game/view/level/stations/operatorModel';
import { createPortalVortex } from '../../../src/game/view/level/stations/portalVortex';
import { loadHubStationTemplate } from '../../../src/game/view/level/stations/stationModels';
import { TILESETS } from '../../../src/game/view/level/tilesets';
import { createLevelUniforms } from '../../../src/game/view/level/uniforms';
import { createGalleryOpticView } from '../../../src/game/view/zones/galleryOpticView';
import { ComplianceTerminalView } from '../../../src/game/worldUi/terminalView';
import { HEX_DIRS, hexToWorld, worldToHex } from '../../../src/sim/core';
import { buildLevel, cellIndex, type Level, Tile } from '../../../src/sim/level';
import { createPolarizedPrismState, stepLaserPrismSystem } from '../../../src/sim/systems/laserPrism';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeMinimalMergedCharacter(): MergedCharacter {
  const root = new THREE.Group();
  const bone = new THREE.Bone();
  bone.name = 'root_bone';
  root.add(bone);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3),
  );
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4));
  geometry.setAttribute(
    'skinWeight',
    new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4),
  );

  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardNodeMaterial());
  mesh.name = 'body';
  mesh.bind(new THREE.Skeleton([bone]), new THREE.Matrix4());
  root.add(mesh);

  return {
    scene: root,
    geometry,
    map: null,
    clips: new Map(),
    height: 1,
    sourceMeshes: 1,
    triangles: 1,
  };
}

function bruteForceLandmarkPlacement(level: Level) {
  const gateStation = level.stations.find((s) => s.kind === 'gate');
  let focal: { room: (typeof level.rooms)[number] | null; x: number; z: number };
  if (gateStation) {
    const gh = worldToHex(gateStation.x, gateStation.z);
    const gr =
      level.rooms.find((r) => gh.col >= r.x && gh.col < r.x + r.w && gh.row >= r.y && gh.row < r.y + r.h) ??
      null;
    focal = { room: gr, x: gateStation.x, z: gateStation.z };
  } else {
    const pickRoom =
      level.rooms.find((r) => r.kind === 'exit') ??
      level.rooms.find((r) => r.anchor && r.kind !== 'start') ??
      level.rooms.find((r) => r.kind === 'boss' || r.kind === 'elite') ??
      null;
    if (pickRoom) {
      const c = hexToWorld(Math.floor(pickRoom.x + pickRoom.w / 2), Math.floor(pickRoom.y + pickRoom.h / 2));
      focal = { room: pickRoom, x: c.x, z: c.z };
    } else {
      const es = level.stations.find((s) => s.kind === 'exit');
      if (es) focal = { room: null, x: es.x, z: es.z };
      else if (level.rooms[0]) {
        const r = level.rooms[0];
        const c = hexToWorld(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2));
        focal = { room: r, x: c.x, z: c.z };
      } else {
        focal = { room: null, x: level.exit.x, z: level.exit.z };
      }
    }
  }
  const startHex = worldToHex(level.start.x, level.start.z);
  const anyCloser = (x: number, z: number, min: number, pts: readonly { x: number; z: number }[]) =>
    min > 0 && pts.some((p) => Math.hypot(x - p.x, z - p.z) < min);

  const pass = (ms: number, mst: number, mp: number, msp: number) => {
    let bestScore = Number.NEGATIVE_INFINITY;
    let best: { x: number; z: number; rotY: number } | null = null;
    for (let row = 0; row < level.h; row++) {
      for (let col = 0; col < level.w; col++) {
        if (level.tiles[cellIndex(level, col, row)] !== Tile.FLOOR) continue;
        if (col === startHex.col && row === startHex.row) continue;
        const pos = hexToWorld(col, row);
        if (Math.hypot(pos.x - level.start.x, pos.z - level.start.z) < ms) continue;
        let floorN = 0;
        let wallN = 0;
        const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
        for (let d = 0; d < 6; d++) {
          const [dc, dr] = dirs[d] as readonly [number, number];
          const nc = col + dc;
          const nr = row + dr;
          if (nc < 0 || nr < 0 || nc >= level.w || nr >= level.h) wallN++;
          else if (level.tiles[cellIndex(level, nc, nr)] === Tile.FLOOR) floorN++;
          else wallN++;
        }
        const fd = Math.hypot(pos.x - focal.x, pos.z - focal.z);
        let score = -Math.abs(fd - 3.2) * 2.0;
        if (
          focal.room &&
          col >= focal.room.x &&
          col < focal.room.x + focal.room.w &&
          row >= focal.room.y &&
          row < focal.room.y + focal.room.h
        ) {
          score += 6.0;
        }
        if (wallN >= 1 && wallN <= 3) score += 3.0;
        if (floorN >= 3) score += 2.0;
        else if (floorN <= 1) score -= 4.0;
        if (score <= bestScore) continue;
        if (anyCloser(pos.x, pos.z, mst, level.stations)) continue;
        if (anyCloser(pos.x, pos.z, mp, level.props)) continue;
        if (anyCloser(pos.x, pos.z, msp, level.spawns)) continue;
        bestScore = score;
        best = { x: pos.x, z: pos.z, rotY: Math.atan2(focal.x - pos.x, focal.z - pos.z) };
      }
    }
    return best;
  };
  return pass(3.0, 2.2, 1.3, 1.3) ?? pass(2.5, 1.4, 0, 0) ?? pass(1.5, 0, 0, 0);
}

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedWeaponCache();
  disposeBossModelCache();
  selectAssetScope('core');
  residencyTracker.evictInactiveScopes('core');
});

describe('P0 #4: CharacterRig skeleton disposal', () => {
  test('CharacterRig.dispose() calls this.mesh.skeleton.dispose()', () => {
    const merged = makeMinimalMergedCharacter();
    const mat = new THREE.MeshStandardNodeMaterial();
    const rig = new CharacterRig(merged, mat);
    const skeletonDispose = vi.spyOn(rig.mesh.skeleton, 'dispose');

    rig.dispose();

    expect(skeletonDispose).toHaveBeenCalledOnce();
    merged.geometry.dispose();
    mat.dispose();
  });
});

describe('P0 #2: sharedWeaponCache ref-counting across ActorsView and RigViewport', () => {
  test('ActorsView calling disposeSharedWeaponCache() does not destroy a live RigViewport weapon cache until the rig disposes', () => {
    const previewRig = createWeaponMountRig();
    const liveCache = getSharedWeaponCache();
    const expectedGeos = liveCache.uniqueGeometries.size;
    const expectedMats = Object.keys(liveCache.materials).length;

    const geoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    // Simulate ActorsView.dispose() on HMR while RigViewport is still mounted.
    disposeSharedWeaponCache();
    expect(geoDispose).not.toHaveBeenCalled();
    expect(matDispose).not.toHaveBeenCalled();
    expect(getSharedWeaponCache()).toBe(liveCache);

    // Live RigViewport continues switching weapons safely.
    previewRig.syncWeapon('rifle');
    expect(previewRig.currentWeapon()).toBe('rifle');
    expect(previewRig.slots.rifle.visible).toBe(true);

    // Once RigViewport disposes its rig (last consumer), shared cache frees cleanly.
    previewRig.dispose();
    expect(geoDispose).toHaveBeenCalledTimes(expectedGeos);
    expect(matDispose).toHaveBeenCalledTimes(expectedMats);
  });

  test('explicit acquireSharedWeaponCache/releaseSharedWeaponCache keeps cache warm across rig churn until all holders release', () => {
    const held = acquireSharedWeaponCache();
    const expectedGeos = held.uniqueGeometries.size;
    const expectedMats = Object.keys(held.materials).length;

    const geoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    const previewRig = createWeaponMountRig();
    previewRig.dispose();

    // ActorsView still holds a ref, so cache stays live for instant reuse.
    expect(geoDispose).not.toHaveBeenCalled();
    expect(matDispose).not.toHaveBeenCalled();
    expect(getSharedWeaponCache()).toBe(held);

    // Releasing the final ref disposes all shared resources once.
    releaseSharedWeaponCache();
    expect(geoDispose).toHaveBeenCalledTimes(expectedGeos);
    expect(matDispose).toHaveBeenCalledTimes(expectedMats);
  });
});

describe('P1 #8: statsOverlay and inspectorToggle async disposal guards', () => {
  test('createStatsOverlay skips stats.init and DOM append when disposed before stats-gl resolves, and cleans up on normal dispose', async () => {
    const initSpy = vi.fn().mockImplementation(async (renderer: { info?: { reset?: () => void } }) => {
      const prev = renderer.info?.reset;
      if (renderer.info && prev) {
        renderer.info.reset = () => prev();
      }
    });
    const disposeSpy = vi.fn();
    const removeSpy = vi.fn();
    const appendSpy = vi.fn();

    const makeFakeElement = () => ({
      style: {} as Record<string, string>,
      dataset: {} as Record<string, string>,
      textContent: '',
      appendChild: vi.fn(),
      remove: removeSpy,
    });

    const statsGate = deferred<void>();
    vi.resetModules();
    vi.doMock('stats-gl', async () => {
      await statsGate.promise;
      return {
        default: class FakeStats {
          dom = makeFakeElement();
          init = initSpy;
          update = vi.fn();
          dispose = disposeSpy;
        },
      };
    });

    const prevDocument = globalThis.document;
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        createElement: () => makeFakeElement(),
        body: { appendChild: appendSpy },
      },
    });

    try {
      const { createStatsOverlay } = await import('../../../src/engine/statsOverlay');
      const originalReset = vi.fn();
      const renderer = { info: { reset: originalReset } } as unknown as THREE.WebGPURenderer;

      // Case 1: disposed BEFORE dynamic import resolves -> never initializes or appends DOM.
      const raced = createStatsOverlay(renderer, true);
      raced.dispose();
      statsGate.resolve();
      await vi.waitFor(() => new Promise((r) => setTimeout(r, 0)));
      expect(initSpy).not.toHaveBeenCalled();
      expect(appendSpy).not.toHaveBeenCalled();

      // Case 2: normal mount then dispose -> stats.dispose() called and renderer.info.reset restored.
      const normal = createStatsOverlay(renderer, true);
      await vi.waitFor(() => expect(appendSpy).toHaveBeenCalledOnce());
      expect(initSpy).toHaveBeenCalledOnce();
      expect(renderer.info.reset).not.toBe(originalReset);

      normal.dispose();
      expect(disposeSpy).toHaveBeenCalledOnce();
      expect(removeSpy).toHaveBeenCalledOnce();
      expect(renderer.info.reset).toBe(originalReset);
    } finally {
      Object.defineProperty(globalThis, 'document', { configurable: true, value: prevDocument });
      vi.doUnmock('stats-gl');
      vi.resetModules();
    }
  });

  test('bindInspectorToggle does not attach after unbind() if dynamic import resolves late', async () => {
    const inspectorGate = deferred<void>();
    const ctorSpy = vi.fn();

    vi.resetModules();
    vi.doMock('three/addons/inspector/Inspector.js', async () => {
      await inspectorGate.promise;
      return {
        Inspector: class FakeInspector {
          constructor() {
            ctorSpy();
          }
        },
      };
    });

    try {
      const { gameBus: freshBus } = await import('../../../src/engine/bus');
      const { bindInspectorToggle } = await import('../../../src/engine/inspectorToggle');
      const original = { name: 'original' };
      const renderer = { inspector: original, backend: {} } as unknown as THREE.WebGPURenderer;
      const unbind = bindInspectorToggle(renderer, true);

      freshBus.emit('debug:inspector', true);
      unbind();

      inspectorGate.resolve();
      await new Promise((r) => setTimeout(r, 0));

      expect(ctorSpy).not.toHaveBeenCalled();
      expect(renderer.inspector).toBe(original);
    } finally {
      vi.doUnmock('three/addons/inspector/Inspector.js');
      vi.resetModules();
    }
  });
});

describe('Neon PMREM environment disposal and backend detection', () => {
  test('disposeNeonEnvironment disposes cached RenderTarget and respects explicit isWebGLBackend boolean', () => {
    const targets: THREE.RenderTarget[] = [];
    const fromSceneArgs: number[] = [];

    const fromSceneSpy = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'fromScene')
      .mockImplementation((_scene, sigma = 0) => {
        fromSceneArgs.push(sigma);
        const rt = new THREE.RenderTarget(4, 4);
        targets.push(rt);
        return rt as unknown as THREE.CubeRenderTarget;
      });
    vi.spyOn(THREE.PMREMGenerator.prototype, 'dispose').mockImplementation(() => {});

    // WebGPU backend with explicit `isWebGLBackend: false` must NOT be misclassified as WebGL.
    const webgpuRenderer = { backend: { isWebGLBackend: false } } as unknown as THREE.WebGPURenderer;
    const rt1 = neonEnvironment(webgpuRenderer);
    expect(neonEnvironment(webgpuRenderer)).toBe(rt1);
    expect(fromSceneArgs[0]).toBeGreaterThan(0);

    const rtDispose = vi.spyOn(rt1, 'dispose');
    disposeNeonEnvironment(webgpuRenderer);
    expect(rtDispose).toHaveBeenCalledOnce();

    // Idempotent second call does nothing.
    disposeNeonEnvironment(webgpuRenderer);
    expect(rtDispose).toHaveBeenCalledOnce();

    // WebGL backend gets sigma = 0.
    const webglRenderer = { backend: { isWebGLBackend: true } } as unknown as THREE.WebGPURenderer;
    neonEnvironment(webglRenderer);
    expect(fromSceneArgs[1]).toBe(0);
    disposeNeonEnvironment(webglRenderer);

    // Calling neonEnvironment again after disposal creates a fresh target.
    const rt3 = neonEnvironment(webgpuRenderer);
    expect(rt3).not.toBe(rt1);
    disposeNeonEnvironment(webgpuRenderer);

    expect(fromSceneSpy).toHaveBeenCalledTimes(3);
  });
});

describe('Static matrix freezing, GalleryOpticView dirty/range sync, and Landmark bbox-first parity', () => {
  test('portalVortex and ComplianceTerminalView freeze static matrices', () => {
    const hub = buildLevel('hub', 7, 0);
    const u = createLevelUniforms();
    const vortex = createPortalVortex(hub, u, TILESETS.projection_sanctuary);
    expect(vortex.mesh).not.toBeNull();
    expect(vortex.mesh?.matrixAutoUpdate).toBe(false);
    vortex.dispose();

    const terminal = new ComplianceTerminalView();
    expect(terminal.group.matrixAutoUpdate).toBe(false);
    expect(terminal.casingMesh.matrixAutoUpdate).toBe(false);
    expect(terminal.screenMesh.matrixAutoUpdate).toBe(false);
    expect(terminal.beaconMesh.matrixAutoUpdate).toBe(false);
    terminal.dispose();
  });

  test('galleryOpticView hides empty laserBeamMesh, uploads tight updateRanges, and skips redundant uploads', () => {
    const view = createGalleryOpticView();
    expect(view.laserBeamMesh.visible).toBe(false);

    const state = stepLaserPrismSystem(createPolarizedPrismState(77), [], 6).state;
    const beamCount = state.beams.length;
    expect(beamCount).toBeGreaterThan(0);

    view.updatePrism(state, 0.1);
    expect(view.laserBeamMesh.visible).toBe(true);
    expect(view.laserBeamMesh.count).toBe(beamCount);
    expect(view.laserBeamMesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: beamCount * 16 }]);

    const versionAfterFirst = view.laserBeamMesh.instanceMatrix.version;
    view.updatePrism(state, 0.2);
    expect(view.laserBeamMesh.instanceMatrix.version).toBe(versionAfterFirst);

    view.updatePrism({ ...state, beams: [] }, 0.3);
    expect(view.laserBeamMesh.visible).toBe(false);
    expect(view.laserBeamMesh.count).toBe(0);
    view.dispose();
  });

  test('bbox-first resolveLandmarkPlacement returns the exact same winner as full-grid search', () => {
    const levels = [
      buildLevel('hub', 7, 0),
      buildLevel('tenement', 1, 0),
      buildLevel('tenement', 3, 0),
      buildLevel('tenement', 7, 1),
      buildLevel('tenement', 19, 2),
      buildLevel('foundry', 11, 0),
      buildLevel('stacks', 23, 0),
    ];
    for (const level of levels) {
      expect(resolveLandmarkPlacement(level)).toEqual(bruteForceLandmarkPlacement(level));
    }
  });
});

describe('P0 #5 & P1 #6: GLTF source disposal, boss residency eviction, and lightWallView mural cache', () => {
  test('bossModels disposes replaced GLTF materials & dropped textures and evicts via residencyTracker', async () => {
    const keptMap = new THREE.Texture();
    keptMap.image = { width: 128, height: 128 };
    const droppedAo = new THREE.Texture();
    droppedAo.image = { width: 64, height: 64 };
    const origMat = new THREE.MeshStandardMaterial({ map: keptMap, aoMap: droppedAo });
    const geo = new THREE.BoxGeometry(1, 2, 1);

    const origMatDispose = vi.spyOn(origMat, 'dispose');
    const droppedAoDispose = vi.spyOn(droppedAo, 'dispose');
    const keptMapDispose = vi.spyOn(keptMap, 'dispose');
    const geoDispose = vi.spyOn(geo, 'dispose');

    const gltfScene = new THREE.Group();
    gltfScene.add(new THREE.Mesh(geo, origMat));
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce({
      scene: gltfScene,
      animations: [],
    } as unknown as GLTF);

    selectAssetScope('sector-1');
    const spec = BOSS_MODELS.corroded_noir;
    const tpl = await loadBossModel(spec);
    expect(tpl).not.toBeNull();

    // Replaced GLTF material and unused texture disposed immediately; kept texture & geometry stay live.
    expect(origMatDispose).toHaveBeenCalledOnce();
    expect(droppedAoDispose).toHaveBeenCalledOnce();
    expect(keptMapDispose).not.toHaveBeenCalled();
    expect(geoDispose).not.toHaveBeenCalled();
    expect(residencyTracker.has(`character:boss:${spec.id}`)).toBe(true);

    // Switching away evicts the boss template and frees its GPU buffers & textures cleanly.
    selectAssetScope('sector-2');
    residencyTracker.evictInactiveScopes('sector-2');
    expect(residencyTracker.has(`character:boss:${spec.id}`)).toBe(false);
    expect(geoDispose).toHaveBeenCalledOnce();
    expect(keptMapDispose).toHaveBeenCalledOnce();
  });

  test('stationModels and landmarkAnchor dispose source GLTF geometries and materials after merging', async () => {
    const stationTex = new THREE.Texture();
    stationTex.image = { width: 64, height: 64 };
    const stationGeo = new THREE.BoxGeometry(1, 1, 1);
    const stationMat = new THREE.MeshStandardMaterial({ map: stationTex });
    const sGeoDispose = vi.spyOn(stationGeo, 'dispose');
    const sMatDispose = vi.spyOn(stationMat, 'dispose');
    const sTexDispose = vi.spyOn(stationTex, 'dispose');
    const stationScene = new THREE.Group();
    stationScene.add(new THREE.Mesh(stationGeo, stationMat));

    const landmarkGeo = new THREE.BoxGeometry(1, 2, 1);
    const landmarkMat = new THREE.MeshStandardMaterial({ color: 0x334455 });
    const lGeoDispose = vi.spyOn(landmarkGeo, 'dispose');
    const lMatDispose = vi.spyOn(landmarkMat, 'dispose');
    const landmarkScene = new THREE.Group();
    landmarkScene.add(new THREE.Mesh(landmarkGeo, landmarkMat));

    vi.spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockResolvedValueOnce({ scene: stationScene, animations: [] } as unknown as GLTF)
      .mockResolvedValueOnce({ scene: landmarkScene, animations: [] } as unknown as GLTF);

    selectAssetScope('sector-1');
    const st = await loadHubStationTemplate('grit_station_workbench');
    expect(st).not.toBeNull();
    expect(sGeoDispose).toHaveBeenCalledOnce();
    expect(sMatDispose).toHaveBeenCalledOnce();
    expect(sTexDispose).not.toHaveBeenCalled();

    const lm = await loadMergedLandmarkTemplate('/assets/landmarks/test_disposal_pylon.glb');
    expect(lm).not.toBeNull();
    expect(lGeoDispose).toHaveBeenCalledOnce();
    expect(lMatDispose).toHaveBeenCalledOnce();
  });

  test('operatorModel disposes source GLTF geometries, materials, skeletons, and intermediate geometries', async () => {
    const bones = ['Chest', 'Arm_L', 'ForeArm_L', 'Arm_R', 'ForeArm_R'].map((name) => {
      const b = new THREE.Bone();
      b.name = name;
      return b;
    });
    const biGeo = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(
          new Float32Array([
            0.2, 1.2, 0, 0.2, 0.9, 0, -0.2, 1.2, 0, -0.2, 0.9, 0, 0.2, 1.0, 0.1, -0.2, 1.0, 0.1,
          ]),
          3,
        ),
      );
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(18).fill(1), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(12), 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(24), 4));
      const w = new Float32Array(24);
      for (let i = 0; i < 6; i++) w[i * 4] = 1;
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
      return g;
    };

    const clothTex = new THREE.Texture();
    clothTex.image = { width: 64, height: 64 };
    const screenTex = new THREE.Texture();
    screenTex.image = { width: 64, height: 64 };
    const clothMat = new THREE.MeshStandardMaterial({ map: clothTex });
    const screenMat = new THREE.MeshStandardMaterial({ emissiveMap: screenTex });

    const armsGeo = biGeo();
    const handsGeo = biGeo();
    const armsMesh = new THREE.SkinnedMesh(armsGeo, clothMat);
    armsMesh.name = 'arms_upper';
    armsMesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
    const handsMesh = new THREE.SkinnedMesh(handsGeo, screenMat);
    handsMesh.name = 'hands_mono';
    handsMesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());

    const armsGeoDispose = vi.spyOn(armsGeo, 'dispose');
    const handsGeoDispose = vi.spyOn(handsGeo, 'dispose');
    const clothMatDispose = vi.spyOn(clothMat, 'dispose');
    const screenMatDispose = vi.spyOn(screenMat, 'dispose');
    const armsSkelDispose = vi.spyOn(armsMesh.skeleton, 'dispose');
    const handsSkelDispose = vi.spyOn(handsMesh.skeleton, 'dispose');
    const protoGeoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');

    const opScene = new THREE.Group();
    opScene.add(armsMesh, handsMesh);
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce({
      scene: opScene,
      animations: [new THREE.AnimationClip('Idle', 1, [])],
    } as unknown as GLTF);

    selectAssetScope('sector-1');
    const op = await loadHubOperatorTemplate('op_optics_tech');
    expect(op).not.toBeNull();
    expect(armsGeoDispose).toHaveBeenCalledOnce();
    expect(handsGeoDispose).toHaveBeenCalledOnce();
    expect(clothMatDispose).toHaveBeenCalledOnce();
    expect(screenMatDispose).toHaveBeenCalledOnce();
    expect(armsSkelDispose).toHaveBeenCalledOnce();
    expect(handsSkelDispose).toHaveBeenCalledOnce();
    // 2 intermediate `src` geos inside skinnedPart + 2 merged `parts` geos = 4 prototype disposes (+ 2 own-spied source geos = 6 total).
    expect(protoGeoDispose).toHaveBeenCalledTimes(4);
  });

  test('lightWallView caches mural textures in residencyTracker and skips spill uploads when levels are unchanged', async () => {
    const muralTex = new THREE.Texture();
    muralTex.image = { width: 256, height: 256 };
    const muralDispose = vi.spyOn(muralTex, 'dispose');
    const loadSpy = vi
      .spyOn(THREE.TextureLoader.prototype, 'loadAsync')
      .mockResolvedValue(muralTex as unknown as THREE.Texture<HTMLImageElement>);

    const level = buildLevel('tenement', 1, 0);
    const u = createLevelUniforms();
    const mask = new THREE.DataTexture(new Uint8Array(4).fill(255), 1, 1);

    selectAssetScope('sector-1');
    const first = await createLightWalls(level, TILESETS.corroded_noir, u, mask, { lively: true });
    expect(first).not.toBeNull();
    expect(loadSpy).toHaveBeenCalledTimes(1);

    // Calling update with identical (time, calm) skips redundant GPU attribute upload.
    const spillMesh = first?.meshes[1];
    const aLevel = spillMesh?.geometry.getAttribute('aLevel') as THREE.BufferAttribute | undefined;
    first?.update(1.25, true);
    const v1 = aLevel?.version;
    first?.update(1.25, true);
    expect(aLevel?.version).toBe(v1);

    // Disposing first light walls keeps cached mural alive for reuse on next level load.
    first?.dispose();
    expect(muralDispose).not.toHaveBeenCalled();

    const second = await createLightWalls(level, TILESETS.corroded_noir, u, mask, { lively: true });
    expect(second).not.toBeNull();
    expect(loadSpy).toHaveBeenCalledTimes(1);
    second?.dispose();

    // Evicting sector-1 disposes the cached mural texture cleanly.
    selectAssetScope('sector-2');
    residencyTracker.evictInactiveScopes('sector-2');
    expect(muralDispose).toHaveBeenCalledOnce();
    mask.dispose();
  });
});
