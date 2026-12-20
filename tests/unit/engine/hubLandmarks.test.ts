import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  cellToWorld,
  createHubLandmarksRig,
  HUB_CONDUIT_COLORS,
  HUB_CONDUIT_EMISSIVE_INTENSITY,
  HUB_DIORAMA_WORLD_OFFSET,
  HUB_MIN_SURFACE_ROUGHNESS,
  HUB_ROTUNDA_CELL,
  HUB_SPAWN_SIGHTLINE_CLEARANCE_M,
  HUB_WING_SPECS,
  MAX_HUB_LANDMARKS_DRAW_CALLS,
  SECTOR_01_DIORAMA_ZONES,
  SECTOR_01_WING_COUNT,
  SECTOR_01_ZONE_COUNT,
} from '../../../src/game/view/level/hubLandmarks';
import { buildHub } from '../../../src/sim/level/hub';
import { PROJECTION_SANCTUARY } from '../../../src/sim/level/hubs/projection_sanctuary';
import { PROVING_BAY_CONSTANTS } from '../../../src/sim/systems/provingBay';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('hubLandmarks — three/webgpu-only import & architecture hygiene', () => {
  test('imports strictly from three/webgpu with zero bare three, WebGLRenderer, or Math.random references', () => {
    const sourcePath = resolve(import.meta.dirname, '../../../src/game/view/level/hubLandmarks.ts');
    const source = readFileSync(sourcePath, 'utf8');

    const codeWithoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

    const importLines = codeWithoutComments
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('import ') || (l.startsWith('export ') && l.includes(' from ')));

    const threeImports = importLines.filter((l) => /['"]three/.test(l));
    expect(threeImports).toHaveLength(1);
    expect(threeImports[0]).toMatch(/from ['"]three\/webgpu['"]/);

    expect(codeWithoutComments).not.toMatch(/from ['"]three['"]/);
    expect(codeWithoutComments).not.toMatch(/WebGLRenderer/);
    expect(codeWithoutComments).not.toMatch(
      /ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );
    expect(codeWithoutComments).not.toMatch(/Math\.random\s*\(|Date\.now\s*\(/);
  });
});

describe('hubLandmarks — GAME.md conduit colors & Outpost-04 spatial routing', () => {
  test('defines restrained brutalist palette colors and <= 0.75 emissive intensity for all 5 service wings', () => {
    expect(HUB_CONDUIT_COLORS).toEqual({
      merchant: 0xb88948,
      gaffer: 0xb88948,
      supervisor: 0x5c6875,
      provingBay: 0xb83244,
      warpGate: 0x2c9aa0,
    });
    expect(HUB_CONDUIT_EMISSIVE_INTENSITY).toBeGreaterThan(0);
    expect(HUB_CONDUIT_EMISSIVE_INTENSITY).toBeLessThanOrEqual(0.75);
    expect(HUB_ROTUNDA_CELL).toEqual({ col: 23, row: 17, x: 23.5, z: 17.5 });
    expect(HUB_WING_SPECS).toHaveLength(5);
  });

  test('aligns wing coordinates with projection_sanctuary stations & Proving Bay and radiates conduits outward', () => {
    const hub = buildHub(7, 0);
    const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);
    expect(rotundaWorld.x).toBeCloseTo(hub.start.x, 2);
    expect(rotundaWorld.z).toBeCloseTo(hub.start.z, 2);

    const byStationKind = new Map(hub.stations.map((s) => [s.kind, s]));
    const merchantSpec = HUB_WING_SPECS.find((w) => w.id === 'merchant');
    const gafferSpec = HUB_WING_SPECS.find((w) => w.id === 'gaffer');
    const supervisorSpec = HUB_WING_SPECS.find((w) => w.id === 'supervisor');
    const provingSpec = HUB_WING_SPECS.find((w) => w.id === 'provingBay');
    const gateSpec = HUB_WING_SPECS.find((w) => w.id === 'warpGate');

    expect(merchantSpec).toBeDefined();
    expect(gafferSpec).toBeDefined();
    expect(supervisorSpec).toBeDefined();
    expect(provingSpec).toBeDefined();
    expect(gateSpec).toBeDefined();

    if (merchantSpec) {
      const w = cellToWorld(merchantSpec.cellX, merchantSpec.cellZ);
      expect(w.x).toBeCloseTo(byStationKind.get('merchant')?.x ?? -1, 2);
      expect(w.z).toBeCloseTo(byStationKind.get('merchant')?.z ?? -1, 2);
    }
    if (gafferSpec) {
      const w = cellToWorld(gafferSpec.cellX, gafferSpec.cellZ);
      expect(w.x).toBeCloseTo(byStationKind.get('gaffer')?.x ?? -1, 2);
      expect(w.z).toBeCloseTo(byStationKind.get('gaffer')?.z ?? -1, 2);
    }
    if (supervisorSpec) {
      const w = cellToWorld(supervisorSpec.cellX, supervisorSpec.cellZ);
      expect(w.x).toBeCloseTo(byStationKind.get('supervisor')?.x ?? -1, 2);
      expect(w.z).toBeCloseTo(byStationKind.get('supervisor')?.z ?? -1, 2);
    }
    if (gateSpec) {
      const w = cellToWorld(gateSpec.cellX, gateSpec.cellZ);
      expect(w.x).toBeCloseTo(byStationKind.get('gate')?.x ?? -1, 2);
      expect(w.z).toBeCloseTo(byStationKind.get('gate')?.z ?? -1, 2);
    }
    if (provingSpec) {
      expect(provingSpec.cellX).toBe(PROVING_BAY_CONSTANTS.defaultCenter.x);
      expect(provingSpec.cellZ).toBe(PROVING_BAY_CONSTANTS.defaultCenter.z);
    }

    const rig = createHubLandmarksRig();
    const stripColorAttr = rig.conduitsMesh.geometry.getAttribute('aStripColor') as THREE.BufferAttribute;
    const markerColorAttr = rig.zoneMarkersMesh.geometry.getAttribute(
      'aMarkerColor',
    ) as THREE.BufferAttribute;
    const tmpColor = new THREE.Color();
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();

    const stripsPerWing = rig.conduitsMesh.count / HUB_WING_SPECS.length;
    expect(Number.isInteger(stripsPerWing)).toBe(true);
    expect(stripsPerWing).toBeGreaterThanOrEqual(3);

    HUB_WING_SPECS.forEach((wing, wingIdx) => {
      tmpColor.setHex(wing.color);
      // Verify marker color matches wing conduit color.
      expect(markerColorAttr.getX(wingIdx)).toBeCloseTo(tmpColor.r, 5);
      expect(markerColorAttr.getY(wingIdx)).toBeCloseTo(tmpColor.g, 5);
      expect(markerColorAttr.getZ(wingIdx)).toBeCloseTo(tmpColor.b, 5);

      const targetWorld = cellToWorld(wing.cellX, wing.cellZ);
      const targetDx = targetWorld.x - rotundaWorld.x;
      const targetDz = targetWorld.z - rotundaWorld.z;
      const targetLen = Math.hypot(targetDx, targetDz);

      let prevDist = 0;
      for (let s = 0; s < stripsPerWing; s++) {
        const slot = wingIdx * stripsPerWing + s;
        expect(stripColorAttr.getX(slot)).toBeCloseTo(tmpColor.r, 5);
        expect(stripColorAttr.getY(slot)).toBeCloseTo(tmpColor.g, 5);
        expect(stripColorAttr.getZ(slot)).toBeCloseTo(tmpColor.b, 5);

        rig.conduitsMesh.getMatrixAt(slot, tmpMat);
        tmpPos.setFromMatrixPosition(tmpMat);
        const dx = tmpPos.x - rotundaWorld.x;
        const dz = tmpPos.z - rotundaWorld.z;
        const dist = Math.hypot(dx, dz);

        // Monotonically radiating outward along the exact vector toward the wing.
        expect(dist).toBeGreaterThan(prevDist);
        expect(dist).toBeLessThan(targetLen);
        const dot = (dx * targetDx + dz * targetDz) / (dist * targetLen);
        expect(dot).toBeCloseTo(1, 4);
        prevDist = dist;
      }
    });

    rig.dispose();
  });

  test('builds overhead industrial lightboxes and watertight black ceiling baffles with shared geometry/materials', () => {
    const rig = createHubLandmarksRig();

    expect(rig.lightboxHousingMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.lightboxTubeMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.lightboxHousingMesh.count).toBeGreaterThanOrEqual(5);
    expect(rig.lightboxTubeMesh.count).toBe(rig.lightboxHousingMesh.count);
    expect(rig.lightboxHousingMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
    expect(rig.lightboxTubeMesh.material).toBeInstanceOf(THREE.MeshStandardNodeMaterial);

    // Ceiling baffles sit above wall top (y = 2.6m) with matte black material
    expect(rig.ceilingBafflesMesh).toBeInstanceOf(THREE.InstancedMesh);
    expect(rig.ceilingBafflesMesh.count).toBeGreaterThan(0);
    const baffleMat = rig.ceilingBafflesMesh.material as THREE.MeshStandardNodeMaterial;
    expect(baffleMat).toBeInstanceOf(THREE.MeshStandardNodeMaterial);
    expect(baffleMat.color.getHex()).toBe(0x05070a);

    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    for (let i = 0; i < rig.ceilingBafflesMesh.count; i++) {
      rig.ceilingBafflesMesh.getMatrixAt(i, tmpMat);
      tmpPos.setFromMatrixPosition(tmpMat);
      expect(tmpPos.y).toBeGreaterThan(2.6);
    }

    // Flicker buffer updates across simulation time
    const flickerAttr = rig.lightboxTubeMesh.geometry.getAttribute('aFlicker') as THREE.BufferAttribute;
    const before = Array.from({ length: rig.lightboxTubeMesh.count }, (_, i) => flickerAttr.getX(i));
    rig.syncDiorama(0, false, 0.12);
    const after = Array.from({ length: rig.lightboxTubeMesh.count }, (_, i) => flickerAttr.getX(i));
    expect(after.some((v, idx) => v !== before[idx])).toBe(true);

    rig.dispose();
  });
});

describe('hubLandmarks — Sector 01 Tactical Hologram Diorama sync & zero-allocation discipline', () => {
  test('lights up 0..3 canonical Sector 1 Zone nodes as clearance advances and shifts boss core when bossDefeated', () => {
    const rig = createHubLandmarksRig();
    const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);

    expect(SECTOR_01_ZONE_COUNT).toBe(3);
    expect(SECTOR_01_WING_COUNT).toBe(3);
    expect(SECTOR_01_DIORAMA_ZONES.map((z) => z.label)).toEqual([
      'Corroded Noir',
      'Subdeck Media',
      'Cyanotype Vault',
    ]);
    expect(rig.dioramaWingNodesMesh.userData.zoneIds).toEqual([
      'corroded_noir',
      'subdeck_media',
      'cyanotype_vault',
    ]);

    expect(rig.dioramaGroup.position.x).toBeCloseTo(rotundaWorld.x + HUB_DIORAMA_WORLD_OFFSET.x, 5);
    expect(rig.dioramaGroup.position.z).toBeCloseTo(rotundaWorld.z + HUB_DIORAMA_WORLD_OFFSET.z, 5);
    const dioramaDist = Math.hypot(
      rig.dioramaGroup.position.x - rotundaWorld.x,
      rig.dioramaGroup.position.z - rotundaWorld.z,
    );
    expect(dioramaDist).toBeCloseTo(2.6, 5);
    expect(rig.dioramaWingNodesMesh.count).toBe(SECTOR_01_WING_COUNT);
    expect(rig.dioramaHologramMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);
    expect(rig.dioramaBossCoreMesh.material).toBeInstanceOf(THREE.MeshBasicNodeMaterial);

    const activeAttr = rig.dioramaWingNodesMesh.geometry.getAttribute('aNodeActive') as THREE.BufferAttribute;
    const tmpColor = new THREE.Color();
    const bossMat = rig.dioramaBossCoreMesh.material as THREE.MeshBasicNodeMaterial;

    // Step through 0..3 cleared Sector 1 zones with boss still active
    for (let cleared = 0; cleared <= SECTOR_01_WING_COUNT; cleared++) {
      rig.syncDiorama(cleared, false, 1 / 60);
      expect(rig.dioramaGroup.userData.wingsCleared).toBe(cleared);
      expect(rig.dioramaGroup.userData.zonesCleared).toBe(cleared);
      expect(rig.dioramaWingNodesMesh.userData.litCount).toBe(cleared);
      expect(rig.dioramaBossCoreMesh.userData.bossDefeated).toBe(false);
      expect(bossMat.color.getHex()).toBe(HUB_CONDUIT_COLORS.provingBay);

      for (let i = 0; i < SECTOR_01_WING_COUNT; i++) {
        rig.dioramaWingNodesMesh.getColorAt(i, tmpColor);
        if (i < cleared) {
          expect(activeAttr.getX(i)).toBeCloseTo(1, 5);
          expect(tmpColor.getHex()).toBe(HUB_CONDUIT_COLORS.warpGate);
        } else {
          expect(activeAttr.getX(i)).toBeLessThan(0.5);
          expect(tmpColor.getHex()).not.toBe(HUB_CONDUIT_COLORS.warpGate);
        }
      }
    }

    // Clamps out-of-range zone counts safely
    rig.syncDiorama(-3, false, 1 / 60);
    expect(rig.dioramaGroup.userData.wingsCleared).toBe(0);
    rig.syncDiorama(99, false, 1 / 60);
    expect(rig.dioramaGroup.userData.wingsCleared).toBe(3);
    rig.syncDiorama(Number.NaN, false, Number.NaN);
    expect(rig.dioramaGroup.userData.wingsCleared).toBe(0);

    // Boss defeated shifts boss core indicator from crimson threat to cyan neutralized
    rig.syncDiorama(3, true, 1 / 60);
    expect(rig.dioramaGroup.userData.bossDefeated).toBe(true);
    expect(rig.dioramaBossCoreMesh.userData.bossDefeated).toBe(true);
    expect(bossMat.color.getHex()).toBe(HUB_CONDUIT_COLORS.warpGate);

    rig.dispose();
  });

  test('performs zero scene-graph or buffer allocations during repeated syncDiorama calls', () => {
    const rig = createHubLandmarksRig();

    const instanceColorRef = rig.dioramaWingNodesMesh.instanceColor;
    const activeArrayRef = (
      rig.dioramaWingNodesMesh.geometry.getAttribute('aNodeActive') as THREE.BufferAttribute
    ).array;
    const flickerArrayRef = (rig.lightboxTubeMesh.geometry.getAttribute('aFlicker') as THREE.BufferAttribute)
      .array;
    const childrenSnapshot = rig.group.children.slice();
    const dioramaChildrenSnapshot = rig.dioramaGroup.children.slice();

    const addSpy = vi.spyOn(rig.group, 'add');
    const removeSpy = vi.spyOn(rig.group, 'remove');
    const clearSpy = vi.spyOn(rig.group, 'clear');
    const dioramaAddSpy = vi.spyOn(rig.dioramaGroup, 'add');
    const setMatrixSpy = vi.spyOn(rig.dioramaWingNodesMesh, 'setMatrixAt');
    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');

    for (let frame = 0; frame < 300; frame++) {
      rig.syncDiorama(frame % (SECTOR_01_WING_COUNT + 1), frame > 150, 1 / 60);
    }

    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(dioramaAddSpy).not.toHaveBeenCalled();
    expect(setMatrixSpy).not.toHaveBeenCalled();
    expect(geoDisposeSpy).not.toHaveBeenCalled();

    expect(rig.dioramaWingNodesMesh.instanceColor).toBe(instanceColorRef);
    expect(
      (rig.dioramaWingNodesMesh.geometry.getAttribute('aNodeActive') as THREE.BufferAttribute).array,
    ).toBe(activeArrayRef);
    expect((rig.lightboxTubeMesh.geometry.getAttribute('aFlicker') as THREE.BufferAttribute).array).toBe(
      flickerArrayRef,
    );
    expect(rig.group.children).toEqual(childrenSnapshot);
    expect(rig.dioramaGroup.children).toEqual(dioramaChildrenSnapshot);

    rig.dispose();
  });
});

describe('hubLandmarks — draw-call budget & clean disposal', () => {
  test('stays within <= 12 draw-call budget and matches traversed renderables', () => {
    const rig = createHubLandmarksRig();

    let traversedRenderables = 0;
    rig.group.traverse((obj) => {
      if (!obj.visible) return;
      if (obj instanceof THREE.InstancedMesh && obj.count > 0) traversedRenderables += 1;
      else if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh)) traversedRenderables += 1;
    });

    const estimate = rig.drawCallEstimate();
    expect(estimate).toBe(traversedRenderables);
    expect(estimate).toBeGreaterThan(0);
    expect(estimate).toBeLessThanOrEqual(MAX_HUB_LANDMARKS_DRAW_CALLS);
    expect(estimate).toBeLessThanOrEqual(12);

    rig.dispose();
    expect(rig.drawCallEstimate()).toBe(0);
  });

  test('attaches to parent and cleanly disposes all geometries and materials once', () => {
    const parent = new THREE.Group();
    const rig = createHubLandmarksRig(parent);
    expect(parent.children).toContain(rig.group);

    // Collect unique geometries and materials in the rig graph.
    const uniqueGeos = new Set<THREE.BufferGeometry>();
    const uniqueMats = new Set<THREE.Material>();
    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        uniqueGeos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) uniqueMats.add(m);
        } else {
          uniqueMats.add(obj.material);
        }
      }
    });

    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matDisposeSpy = vi.spyOn(THREE.Material.prototype, 'dispose');

    rig.dispose();

    expect(parent.children).not.toContain(rig.group);
    expect(rig.group.children).toHaveLength(0);
    expect(rig.dioramaGroup.children).toHaveLength(0);
    expect(geoDisposeSpy).toHaveBeenCalledTimes(uniqueGeos.size);
    expect(matDisposeSpy).toHaveBeenCalledTimes(uniqueMats.size);

    // Subsequent dispose and syncDiorama calls are safe idempotent no-ops.
    rig.dispose();
    rig.syncDiorama(4, true, 1 / 60);
    expect(geoDisposeSpy).toHaveBeenCalledTimes(uniqueGeos.size);
    expect(matDisposeSpy).toHaveBeenCalledTimes(uniqueMats.size);
  });
});

