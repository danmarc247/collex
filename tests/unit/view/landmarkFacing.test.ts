import { expect, test } from 'vitest';
import { CAMERA } from '../../../src/game/camera';
import { landmarkTurn } from '../../../src/game/view/level/stations/landmarkFacing';

// Scenario: Look at a centrepiece
test('the play camera never sees a landmark with a face from behind', () => {
  for (const glb of ['sodium_lamp_rack', 'biome_hub_projection_frame', 'biome_astrolabe_arch'])
    for (let a = -7; a < 7; a += 0.1)
      expect(Math.cos(landmarkTurn(`/assets/landmarks/${glb}.glb`, a) - CAMERA.azimuth)).toBeGreaterThan(0.8);
});

test('a landmark without a face keeps its turn', () =>
  expect(landmarkTurn('/assets/landmarks/void_door_frame.glb', 2.5)).toBe(2.5));
