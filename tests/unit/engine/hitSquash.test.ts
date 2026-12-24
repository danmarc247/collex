/** The squash of a hit enemy (openspec/specs/feedback-effects). */
import { gsap } from 'gsap';
import * as THREE from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vitest';
import { pulseHitSquash } from '../../../src/engine/gsapThree';

// A window without a wish for less motion: in Node there is none, which counts as reduced.
afterEach(() => vi.unstubAllGlobals());

test('Normal hit: x and z start at 1.11 times base and y at 0.90 times base and ease back over 150 ms', () => {
  vi.stubGlobal('window', {});
  const rig = new THREE.Object3D();
  rig.scale.setScalar(2);
  pulseHitSquash(rig, 2, false);
  const [tween] = gsap.getTweensOf(rig.scale);
  if (!tween) throw new Error('no squash');
  tween.pause();
  expect(rig.scale.x).toBeCloseTo(2 * 1.11, 6);
  expect(rig.scale.z).toBeCloseTo(2 * 1.11, 6);
  expect(rig.scale.y).toBeCloseTo(2 * 0.9, 2);
  expect(tween.duration()).toBeCloseTo(0.15, 6);
  tween.progress(1);
  expect(rig.scale.toArray()).toEqual([2, 2, 2]);
});
