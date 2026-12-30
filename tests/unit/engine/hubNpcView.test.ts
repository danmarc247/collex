import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  BEACON_BASE_Y,
  BEACON_COLOR_HEX,
  createHubNpcView,
  disposeSharedHubNpcCache,
  getSharedHubNpcCache,
  HUB_NPC_PROFILES,
  type HubNpcPose,
} from '../../../src/game/view/actors/hubNpcView';
import { AMBIENT_CREW_IDS, HUB_CREW_CAST, HUB_CREW_IDS } from '../../../src/sim/npc/crewCast';
import { HUB_NPC_ROLES } from '../../../src/sim/npc/hubNpcs';
import {
  clearOperatorDebrief,
  createDebriefTracker,
  snapshotDebriefBeacons,
  unlockOperatorDebrief,
} from '../../../src/sim/npc/hubProgression';
import { createCrew } from '../../../src/sim/npc/routines';
import { observeWorld } from '../../../src/sim/observations';
import { readModuleSource } from '../fixtures/moduleSource';
import { actions, makeSim, placePlayer, run } from '../sim/helpers';

const AMBIENT = HUB_CREW_CAST.filter((c) => (AMBIENT_CREW_IDS as readonly string[]).includes(c.look));
const poses = (over: Record<string, Partial<HubNpcPose>> = {}): HubNpcPose[] =>
  HUB_CREW_CAST.map(({ npcId }, i) => ({
    id: npcId,
    x: 3 * i,
    z: 5,
    yaw: 0.4 * i,
    state: 'idle_console',
    braced: false,
    ...over[npcId],
  }));

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedHubNpcCache();
});

describe('hubNpcView — three/webgpu-only import & architecture hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three, WebGLRenderer, or Math.random references', () => {
    const source = readModuleSource('src/game/view/actors/hubNpcView.ts');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports.length).toBeGreaterThanOrEqual(1);
    for (const imp of threeImports) {
      expect(imp).toMatch(/from ['"]three\/(webgpu|tsl|addons\/[^'"]+)['"]/);
    }

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
    expect(codeWithoutComments).not.toMatch(/Math\.random\s*\(|Date\.now\s*\(/);
  });
});

