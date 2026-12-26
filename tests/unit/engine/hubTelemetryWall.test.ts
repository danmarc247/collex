import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { createHubTelemetryWall } from '../../../src/game/view/level/hubTelemetryWall';
import { SECTOR_01_ZONE_IDS } from '../../../src/sim/npc/hubProgression';

test('a cleared Zone lights its instanced plaque and raises a seal, so colour is not the only sign', () => {
  const scene = new THREE.Scene();
  const wall = createHubTelemetryWall(scene);
  const { plaquesMesh, sealsMesh } = wall;
  const litAttr = plaquesMesh.userData.litAttr as THREE.InstancedBufferAttribute;
  const tmpColor = new THREE.Color();
  const tmpMat = new THREE.Matrix4();
  const plaqueHex = (index: number) => {
    plaquesMesh.getColorAt(index, tmpColor);
    return tmpColor.getHex();
  };

  wall.sync([]);
  expect(sealsMesh.count).toBe(0);
  expect(sealsMesh.visible).toBe(false);
  const unlitHex = plaqueHex(1);
  expect([litAttr.getX(0), litAttr.getX(1), litAttr.getX(2)]).toEqual([0, 0, 0]);

  wall.sync(['subdeck_media']);
  expect(sealsMesh.count).toBe(1);
  expect(sealsMesh.visible).toBe(true);
  expect(plaqueHex(1)).not.toBe(unlitHex);
  expect(plaqueHex(0)).toBe(unlitHex);
  expect(plaqueHex(2)).toBe(unlitHex);
  expect([litAttr.getX(0), litAttr.getX(1), litAttr.getX(2)]).toEqual([0, 1, 0]);

  // Seal X aligns with subdeck_media (index 1 -> center plaque at x = 0).
  sealsMesh.getMatrixAt(0, tmpMat);
  expect(tmpMat.elements[12]).toBeCloseTo(0, 5);

  wall.sync(SECTOR_01_ZONE_IDS);
  expect(sealsMesh.count).toBe(3);
  expect(sealsMesh.visible).toBe(true);
  expect([litAttr.getX(0), litAttr.getX(1), litAttr.getX(2)]).toEqual([1, 1, 1]);
  expect(plaqueHex(0)).not.toBe(unlitHex);
  expect(plaqueHex(1)).not.toBe(unlitHex);
  expect(plaqueHex(2)).not.toBe(unlitHex);

  // Steady-state sync skips redundant GPU buffer uploads.
  const colorVersion = plaquesMesh.instanceColor?.version ?? 0;
  const litVersion = litAttr.version;
  const sealVersion = sealsMesh.instanceMatrix.version;
  wall.sync(SECTOR_01_ZONE_IDS);
  expect(plaquesMesh.instanceColor?.version).toBe(colorVersion);
  expect(litAttr.version).toBe(litVersion);
  expect(sealsMesh.instanceMatrix.version).toBe(sealVersion);

  const instDisposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose');
  wall.dispose();
  expect(scene.children).toEqual([]);
  expect(instDisposeSpy).toHaveBeenCalledTimes(2);
  wall.dispose();
  expect(instDisposeSpy).toHaveBeenCalledTimes(2);
});
