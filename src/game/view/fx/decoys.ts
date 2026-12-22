import type { Sim } from '../../../sim/sim';
import { Decoy, Position } from '../../../sim/traits';
import { DODGE } from '../../../sim/tuning';
import type { CameraBasis } from './shared';
import { SHAPE, type SpriteBatch } from './sprites';

// Holographic head, torso, arms and feet in the camera plane, anchored to the abandoned position.
const parts = [
  [0, 0.68, 0.36],
  [0, 0.31, 0.52],
  [0, 0, 0.39],
  [-0.31, 0.21, 0.23],
  [0.31, 0.21, 0.23],
  [-0.14, -0.29, 0.25],
  [0.14, -0.29, 0.25],
  [-0.18, -0.5, 0.21],
  [0.18, -0.5, 0.21],
] as const;

export function drawDecoys(world: Sim['world'], cam: CameraBasis, batch: SpriteBatch): void {
  for (const entity of world.query(Decoy, Position)) {
    const p = entity.get(Position);
    const life = entity.get(Decoy)?.steps ?? 0;
    if (!p || life <= 0) continue;
    const alpha = Math.min(1, life / (DODGE.decoySteps * 0.2));
    batch.billboard(cam, p.x, 0.96, p.z, 1.35, 0, 0.05, 0.85, 1, 0.36 * alpha, SHAPE.ring, 0, 0);
    for (const [x, y, size] of parts) {
      batch.billboard(
        cam,
        p.x + x * cam.right.x + y * cam.up.x,
        0.96 + x * cam.right.y + y * cam.up.y,
        p.z + x * cam.right.z + y * cam.up.z,
        size,
        0,
        0.03,
        0.85,
        1,
        0.78 * alpha,
        SHAPE.drop,
        0,
        0,
      );
    }
  }
}
