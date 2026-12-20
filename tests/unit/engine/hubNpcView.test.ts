import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  BEACON_BASE_Y,
  BEACON_COLOR_HEX,
  createHubNpcView,
  disposeSharedHubNpcCache,
  getSharedHubNpcCache,
  HUB_NPC_IDS,
  HUB_NPC_PROFILES,
} from '../../../src/game/view/actors/hubNpcView';
import {
  clearOperatorDebrief,
  createDebriefTracker,
  snapshotDebriefBeacons,
  unlockOperatorDebrief,
} from '../../../src/sim/npc/hubProgression';
import {
  AMBIENT_CREW_IDS,
  createHubRoutinesSim,
  HUB_TRIAD_IDS,
  type HubRoutinesSnapshot,
  snapshotHubRoutines,
  stepHubRoutines,
} from '../../../src/sim/npc/hubRoutines';

afterEach(() => {
  vi.restoreAllMocks();
  disposeSharedHubNpcCache();
});

describe('hubNpcView — three/webgpu-only import & architecture hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three, WebGLRenderer, or Math.random references', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/actors/hubNpcView.ts');
    const source = readFileSync(sourcePath, 'utf8');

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

describe('hubNpcView — 6 pre-allocated NPC rigs & distinct hard sci-fi silhouettes', () => {
  test('pre-allocates distinct silhouettes for pell, solis, kroll and 3 ambient crew using shared cache', () => {
    const parent = new THREE.Group();
    const view = createHubNpcView(parent);

    expect(parent.children).toContain(view.group);
    expect(view.group.name).toBe('hub_npcs');
    expect(view.slots).toHaveLength(6);
    expect(view.visibleCount()).toBe(0);
    expect(view.activeBeaconCount()).toBe(0);
    expect(view.slots.map((s) => s.id)).toEqual([...HUB_NPC_IDS]);

    const cache = getSharedHubNpcCache();
    const silhouetteVertexCounts = new Set<number>();

    for (const id of HUB_TRIAD_IDS) {
      const slot = view.getSlot(id);
      expect(slot.category).toBe('triad');
      expect(slot.root.visible).toBe(false);
      expect(slot.beaconGroup).not.toBeNull();
      expect(slot.beaconGroup?.visible).toBe(false);
      expect(slot.beaconDiamond).not.toBeNull();
      expect(slot.beaconDot).not.toBeNull();
      expect(slot.beaconMat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      expect(slot.beaconMat?.emissive.getHex()).toBe(BEACON_COLOR_HEX);
    }

    for (const id of AMBIENT_CREW_IDS) {
      const slot = view.getSlot(id);
      expect(slot.category).toBe('ambient');
      expect(slot.root.visible).toBe(false);
      expect(slot.beaconGroup).toBeNull();
      expect(slot.beaconDiamond).toBeNull();
      expect(slot.beaconDot).toBeNull();
      expect(slot.beaconMat).toBeNull();
    }

    for (const slot of view.slots) {
      const eqMeshes: THREE.Mesh[] = [];
      slot.equipmentGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          eqMeshes.push(obj as THREE.Mesh);
        }
      });
      expect(eqMeshes).toHaveLength(1);
      expect(eqMeshes[0]?.name).toBe(`${slot.id}_accent`);
      expect(eqMeshes[0]?.castShadow).toBe(false);

      const allMeshes: THREE.Mesh[] = [];
      slot.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          allMeshes.push(obj as THREE.Mesh);
        }
      });
      const expectedMeshes = slot.category === 'triad' ? 3 : 2;
      expect(allMeshes).toHaveLength(expectedMeshes);

      const shadowCasters = allMeshes.filter((m) => m.castShadow);
      expect(shadowCasters).toHaveLength(1);
      expect(shadowCasters[0]?.name).toBe(`${slot.id}_silhouette`);

      // Total draw calls per NPC (main pass meshes + 1 shadow pass) <= 4
      const maxDrawCalls = allMeshes.length + shadowCasters.length;
      expect(maxDrawCalls).toBeLessThanOrEqual(4);

      for (const mesh of allMeshes) {
        expect(mesh.geometry).toBeInstanceOf(THREE.BufferGeometry);
        expect(cache.uniqueGeometries.has(mesh.geometry)).toBe(true);
        expect(mesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
      }

      const silhouetteGeo = cache.geometries.silhouettes[slot.id];
      const accentGeo = cache.geometries.accents[slot.id];
      expect(silhouetteGeo.attributes.position?.count ?? 0).toBeGreaterThan(0);
      expect(accentGeo.attributes.position?.count ?? 0).toBeGreaterThan(0);
      silhouetteVertexCounts.add(silhouetteGeo.attributes.position?.count ?? 0);

      const profile = HUB_NPC_PROFILES[slot.id];
      expect(slot.bodyGroup.scale.x).toBeCloseTo(profile.bodyScale[0]);
      expect(slot.bodyGroup.scale.y).toBeCloseTo(profile.bodyScale[1]);
      expect(slot.bodyGroup.scale.z).toBeCloseTo(profile.bodyScale[2]);
    }

    // Verify distinct merged silhouette geometries across the 6 NPC roles
    expect(new Set(Object.values(cache.geometries.silhouettes)).size).toBe(6);
    expect(new Set(Object.values(cache.geometries.accents)).size).toBe(6);
    expect(silhouetteVertexCounts.size).toBeGreaterThanOrEqual(4);

    // Second view shares cached geometries & body materials without duplicating cache
    const view2 = createHubNpcView();
    expect(getSharedHubNpcCache()).toBe(cache);
    expect(view2.getSlot('pell').bodyGroup).not.toBe(view.getSlot('pell').bodyGroup);
    expect((view2.getSlot('pell').equipmentGroup.children[0] as THREE.Mesh).geometry).toBe(
      (view.getSlot('pell').equipmentGroup.children[0] as THREE.Mesh).geometry,
    );

    view.dispose();
    view2.dispose();
  });
});

