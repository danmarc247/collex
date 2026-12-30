import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { CAMERA } from '../../../../src/game/camera';
import { heroPuppet } from '../../fixtures/heroPuppet';

/** Axes of the picture, looking along the camera of play. */
const camera = new THREE.PerspectiveCamera();
camera.position.set(
  Math.sin(CAMERA.azimuth) * Math.cos(CAMERA.pitch),
  Math.sin(CAMERA.pitch),
  Math.cos(CAMERA.azimuth) * Math.cos(CAMERA.pitch),
);
camera.lookAt(0, 0, 0);
const [RIGHT, UP] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)].map((v) =>
  v.applyQuaternion(camera.quaternion),
) as [THREE.Vector3, THREE.Vector3];
const onPicture = (v: THREE.Vector3) => new THREE.Vector3(v.dot(RIGHT), v.dot(UP), 0);

/** Limbs as lines with a thickness, metres. */
const BODY = [
  ['hips', 'chest', 0.17],
  ['chest', 'head', 0.16],
  ['upperlegl', 'lowerlegl', 0.09],
  ['upperlegr', 'lowerlegr', 0.09],
  ['lowerlegl', 'footl', 0.08],
  ['lowerlegr', 'footr', 0.08],
] as const;
/** Metres from the hand to the middle of the hammer's head. */
const HEAD = 1.1;

describe('The hammer reads while running', () => {
  // Scenario: Hammer clear of the body
  it.each([0, 45, 90, 135, 180, 225, 270, 315])(
    'heading %i: the head of the hammer lies beside the body on the picture',
    async (heading) => {
      const p = await heroPuppet();
      const a = (heading * Math.PI) / 180;
      const keys = { x: Math.sin(a), z: Math.cos(a) };
      p.hold(keys, 60);
      let least = Number.POSITIVE_INFINITY;
      p.hold(keys, 40, () => {
        const head = onPicture(p.weapon(HEAD));
        for (const [from, to, thick] of BODY) {
          const limb = new THREE.Line3(onPicture(p.at(from)), onPicture(p.at(to)));
          const near = limb.closestPointToPoint(head, true, new THREE.Vector3());
          least = Math.min(least, near.distanceTo(head) - thick);
        }
      });
      expect(least).toBeGreaterThan(0.1);
    },
  );
});