describe('hubNpcView — 7 pre-allocated NPC rigs & distinct hard sci-fi silhouettes', () => {
  test('pre-allocates distinct silhouettes for pell, solis, kroll and 4 bystanders using shared cache', () => {
    const parent = new THREE.Group();
    const view = createHubNpcView(parent);

    expect(parent.children).toContain(view.group);
    expect(view.group.name).toBe('hub_npcs');
    expect(view.slots).toHaveLength(7);
    expect(view.visibleCount()).toBe(0);
    expect(view.activeBeaconCount()).toBe(0);
    expect(view.slots.map((s) => ({ npcId: s.npcId, look: s.id }))).toEqual(HUB_CREW_CAST);

    const cache = getSharedHubNpcCache();
    const silhouetteVertexCounts = new Set<number>();

    for (const id of HUB_NPC_ROLES) {
      const slot = view.getSlot(id);
      expect(slot.category).toBe('triad');
      expect(slot.root.visible).toBe(false);
      expect(slot.beaconGroup).not.toBeNull();
      expect(slot.beaconGroup?.visible).toBe(false);
      expect(slot.beaconMat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(slot.beaconMat?.emissive.getHex()).toBe(BEACON_COLOR_HEX);
    }

    for (const { npcId } of AMBIENT) {
      const slot = view.getSlot(npcId);
      expect(slot.category).toBe('ambient');
      expect(slot.root.visible).toBe(false);
      expect(slot.beaconGroup).toBeNull();
      expect(slot.beaconDiamond).toBeNull();
      expect(slot.beaconDot).toBeNull();
      expect(slot.beaconMat).toBeNull();
    }

    // All 7 crew figures collapse into 3 batched draw calls: 1 silhouette BatchedMesh, 1 accent BatchedMesh, 1 beacon InstancedMesh.
    expect(view.silhouetteBatch).toBeInstanceOf(THREE.BatchedMesh);
    expect(view.silhouetteBatch.name).toBe('hub_npc_silhouettes_batch');
    expect(view.silhouetteBatch.castShadow).toBe(true);
    expect(view.silhouetteBatch.material).toBe(cache.materials.silhouette);
    expect(view.silhouetteBatch.instanceCount).toBe(HUB_CREW_CAST.length * 7);

    expect(view.accentBatch).toBeInstanceOf(THREE.BatchedMesh);
    expect(view.accentBatch.name).toBe('hub_npc_accents_batch');
    expect(view.accentBatch.castShadow).toBe(false);
    expect(view.accentBatch.material).toBe(cache.materials.accent);
    expect(view.accentBatch.instanceCount).toBe(HUB_CREW_CAST.length);

    expect(view.beaconMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(view.beaconMesh.name).toBe('hub_npc_beacons_instanced');
    expect(view.beaconMesh.castShadow).toBe(false);
    expect(view.beaconMesh.geometry).toBe(cache.geometries.beacon);
    expect(view.beaconMesh.count).toBe(0);
    expect(view.beaconMesh.visible).toBe(false);

    const allMeshes: THREE.Mesh[] = [];
    view.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) allMeshes.push(obj as THREE.Mesh);
    });
    expect(allMeshes).toHaveLength(3);
    expect(allMeshes.filter((m) => m.castShadow)).toHaveLength(1);

    for (const slot of view.slots) {
      const silhouetteGeo = cache.geometries.silhouettes[slot.id];
      const accentGeo = cache.geometries.accents[slot.id];
      expect(silhouetteGeo.attributes.position?.count ?? 0).toBeGreaterThan(0);
      expect(accentGeo.attributes.position?.count ?? 0).toBeGreaterThan(0);
      expect(accentGeo.attributes.color?.count ?? 0).toBeGreaterThan(0);
      expect(accentGeo.attributes.pbr?.count ?? 0).toBeGreaterThan(0);
      expect(accentGeo.attributes.emissive?.count ?? 0).toBeGreaterThan(0);
      silhouetteVertexCounts.add(silhouetteGeo.attributes.position?.count ?? 0);

      const profile = HUB_NPC_PROFILES[slot.id];
      expect(slot.bodyGroup.scale.x).toBeCloseTo(profile.bodyScale[0]);
      expect(slot.bodyGroup.scale.y).toBeCloseTo(profile.bodyScale[1]);
      expect(slot.bodyGroup.scale.z).toBeCloseTo(profile.bodyScale[2]);
    }

    // Verify distinct merged silhouette geometries across the 6 looks
    expect(new Set(Object.values(cache.geometries.silhouettes)).size).toBe(HUB_CREW_IDS.length);
    expect(new Set(Object.values(cache.geometries.accents)).size).toBe(HUB_CREW_IDS.length);
    expect(silhouetteVertexCounts.size).toBeGreaterThanOrEqual(4);

    // Second view shares cached geometries & body materials without duplicating cache
    const view2 = createHubNpcView();
    expect(getSharedHubNpcCache()).toBe(cache);
    expect(view2.getSlot('quartermaster').bodyGroup).not.toBe(view.getSlot('quartermaster').bodyGroup);
    expect(view2.silhouetteBatch.material).toBe(view.silhouetteBatch.material);
    expect(view2.accentBatch.material).toBe(view.accentBatch.material);
    expect(view2.beaconMesh.geometry).toBe(view.beaconMesh.geometry);

    view.dispose();
    view2.dispose();
  });
});