describe('hubNpcView — read-only sync, smooth position & facing updates', () => {
  test('places all 6 NPCs read-only from routinesSnap and smoothly interpolates position and shortest-arc yaw', () => {
    const view = createHubNpcView();
    const sim = createHubRoutinesSim(7, { shiftCycle: 'alpha' });
    const debriefs = snapshotDebriefBeacons(createDebriefTracker());

    const snap0 = snapshotHubRoutines(sim);
    view.sync(snap0, debriefs, 1 / 60);

    expect(view.visibleCount()).toBe(6);
    for (const npc of snap0.npcs) {
      const slot = view.getSlot(npc.id);
      expect(slot.root.visible).toBe(true);
      expect(slot.root.position.x).toBeCloseTo(npc.x, 5);
      expect(slot.root.position.z).toBeCloseTo(npc.z, 5);
      expect(slot.root.rotation.y).toBeCloseTo(npc.facingYaw, 5);
    }

    // Advance sim long enough for Pell to leave dwell & move toward next waypoint
    for (let i = 0; i < 240; i++) {
      stepHubRoutines(sim, { playerX: 23.5, playerZ: 17.5, dt: 1 / 60 });
    }
    const snapMoved = snapshotHubRoutines(sim);
    const pellMoved = snapMoved.npcs.find((n) => n.id === 'pell');
    expect(pellMoved).toBeDefined();

    const pellSlot = view.getSlot('pell');
    const prevX = pellSlot.root.position.x;
    const prevZ = pellSlot.root.position.z;

    // Single small dtS step interpolates smoothly between prev and target
    view.sync(snapMoved, debriefs, 1 / 60);
    if (pellMoved && Math.hypot(pellMoved.x - prevX, pellMoved.z - prevZ) > 0.05) {
      const interpDist = Math.hypot(pellSlot.root.position.x - prevX, pellSlot.root.position.z - prevZ);
      const totalDist = Math.hypot(pellMoved.x - prevX, pellMoved.z - prevZ);
      expect(interpDist).toBeGreaterThan(0);
      expect(interpDist).toBeLessThan(totalDist);
    }

    // Repeated frames converge closely to target pose
    for (let f = 0; f < 45; f++) {
      view.sync(snapMoved, debriefs, 1 / 60);
    }
    expect(pellSlot.root.position.x).toBeCloseTo(pellMoved?.x ?? 0, 2);
    expect(pellSlot.root.position.z).toBeCloseTo(pellMoved?.z ?? 0, 2);
    expect(pellSlot.root.rotation.y).toBeCloseTo(pellMoved?.facingYaw ?? 0, 2);

    // Null snapshot hides all slots cleanly
    view.sync(null, null, 1 / 60);
    expect(view.visibleCount()).toBe(0);
    expect(view.activeBeaconCount()).toBe(0);

    view.dispose();
  });

  test('interpolates facing yaw via shortest arc across +-PI boundary without wrapping the long way', () => {
    const view = createHubNpcView();
    const sim = createHubRoutinesSim(19, { shiftCycle: 'alpha' });
    const baseSnap = snapshotHubRoutines(sim);

    const makeFacingSnap = (facingYaw: number): HubRoutinesSnapshot => ({
      ...baseSnap,
      npcs: baseSnap.npcs.map((n) => (n.id === 'kroll' ? { ...n, facingYaw } : n)),
    });

    view.sync(makeFacingSnap(Math.PI - 0.1), null, 1 / 60);
    const krollSlot = view.getSlot('kroll');
    expect(krollSlot.root.rotation.y).toBeCloseTo(Math.PI - 0.1, 4);

    // Cross from +(PI - 0.1) to -(PI - 0.1): shortest delta is +0.2 rad through PI, not -6.08 rad through 0
    view.sync(makeFacingSnap(-Math.PI + 0.1), null, 1 / 60);
    expect(Math.abs(krollSlot.root.rotation.y)).toBeGreaterThan(2.9);

    view.dispose();
  });
});

