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

/** Metres on the picture from a point of the hammer to the edge of the body; below 0 it is hidden or in front. */
const clear = (p: Awaited<ReturnType<typeof heroPuppet>>, along = HEAD) => {
  const head = onPicture(p.weapon(along));
  return Math.min(
    ...BODY.map(([from, to, thick]) => {
      const limb = new THREE.Line3(onPicture(p.at(from)), onPicture(p.at(to)));
      return limb.closestPointToPoint(head, true, new THREE.Vector3()).distanceTo(head) - thick;
    }),
  );
};
const way = (heading: number) => {
  const a = (heading * Math.PI) / 180;
  return { x: Math.sin(a), z: Math.cos(a) };
};
const VIEW = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);

describe('The hammer reads while running', () => {
  // Scenario: Hammer clear of the body
  it.each([0, 45, 90, 135, 180, 225, 270, 315])(
    'heading %i: the head of the hammer lies beside the body on the picture',
    async (heading) => {
      const p = await heroPuppet();
      const keys = way(heading);
      p.hold(keys, 60);
      let least = Number.POSITIVE_INFINITY;
      p.hold(keys, 40, () => {
        least = Math.min(least, clear(p));
      });
      expect(least).toBeGreaterThan(0.1);
    },
  );

  // Scenario: A sharp turn to the left
  it('it goes round in front of the body in a turn to the left', async () => {
    let most = 0;
    for (const turn of [90, 180])
      for (let heading = 0; heading < 360; heading += 45) {
        const p = await heroPuppet();
        p.hold(way(heading), 60);
        let row = 0;
        p.hold(way(heading + turn), 40, () => {
          const chest = p.at('chest');
          let hidden = 0;
          for (let along = 0.3; along <= 1.2; along += 0.15)
            if (p.weapon(along).sub(chest).dot(VIEW) < 0 && clear(p, along) < 0) hidden++;
          row = hidden > 2 ? row + 1 : 0;
          most = Math.max(most, row);
        });
      }
    // It was up to six pictures, a tenth of a second.
    expect(most).toBeLessThanOrEqual(2);
  });
});
