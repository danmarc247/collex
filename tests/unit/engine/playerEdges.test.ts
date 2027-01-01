import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { projectPlayer } from '../../../src/engine/playerEdges';

test('edge smoothing follows a displaced player, scales with depth and switches off behind the camera', () => {
  const camera = new PerspectiveCamera(90, 2, 0.1, 100);
  const target = new Vector3();
  projectPlayer(target, camera, { x: 4, z: -10 });
  expect(target.x).toBeCloseTo(0.6);
  expect(target.y).toBeCloseTo(0.45);
  expect(target.z).toBeCloseTo(0.095);
  projectPlayer(target, camera, { x: 4, z: -5 });
  expect(target.z).toBeCloseTo(0.19);
  expect(projectPlayer(target, camera, { x: 0, z: 1 }).z).toBe(0);
  expect(projectPlayer(target, camera).z).toBe(0);
});