describe('hubNpcView — diegetic pulsing overhead ! debrief beacons', () => {
  test('toggles and pulses overhead ! diamond beacons on pell, solis, and kroll from debriefsSnap', () => {
    const view = createHubNpcView();
    const sim = createHubRoutinesSim(11, { shiftCycle: 'alpha' });
    const routinesSnap = snapshotHubRoutines(sim);

    let tracker = createDebriefTracker();
    view.sync(routinesSnap, snapshotDebriefBeacons(tracker), 1 / 60);
    expect(view.activeBeaconCount()).toBe(0);
    expect(view.getSlot('pell').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('solis').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('kroll').beaconGroup?.visible).toBe(false);

    // Unlock unread debriefs on pell and kroll
    tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'kroll', 'post_run_telemetry_sync', { runIndex: 1 });
    const activeDebriefs = snapshotDebriefBeacons(tracker);

    view.sync(routinesSnap, activeDebriefs, 1 / 60);
    expect(view.activeBeaconCount()).toBe(2);
    expect(view.getSlot('pell').beaconGroup?.visible).toBe(true);
    expect(view.getSlot('solis').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('kroll').beaconGroup?.visible).toBe(true);

    // Capture initial beacon state and step several frames to verify deterministic pulse/bob/spin
    const pellBeacon = view.getSlot('pell').beaconGroup;
    const pellBeaconMat = view.getSlot('pell').beaconMat;
    expect(pellBeacon).not.toBeNull();
    expect(pellBeaconMat).not.toBeNull();
    const y0 = pellBeacon?.position.y ?? 0;
    const rot0 = pellBeacon?.rotation.y ?? 0;
    const emissive0 = pellBeaconMat?.emissiveIntensity ?? 0;

    for (let i = 0; i < 12; i++) {
      view.sync(routinesSnap, activeDebriefs, 1 / 60);
    }

    expect(pellBeacon?.position.y).not.toBeCloseTo(y0, 4);
    expect(Math.abs((pellBeacon?.position.y ?? 0) - BEACON_BASE_Y)).toBeLessThanOrEqual(0.1);
    expect(pellBeacon?.rotation.y).toBeGreaterThan(rot0);
    expect(pellBeaconMat?.emissiveIntensity).not.toBeCloseTo(emissive0, 4);

    // Clear pell debrief -> only kroll remains active
    tracker = clearOperatorDebrief(tracker, 'pell', { runIndex: 1 });
    view.sync(routinesSnap, snapshotDebriefBeacons(tracker), 1 / 60);
    expect(view.activeBeaconCount()).toBe(1);
    expect(view.getSlot('pell').beaconGroup?.visible).toBe(false);
    expect(view.getSlot('kroll').beaconGroup?.visible).toBe(true);

    // Ambient crew never display overhead beacons
    for (const ambientId of AMBIENT_CREW_IDS) {
      expect(view.getSlot(ambientId).beaconGroup).toBeNull();
    }

    view.dispose();
  });
});

