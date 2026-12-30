/**
 * Draw-call batching & clean disposal verification across all Outpost-04 Hub & Sector III views:
 *  - hubGalleryView (Outpost III): static geometry merges + instanced plinth crystals + frozen static subtree
 *  - galleryOpticView (Sector III): instanced prisms, pedestals, emitters, monoliths, gate pylons, flora & arches
 *  - hubNpcView (Outpost-04 crew): 1 BatchedMesh (bodies with lamps) + 1 beacon InstancedMesh
 *  - hubWeaponRack (Outpost-04 rack): 2 merged weapon silhouette meshes + merged pad bezel + 5x1 DataTexture
 *  - hubTelemetryWall (Outpost-04 wall): 1 instanced plaques mesh + 1 instanced seals mesh
 */
import * as THREE from 'three/webgpu';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  createHubNpcView,
  disposeSharedHubNpcCache,
  type HubNpcPose,
} from '../../../src/game/view/actors/hubNpcView';
import { createHubTelemetryWall } from '../../../src/game/view/level/hubTelemetryWall';
import { createHubWeaponRackRig } from '../../../src/game/view/level/hubWeaponRack';
import { createGalleryOpticView } from '../../../src/game/view/zones/galleryOpticView';
import { createHubGalleryView } from '../../../src/game/view/zones/hubGalleryView';
import { createWeaponRackState } from '../../../src/sim/items/weaponRack';
import { HUB_CREW_CAST } from '../../../src/sim/npc/crewCast';
import {
  createDebriefTracker,
  SECTOR_01_ZONE_IDS,
  snapshotDebriefBeacons,
  unlockOperatorDebrief,
} from '../../../src/sim/npc/hubProgression';
import { createPolarizedPrismState, stepLaserPrismSystem } from '../../../src/sim/systems/laserPrism';
import { createSector3ProgressState } from '../../../src/sim/systems/sector3Progress';
import { createHubGalleryState } from '../../../src/sim/systems/zones/hubGallery';
import {
  activateTriptychMonolith,
  createTriptychMonolithState,
  generateBloomGalleryLayout,
  TRIPTYCH_MONOLITH_IDS,
} from '../../../src/sim/systems/zones/opticZones';
import { crewFromDisk } from '../fixtures/crewFiles';

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });
  return meshes;
}

beforeAll(crewFromDisk);
afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedHubNpcCache();
});

