import { expect, test } from 'vitest';
import { createCameraRig } from '../../src/game/camera';
import { createScreenFeedback } from '../../src/game/game/screenFeedback';

test('zero shake keeps the camera fixed through a boss death', () => {
  function offset(shakeScale: number) {
    const rig = createCameraRig(1);
    rig.snap(0, 0);
    const start = rig.camera.position.clone();
    const feedback = createScreenFeedback({
      rig,
      reducedMotion: () => false,
      scales: () => ({ shakeScale, flashScale: 1 }),
    });
    feedback.handle([{ type: 'death', entity: 17, kind: 'understudy', x: 1, z: 2, elite: true }]);
    rig.update({ x: 0, z: 0 }, null, 1 / 60, 1 / 60);
    return rig.camera.position.distanceTo(start);
  }
  expect(offset(0)).toBeCloseTo(0, 10);
  expect(offset(1)).toBeGreaterThan(0.01);
});