describe('hubNpcView — follows the Npc trait of the simulation', () => {
  test('knows a figure for every person an outpost can hold', () => {
    const ids = new Set(HUB_CREW_CAST.map((c) => c.npcId));
    const crew = [3, 4, 5].flatMap((seed) => createCrew(seed, { x: 0, z: 0 }).map((c) => c.id));
    for (const id of [...HUB_NPC_ROLES, ...crew]) expect(ids.has(id), id).toBe(true);
    expect(ids.size).toBe(new Set([...HUB_NPC_ROLES, ...crew]).size);
  });

  test.each([3, 4, 5])('seed %i: everybody stands and walks where the simulation has them', (seed) => {
    const sim = makeSim({ scene: 'hub', seed });
    const view = createHubNpcView();
    const check = () => {
      const { npcs } = observeWorld(sim);
      view.sync(npcs, null, 1);
      expect(view.visibleCount()).toBe(npcs.length);
      expect(npcs).toHaveLength(5 + (seed % 3));
      for (const npc of npcs) {
        const { root } = view.getSlot(npc.id);
        expect(root.visible).toBe(true);
        expect(root.position.x).toBeCloseTo(npc.x, 5);
        expect(root.position.z).toBeCloseTo(npc.z, 5);
        expect(Math.cos(root.rotation.y - npc.yaw)).toBeCloseTo(1, 5);
      }
      return npcs.map((n) => ({ id: n.id, x: n.x, z: n.z }));
    };
    const before = check();
    const walked = new Set<string>();
    // A bystander rests up to five seconds before its first stroll.
    for (let i = 0; i < 20; i++) {
      run(sim, actions(), 30);
      for (const [k, npc] of check().entries())
        if (npc.x !== before[k]?.x || npc.z !== before[k]?.z) walked.add(npc.id);
    }
    expect([...walked]).toEqual(expect.arrayContaining(createCrew(seed, sim.level.start).map((c) => c.id)));
    view.dispose();
  });

  test('drawing the crew leaves the simulation as it was', () => {
    const drawn = makeSim({ scene: 'hub', seed: 7 });
    const plain = makeSim({ scene: 'hub', seed: 7 });
    const view = createHubNpcView();
    for (const sim of [drawn, plain]) placePlayer(sim, sim.level.start.x, sim.level.start.z);
    for (let i = 0; i < 120; i++) {
      run(drawn, actions(), 1);
      view.sync(observeWorld(drawn).npcs, null, 1 / 60);
      run(plain, actions(), 1);
    }
    expect(observeWorld(drawn).npcs).toEqual(observeWorld(plain).npcs);
    view.dispose();
  });

  test('glides to a new place, and hides whoever is not there', () => {
    const view = createHubNpcView();
    view.sync(poses(), null, 1 / 60);
    const { root } = view.getSlot('quartermaster');
    const there = poses({ quartermaster: { x: 1, state: 'walk' } });
    view.sync(there, null, 1 / 60);
    const left = new THREE.Matrix4(),
      right = new THREE.Matrix4();
    const first = HUB_CREW_CAST.findIndex((n) => n.npcId === 'quartermaster') * 7;
    view.silhouetteBatch.getMatrixAt(first + 1, left);
    view.silhouetteBatch.getMatrixAt(first + 3, right);
    expect(left.equals(right)).toBe(false);
    view.silhouetteBatch.getMatrixAt(first + 5, left);
    view.silhouetteBatch.getMatrixAt(first + 6, right);
    expect(left.equals(right)).toBe(false);
    const walkingArm = left.clone();
    expect(root.position.x).toBeGreaterThan(0);
    expect(root.position.x).toBeLessThan(1);
    for (let f = 0; f < 60; f++) view.sync(there, null, 1 / 60);
    expect(root.position.x).toBeCloseTo(1, 2);
    view.silhouetteBatch.getMatrixAt(first + 5, left);
    expect(left.equals(walkingArm)).toBe(false);
    for (let f = 0; f < 45; f++) view.sync(there, null, 1 / 60);
    view.silhouetteBatch.getMatrixAt(first + 5, right);
    expect(right.elements[6]).not.toBeCloseTo(left.elements[6] ?? 0, 4);

    view.sync(there.slice(1), null, 1 / 60);
    for (let j = 0; j < 5; j++) expect(view.silhouetteBatch.getVisibleAt(first + j)).toBe(false);
    expect(root.visible).toBe(false);
    view.sync(null, null, 1 / 60);
    expect(view.visibleCount()).toBe(0);
    expect(view.activeBeaconCount()).toBe(0);
    view.dispose();
  });

  test('nobody near the hero is in the picture while the camera looks closely at something', () => {
    const view = createHubNpcView();
    const [near, far] = ['smoker_2', 'quartermaster'];
    const there = poses({ [near]: { x: 1, z: 2 }, [far]: { x: 9, z: 9 } });
    const seen = () => [near, far].map((id) => view.getSlot(id).root.visible);
    view.sync(there, null, 1 / 60, { x: 0, z: 0 });
    expect(seen()).toEqual([false, true]);
    view.sync(there, null, 1 / 60);
    expect(seen()).toEqual([true, true]);
    view.dispose();
  });

  test('turns the short way round', () => {
    const view = createHubNpcView();
    view.sync(poses({ telemetry_archivist: { yaw: Math.PI - 0.1 } }), null, 1 / 60);
    const { root } = view.getSlot('telemetry_archivist');
    expect(root.rotation.y).toBeCloseTo(Math.PI - 0.1, 4);
    view.sync(poses({ telemetry_archivist: { yaw: -Math.PI + 0.1 } }), null, 1 / 60);
    expect(Math.abs(root.rotation.y)).toBeGreaterThan(2.9);
    view.dispose();
  });

  test('idle breathing stays subtle and crew members breathe out of phase', () => {
    const view = createHubNpcView();
    view.sync(poses(), null, 0);
    const a = view.getSlot('sweeper_0').bodyGroup;
    const b = view.getSlot('quartermaster').bodyGroup;
    const ay = a.scale.y,
      by = b.scale.y;
    view.sync(poses(), null, 0.4);
    expect(a.scale.y).not.toBe(ay);
    expect(Math.abs(a.scale.y / ay - 1)).toBeLessThan(0.009);
    expect(a.scale.y / ay).not.toBeCloseTo(b.scale.y / by, 5);
    view.dispose();
  });

  test('walking, bracing and cowering look different from standing', () => {
    const view = createHubNpcView();
    const look = (over: Partial<HubNpcPose>) => {
      view.sync(poses(), null, 1);
      view.sync(poses({ sweeper_0: over }), null, 1 / 60);
      const { rotation, scale } = view.getSlot('sweeper_0').bodyGroup;
      return { lean: rotation.x, height: scale.y };
    };
    const stands = look({});
    const walks = look({ x: 9.3, state: 'walk' });
    const braces = look({ braced: true });
    const cowers = look({ braced: true, state: 'cower' });
    expect(stands.lean).toBe(0);
    expect(walks.lean).toBeGreaterThan(0);
    expect(braces.lean).toBeLessThan(0);
    expect(cowers.height).toBeLessThan(braces.height);
    expect(braces.height).toBeLessThan(stands.height);
    view.dispose();
  });
});

