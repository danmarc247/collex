import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { revealForWarmup, setNeverDrawn } from '../../../src/engine/warmup';

test('the warm-up reveals what waits hidden, but nothing that is never drawn, and puts all of it back', () => {
  const scene = new THREE.Scene();
  const effect = new THREE.Object3D();
  effect.visible = false;
  const rig = new THREE.Object3D();
  const costume = new THREE.Object3D();
  costume.visible = false;
  scene.add(effect, rig, costume);
  setNeverDrawn(rig, true);

  const restore = revealForWarmup(scene);
  expect([effect.visible, rig.visible, costume.visible]).toEqual([true, false, true]);
  restore();
  expect([effect.visible, rig.visible, costume.visible]).toEqual([false, false, false]);

  setNeverDrawn(rig, false);
  expect(rig.visible).toBe(true);
  rig.visible = false;
  revealForWarmup(scene);
  expect(rig.visible).toBe(true);
});

test('warm-up includes terrain masked by the arrival camera and restores its culling', () => {
  const scene = new THREE.Scene();
  const floor = new THREE.Mesh();
  const otherLayer = new THREE.Mesh();
  const hidden = new THREE.Mesh();
  const camera = new THREE.PerspectiveCamera();
  floor.layers.disableAll();
  floor.frustumCulled = false;
  otherLayer.layers.set(3);
  hidden.layers.disableAll();
  setNeverDrawn(hidden, true);
  scene.add(floor, otherLayer, hidden);

  const restore = revealForWarmup(scene);
  expect(floor.layers.test(camera.layers)).toBe(true);
  expect(otherLayer.layers.mask).toBe(8);
  expect(hidden.layers.mask).toBe(0);
  restore();
  expect(floor.layers.mask).toBe(0);
  expect(floor.frustumCulled).toBe(false);
});

test('warm-up bumps empty instanced sprites to multi-instance count and restores them', () => {
  const scene = new THREE.Scene();
  const batch = new THREE.Sprite();
  batch.geometry = batch.geometry.clone();
  batch.geometry.setAttribute('labelCenter', new THREE.InstancedBufferAttribute(new Float32Array(12), 3));
  batch.count = 0;
  batch.visible = false;

  const singleCap = new THREE.Sprite();
  singleCap.geometry = singleCap.geometry.clone();
  singleCap.geometry.setAttribute('labelCenter', new THREE.InstancedBufferAttribute(new Float32Array(3), 3));
  singleCap.count = 0;
  singleCap.visible = false;

  const plain = new THREE.Sprite();
  scene.add(batch, singleCap, plain);

  const restore = revealForWarmup(scene);
  expect(batch.visible).toBe(true);
  expect(batch.count).toBe(2);
  expect(singleCap.visible).toBe(true);
  expect(singleCap.count).toBe(1);
  expect(plain.count).toBe(1);
  restore();
  expect(batch.visible).toBe(false);
  expect(batch.count).toBe(0);
  expect(singleCap.visible).toBe(false);
  expect(singleCap.count).toBe(0);
});