describe('hubNpcView — zero per-frame allocations & clean dispose()', () => {
  test('performs zero mesh, geometry, material, or scene-graph allocations across repeated sync() calls', () => {
    const view = createHubNpcView();
    const sim = createHubRoutinesSim(42, { shiftCycle: 'alpha' });
    let tracker = createDebriefTracker();
    tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
    const debriefs = snapshotDebriefBeacons(tracker);

    const meshSnapshot = view.slots.map((slot) => {
      const list: THREE.Mesh[] = [];
      slot.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) list.push(obj as THREE.Mesh);
      });
      return list;
    });

    const addSpy = vi.spyOn(view.group, 'add');
    const removeSpy = vi.spyOn(view.group, 'remove');
    const clearSpy = vi.spyOn(view.group, 'clear');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDisposeSpy = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    const cacheBefore = getSharedHubNpcCache();
    const geoCountBefore = cacheBefore.uniqueGeometries.size;

    for (let i = 0; i < 120; i++) {
      stepHubRoutines(sim, { playerX: 23.5, playerZ: 17.5, dt: 1 / 60 });
      view.sync(snapshotHubRoutines(sim), debriefs, 1 / 60);
    }

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();
    expect(getSharedHubNpcCache()).toBe(cacheBefore);
    expect(getSharedHubNpcCache().uniqueGeometries.size).toBe(geoCountBefore);

    for (let s = 0; s < view.slots.length; s++) {
      const currentMeshes: THREE.Mesh[] = [];
      view.slots[s]?.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) currentMeshes.push(obj as THREE.Mesh);
      });
      expect(currentMeshes).toEqual(meshSnapshot[s]);
    }

    view.dispose();
  });

  test('disposes view-owned beacon materials cleanly without tearing down shared cache used by sibling views', () => {
    const parent = new THREE.Group();
    const viewA = createHubNpcView(parent);
    const viewB = createHubNpcView(parent);
    const cache = getSharedHubNpcCache();

    const sim = createHubRoutinesSim(5, { shiftCycle: 'beta' });
    const routinesSnap = snapshotHubRoutines(sim);
    let tracker = createDebriefTracker();
    tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
    tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
    const debriefsSnap = snapshotDebriefBeacons(tracker);

    viewA.sync(routinesSnap, debriefsSnap, 1 / 60);
    viewB.sync(routinesSnap, debriefsSnap, 1 / 60);
    expect(viewA.visibleCount()).toBe(6);
    expect(viewA.activeBeaconCount()).toBe(2);

    const spyGeoDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const spyMatDispose = vi.spyOn(THREE.MeshStandardNodeMaterial.prototype, 'dispose');

    viewA.dispose();
    expect(parent.children).not.toContain(viewA.group);
    expect(viewA.group.children).toHaveLength(0);
    expect(viewA.visibleCount()).toBe(0);
    expect(viewA.activeBeaconCount()).toBe(0);

    // Only the 3 triad-owned beacon materials on viewA should be disposed; 0 shared geometries
    expect(spyGeoDispose).not.toHaveBeenCalled();
    expect(spyMatDispose).toHaveBeenCalledTimes(HUB_TRIAD_IDS.length);

    // Idempotent second dispose & safe post-dispose sync
    viewA.dispose();
    viewA.sync(routinesSnap, debriefsSnap, 1 / 60);
    expect(viewA.visibleCount()).toBe(0);
    expect(viewA.activeBeaconCount()).toBe(0);
    expect(spyMatDispose).toHaveBeenCalledTimes(HUB_TRIAD_IDS.length);

    // Sibling viewB remains intact
    expect(parent.children).toContain(viewB.group);
    expect(viewB.visibleCount()).toBe(6);
    expect(viewB.activeBeaconCount()).toBe(2);

    viewB.dispose();
    expect(spyMatDispose).toHaveBeenCalledTimes(HUB_TRIAD_IDS.length * 2);

    const expectedSharedGeos = cache.uniqueGeometries.size;
    const expectedSharedMats = Object.keys(cache.materials).length;
    disposeSharedHubNpcCache();
    expect(spyGeoDispose).toHaveBeenCalledTimes(expectedSharedGeos);
    expect(spyMatDispose).toHaveBeenCalledTimes(HUB_TRIAD_IDS.length * 2 + expectedSharedMats);
  });
});