describe('hubNpcView — diegetic pulsing overhead ! debrief beacons', () => {
  test('toggles and pulses overhead ! diamond beacons on pell, solis, and kroll from debriefsSnap', () => {
    const view = createHubNpcView();
    const crew = poses();

    let tracker = createDebriefTracker();
    view.sync(crew, snapshotDebriefBeacons(tracker), 1 / 60);
    expect(view.activeBeaconCount()).toBe(0);
    expect(view.getSlot('quartermaster').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('optics_tech').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('telemetry_archivist').beaconGroup?.visible).toBe(false);

    // Unlock unread debriefs on pell and kroll
    tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'kroll', 'post_run_telemetry_sync', { runIndex: 1 });
    const activeDebriefs = snapshotDebriefBeacons(tracker);

    view.sync(crew, activeDebriefs, 1 / 60);
    expect(view.activeBeaconCount()).toBe(2);
    expect(view.beaconMesh.count).toBe(2);
    expect(view.beaconMesh.visible).toBe(true);
    expect(view.getSlot('quartermaster').beaconGroup?.visible).toBe(true);
    expect(view.getSlot('optics_tech').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('telemetry_archivist').beaconGroup?.visible).toBe(true);

    // Capture initial beacon state and step several frames to verify deterministic pulse/bob/spin
    const pellBeacon = view.getSlot('quartermaster').beaconGroup;
    const intensityAttr = view.beaconMesh.userData.intensityAttr as THREE.InstancedBufferAttribute;
    expect(pellBeacon).not.toBeNull();
    expect(intensityAttr).toBeInstanceOf(THREE.InstancedBufferAttribute);
    const y0 = pellBeacon?.position.y ?? 0;
    const rot0 = pellBeacon?.rotation.y ?? 0;
    const emissive0 = (pellBeacon?.userData.emissiveIntensity as number) ?? 0;
    const attr0 = intensityAttr.getX(0);

    for (let i = 0; i < 12; i++) {
      view.sync(crew, activeDebriefs, 1 / 60);
    }

    expect(pellBeacon?.position.y).not.toBeCloseTo(y0, 4);
    expect(Math.abs((pellBeacon?.position.y ?? 0) - BEACON_BASE_Y)).toBeLessThanOrEqual(0.1);
    expect(pellBeacon?.rotation.y).toBeGreaterThan(rot0);
    expect(pellBeacon?.userData.emissiveIntensity as number).not.toBeCloseTo(emissive0, 4);
    expect(intensityAttr.getX(0)).not.toBeCloseTo(attr0, 4);

    // Clear pell debrief -> only kroll remains active
    tracker = clearOperatorDebrief(tracker, 'pell', { runIndex: 1 });
    view.sync(crew, snapshotDebriefBeacons(tracker), 1 / 60);
    expect(view.activeBeaconCount()).toBe(1);
    expect(view.beaconMesh.count).toBe(1);
    expect(view.getSlot('quartermaster').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('telemetry_archivist').beaconGroup?.visible).toBe(true);

    // Ambient crew never display overhead beacons
    for (const { npcId } of AMBIENT) {
      expect(view.getSlot(npcId).beaconGroup).toBeNull();
    }

    view.dispose();
  });
});

