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