describe('Hub & Sector III draw-call batching budgets and clean disposal', () => {
  test('hubGalleryView collapses static stone/metal/trim parts + instanced plinth crystals to <= 9 draw calls', () => {
    const progress = createSector3ProgressState({ outpost3Authorized: true });
    const state = createHubGalleryState(42, progress);
    const view = createHubGalleryView(state);

    const meshes = collectMeshes(view.group);
    // 3 merged static batches + 1 instanced plinth crystals + 1 screen + 1 beacon + 3 portal veils = 9 (down from 35)
    expect(meshes).toHaveLength(9);

    expect(view.landmarkGroup.getObjectByName('hub_gallery_static_stone')).toBeInstanceOf(THREE.Mesh);
    expect(view.landmarkGroup.getObjectByName('hub_gallery_static_metal')).toBeInstanceOf(THREE.Mesh);
    expect(view.landmarkGroup.getObjectByName('hub_gallery_static_trim')).toBeInstanceOf(THREE.Mesh);
    const crystals = view.landmarkGroup.getObjectByName('hub_gallery_plinth_crystals') as THREE.InstancedMesh;
    expect(crystals).toBeInstanceOf(THREE.InstancedMesh);
    expect(crystals.count).toBe(4);

    // Static groups & merged meshes are frozen; spinning terminal beacon stays dynamic.
    expect(view.group.matrixAutoUpdate).toBe(false);
    expect(view.landmarkGroup.matrixAutoUpdate).toBe(false);
    const dynamicNodes: THREE.Object3D[] = [];
    view.group.traverse((o) => {
      if (o.matrixAutoUpdate) dynamicNodes.push(o);
    });
    expect(dynamicNodes).toHaveLength(1);
    expect(dynamicNodes[0]?.userData.dynamicMatrix).toBe(true);

    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    view.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(1);
    view.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(1);
  });

  test('galleryOpticView collapses prism, triptych, and bloom zones into minimal InstancedMeshes', () => {
    const bloomA = generateBloomGalleryLayout(42);
    const bloomB = generateBloomGalleryLayout(99);
    const view = createGalleryOpticView({ bloomLayout: bloomA });

    const prismState = stepLaserPrismSystem(createPolarizedPrismState(77), [], 6).state;
    view.updatePrism(prismState, 0.5);
    const prismMeshes = collectMeshes(view.prismGroup);
    // mirrorFloor + pedestals + crystals + emitters + laserBeams = 5 meshes total
    expect(prismMeshes).toHaveLength(5);
    const pedestals = view.prismGroup.getObjectByName('polarized_prism_pedestals') as THREE.InstancedMesh;
    const crystals = view.prismGroup.getObjectByName('polarized_prism_crystals') as THREE.InstancedMesh;
    const emitters = view.prismGroup.getObjectByName('polarized_prism_emitters') as THREE.InstancedMesh;
    expect(pedestals.count).toBe(prismState.prisms.length);
    expect(crystals.count).toBe(prismState.prisms.length);
    expect(emitters.count).toBe(prismState.emitters.filter((e) => e.active).length);

    // Steady-state prism sync performs zero redundant instanceMatrix uploads.
    const pedVer = pedestals.instanceMatrix.version;
    const cryVer = crystals.instanceMatrix.version;
    const emVer = emitters.instanceMatrix.version;
    view.updatePrism(prismState, 0.6);
    expect(pedestals.instanceMatrix.version).toBe(pedVer);
    expect(crystals.instanceMatrix.version).toBe(cryVer);
    expect(emitters.instanceMatrix.version).toBe(emVer);

    // Triptych Monolith: bodies + cores + gatePylons + lightWallBarrier = 4 meshes (down from 9)
    let triptych = createTriptychMonolithState(42);
    const firstPanel = triptych.requiredSequence[0] ?? 'left_panel';
    triptych = activateTriptychMonolith(triptych, firstPanel).state;
    view.updateTriptych(triptych, 0.5);
    const triptychMeshes = collectMeshes(view.triptychGroup);
    expect(triptychMeshes).toHaveLength(4);
    const monoBodies = view.triptychGroup.getObjectByName('triptych_monolith_bodies') as THREE.InstancedMesh;
    const monoCores = view.triptychGroup.getObjectByName('triptych_monolith_cores') as THREE.InstancedMesh;
    expect(monoBodies.count).toBe(3);
    expect(monoCores.count).toBe(3);
    const alignedAttr = monoCores.userData.alignedAttr as THREE.InstancedBufferAttribute;
    expect([alignedAttr.getX(0), alignedAttr.getX(1), alignedAttr.getX(2)]).toEqual(
      TRIPTYCH_MONOLITH_IDS.map((id) => (id === firstPanel ? 1 : 0)),
    );

    // Bloom Gallery: 2 InstancedMeshes regardless of 20+ flora & arch instances
    expect(bloomA.floraNodes.length + bloomA.canopyArches.length).toBeGreaterThan(10);
    view.updateBloom(bloomA, 0.5);
    expect(collectMeshes(view.bloomGroup)).toHaveLength(2);

    // Switching bloom layout seed disposes replaced InstancedMeshes cleanly before creating new ones.
    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    view.updateBloom(bloomB, 0.6);
    expect(instDisposeSpy).toHaveBeenCalledTimes(2);
    expect(collectMeshes(view.bloomGroup)).toHaveLength(2);

    // mirrorFloorMesh & lightWallGateMesh stay dynamic; static containers are frozen.
    expect(view.mirrorFloorMesh.matrixAutoUpdate).toBe(true);
    expect(view.lightWallGateMesh.matrixAutoUpdate).toBe(true);
    expect(view.group.matrixAutoUpdate).toBe(false);
    expect(pedestals.matrixAutoUpdate).toBe(false);

    // Full disposal frees every remaining InstancedMesh once.
    const remainingInstanced = collectMeshes(view.group).filter((m) => m instanceof THREE.InstancedMesh);
    instDisposeSpy.mockClear();
    view.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(remainingInstanced.length);
    view.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(remainingInstanced.length);
  });

  test('hubNpcView renders 7 people with their lamps and 3 beacons in 2 draw calls total', () => {
    const view = createHubNpcView();
    const crew: HubNpcPose[] = HUB_CREW_CAST.map(({ npcId }, i) => ({
      id: npcId,
      x: 4 + i * 5,
      z: 6,
      yaw: 0.25 * i,
      state: 'idle_console',
      braced: false,
    }));

    let tracker = createDebriefTracker();
    tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'kroll', 'post_run_telemetry_sync', { runIndex: 1 });
    view.sync(crew, snapshotDebriefBeacons(tracker), 1 / 60);

    const meshes = collectMeshes(view.group);
    expect(meshes).toHaveLength(2);
    expect(meshes.filter((m) => m.castShadow)).toHaveLength(1);
    expect(view.silhouetteBatch.visible).toBe(true);
    expect(view.beaconMesh.visible).toBe(true);
    expect(view.beaconMesh.count).toBe(3);

    // Close-up hiding suppresses both body and overhead beacon for nearby operator.
    const first = crew[0] as HubNpcPose;
    view.sync(crew, snapshotDebriefBeacons(tracker), 1 / 60, { x: first.x, z: first.z });
    expect(view.visibleCount()).toBe(6);
    expect(view.beaconMesh.count).toBe(2);

    const batchDisposeSpy = vi.spyOn(THREE.BatchedMesh.prototype, 'dispose');
    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    view.dispose();
    expect(batchDisposeSpy).toHaveBeenCalledTimes(1);
    expect(instDisposeSpy).toHaveBeenCalledTimes(1);
    view.dispose();
    expect(batchDisposeSpy).toHaveBeenCalledTimes(1);
    expect(instDisposeSpy).toHaveBeenCalledTimes(1);
  });

  test('hubWeaponRack renders frame (incl. pad bezel), 5 weapons, status & pad in 9 meshes total', () => {
    const rig = createHubWeaponRackRig();
    const meshes = collectMeshes(rig.group);
    // 2 frame + 2 weapon silhouettes + 2 instanced status + 3 pad = 9 (down from 18)
    expect(meshes).toHaveLength(9);

    const state = createWeaponRackState({
      unlocked: { halberd: true, rifle: true },
      calibration: { halberd: 7, rifle: 15 },
    });
    const tex = rig.weaponsBodyMesh.userData.slotStateTex as THREE.DataTexture;
    rig.sync(state, null, 0.5);
    const v1 = tex.version;
    // Steady state does not re-upload DataTexture even as pulsePhase animates.
    rig.sync(state, null, 1.5);
    expect(tex.version).toBe(v1);

    const texDisposeSpy = vi.spyOn(THREE.Texture.prototype, 'dispose');
    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    rig.dispose();
    expect(texDisposeSpy).toHaveBeenCalledTimes(1);
    expect(instDisposeSpy).toHaveBeenCalledTimes(3);
    rig.dispose();
    expect(texDisposeSpy).toHaveBeenCalledTimes(1);
    expect(instDisposeSpy).toHaveBeenCalledTimes(3);
  });

  test('hubTelemetryWall renders frame, 3 plaques, and 3 seals in 3 meshes total', () => {
    const parent = new THREE.Group();
    const wall = createHubTelemetryWall(parent);
    // 1 frame + 1 plaques InstancedMesh + 1 seals InstancedMesh = 3 (down from 7)
    expect(collectMeshes(wall.group)).toHaveLength(3);

    wall.sync([]);
    expect(wall.sealsMesh.visible).toBe(false);
    wall.sync(SECTOR_01_ZONE_IDS);
    expect(wall.sealsMesh.visible).toBe(true);
    expect(wall.sealsMesh.count).toBe(3);

    const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
    wall.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(2);
    wall.dispose();
    expect(instDisposeSpy).toHaveBeenCalledTimes(2);
  });
});