describe('hubLandmarks — spawn sightline clearance & roughness floor', () => {
  test('keeps K-04 spawn silhouette and SE camera sightline 100% unobstructed by elevated landmarks', () => {
    const rig = createHubLandmarksRig();
    const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);

    // Diorama sits behind/beside K-04 relative to the SE isometric camera (+x, +z) with >= 2.0m perpendicular clearance.
    const dioramaDx = rig.dioramaGroup.position.x - rotundaWorld.x;
    const dioramaDz = rig.dioramaGroup.position.z - rotundaWorld.z;
    const alongSE = (dioramaDx + dioramaDz) / Math.SQRT2;
    const perpSE = Math.abs(dioramaDx - dioramaDz) / Math.SQRT2;
    expect(alongSE).toBeLessThan(0);
    expect(perpSE).toBeGreaterThanOrEqual(2.0);
    expect(Math.hypot(dioramaDx, dioramaDz)).toBeGreaterThanOrEqual(HUB_SPAWN_SIGHTLINE_CLEARANCE_M);

    // No elevated instanced landmark (lightboxes, ceiling baffles, rain streaks, steam vents) enters the spawn cylinder.
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const elevatedMeshes = [
      rig.lightboxHousingMesh,
      rig.lightboxTubeMesh,
      rig.ceilingBafflesMesh,
      rig.skylightRainMesh,
      rig.steamVentsMesh,
    ];
    for (const mesh of elevatedMeshes) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, tmpMat);
        tmpPos.setFromMatrixPosition(tmpMat);
        const horizDist = Math.hypot(tmpPos.x - rotundaWorld.x, tmpPos.z - rotundaWorld.z);
        expect(horizDist).toBeGreaterThanOrEqual(HUB_SPAWN_SIGHTLINE_CLEARANCE_M - 1e-4);
      }
    }

    rig.dispose();
  });

  test('keeps all PROJECTION_SANCTUARY sign arches at least 3.5 m clear of K-04 spawn and SE sightline', () => {
    const rotundaWorld = cellToWorld(HUB_ROTUNDA_CELL.x, HUB_ROTUNDA_CELL.z);
    const signLights = PROJECTION_SANCTUARY.lights.filter(([kind]) => kind === 'sign');
    expect(signLights.length).toBeGreaterThan(0);

    for (const [, col, row] of signLights) {
      const world = cellToWorld(col + 0.5, row + 0.5);
      const dx = world.x - rotundaWorld.x;
      const dz = world.z - rotundaWorld.z;
      const dist = Math.hypot(dx, dz);
      const perpSE = Math.abs(dx - dz) / Math.SQRT2;
      expect(dist).toBeGreaterThanOrEqual(3.5);
      expect(perpSE).toBeGreaterThanOrEqual(3.5);
    }
  });

  test('enforces >= 0.55 roughness floor across all Outpost-04 MeshStandardNodeMaterial surfaces', () => {
    const rig = createHubLandmarksRig();

    expect(HUB_MIN_SURFACE_ROUGHNESS).toBeGreaterThanOrEqual(0.55);

    const standardMaterials: THREE.MeshStandardNodeMaterial[] = [];
    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardNodeMaterial) {
        standardMaterials.push(obj.material);
      }
    });

    expect(standardMaterials.length).toBeGreaterThanOrEqual(5);
    for (const mat of standardMaterials) {
      expect(mat.roughness).toBeGreaterThanOrEqual(HUB_MIN_SURFACE_ROUGHNESS);
    }

    rig.dispose();
  });
});
