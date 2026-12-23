import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { createHubTelemetryWall } from '../../../src/game/view/level/hubTelemetryWall';
import { SECTOR_01_ZONE_IDS } from '../../../src/sim/npc/hubProgression';

test('a cleared Zone lights its plaque and shows a seal, so colour is not the only sign', () => {
  const scene = new THREE.Scene();
  const wall = createHubTelemetryWall(scene);
  const plaque = (id: string) => wall.group.getObjectByName(`plaque_${id}`) as THREE.Mesh;
  const seals = () =>
    SECTOR_01_ZONE_IDS.map((id) => wall.group.getObjectByName(`seal_${id}`)?.visible ?? false);
  wall.sync([]);
  expect(seals()).toEqual([false, false, false]);
  const unlit = plaque('subdeck_media').material;
  wall.sync(['subdeck_media']);
  expect(seals()).toEqual([false, true, false]);
  expect(plaque('subdeck_media').material).not.toBe(unlit);
  expect(plaque('corroded_noir').material).toBe(unlit);
  wall.sync(SECTOR_01_ZONE_IDS);
  expect(seals()).toEqual([true, true, true]);
  wall.dispose();
  expect(scene.children).toEqual([]);
});