describe('hubNpcView — zero per-frame allocations & clean dispose()', () => {
  test('performs zero mesh, geometry, material, or scene-graph allocations across repeated sync() calls', () => {
    const view = createHubNpcView();
    let tracker = createDebriefTracker();
    tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
    const debriefs = snapshotDebriefBeacons(tracker);

    const meshSnapshot: THREE.Mesh[] = [];
    view.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshSnapshot.push(obj as THREE.Mesh);
    });

    const addSpy = vi.spyOn(view.group, 'add');
    const removeSpy = vi.spyOn(view.group, 'remove');
    const clearSpy = vi.spyOn(view.group, 'clear');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDisposeSpy = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    const cacheBefore = getSharedHubNpcCache();
    const geoCountBefore = cacheBefore.uniqueGeometries.size;

    for (let i = 0; i < 120; i++) {
      view.sync(poses({ quartermaster: { x: i * 0.02 } }), debriefs, 1 / 60);
    }

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();
    expect(getSharedHubNpcCache()).toBe(cacheBefore);
    expect(getSharedHubNpcCache().uniqueGeometries.size).toBe(geoCountBefore);

    const currentMeshes: THREE.Mesh[] = [];
    view.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) currentMeshes.push(obj as THREE.Mesh);
    });
    expect(currentMeshes).toEqual(meshSnapshot);

    view.dispose();
  });

  test('disposes view-owned batched meshes and beacon material cleanly without tearing down shared cache used by sibling views', () => {
    const parent = new THREE.Group();
    const viewA = createHubNpcView(parent);
    const viewB = createHubNpcView(parent);
    const cache = getSharedHubNpcCache();

    const crew = poses();
    let tracker = createDebriefTracker();
    tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
    const debriefsSnap = snapshotDebriefBeacons(tracker);

    viewA.sync(crew, debriefsSnap, 1 / 60);
    viewB.sync(crew, debriefsSnap, 1 / 60);
    expect(viewA.visibleCount()).toBe(7);
    expect(viewA.activeBeaconCount()).toBe(2);

    const spyGeoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const spyMatDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');
    const spyBatchDispose = vi.spyOn(THREE.BatchedMesh.prototype, 'dispose');
    const spyInstDispose = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');

    viewA.dispose();
    expect(parent.children).not.toContain(viewA.group);
    expect(viewA.group.children).toHaveLength(0);
    expect(viewA.visibleCount()).toBe(0);
    expect(viewA.activeBeaconCount()).toBe(0);

    // Disposes viewA's 2 BatchedMeshes, 1 InstancedMesh, and 1 view-owned beacon material; 0 shared cache geos!
    expect(spyBatchDispose).toHaveBeenCalledTimes(2);
    expect(spyInstDispose).toHaveBeenCalledTimes(1);
    expect(spyMatDispose).toHaveBeenCalledTimes(1);
    for (const ctx of spyGeoDispose.mock.contexts) {
      expect(cache.uniqueGeometries.has(ctx as THREE.BufferGeometry)).toBe(false);
    }

    // Idempotent second dispose & safe post-dispose sync
    viewA.dispose();
    viewA.sync(crew, debriefsSnap, 1 / 60);
    expect(viewA.visibleCount()).toBe(0);
    expect(viewA.activeBeaconCount()).toBe(0);
    expect(spyMatDispose).toHaveBeenCalledTimes(1);
    expect(spyBatchDispose).toHaveBeenCalledTimes(2);
    expect(spyInstDispose).toHaveBeenCalledTimes(1);

    // Sibling viewB remains intact
    expect(parent.children).toContain(viewB.group);
    expect(viewB.visibleCount()).toBe(7);
    expect(viewB.activeBeaconCount()).toBe(2);

    viewB.dispose();
    expect(spyMatDispose).toHaveBeenCalledTimes(2);
    expect(spyBatchDispose).toHaveBeenCalledTimes(4);
    expect(spyInstDispose).toHaveBeenCalledTimes(2);

    const expectedSharedGeos = cache.uniqueGeometries.size;
    const expectedSharedMats = Object.keys(cache.materials).length;
    const geoCallsBeforeCacheDispose = spyGeoDispose.mock.calls.length;
    disposeSharedHubNpcCache();
    expect(spyGeoDispose).toHaveBeenCalledTimes(geoCallsBeforeCacheDispose + expectedSharedGeos);
    expect(spyMatDispose).toHaveBeenCalledTimes(2 + expectedSharedMats);
  });
});
