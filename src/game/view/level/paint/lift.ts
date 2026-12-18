/**
 * Paint lifting off the floor at the start of the Collapse (story-four-acts 6.8). One shared
 * uniform, 0 (every splat in place) to 1 (the floor is bare); the game writes it each frame from the
 * Collapse timeline (`CollapseControls.lift`). `PaintLayer.sample` reads it, so every floor material
 * peels at once, in ragged patches, with no extra draw call. TSL only.
 */
import { clamp, float, sin, uniform, vec4 } from 'three/tsl';
import type { FloatNode, Vec2Node, Vec4Node } from '../../../../engine/fx/tsl';

/** 0..1 how much of the paint has lifted. */
export const paintLift = uniform(0);

/** Called once per presented frame by the game. */
export function setPaintLift(v: number): void {
  paintLift.value = Math.max(0, Math.min(1, v));
}

/** Smooth patchy field in 0..1 over the floor: where the paint lets go first (high = last). */
function patches(p: Vec2Node): FloatNode {
  const a = sin(p.x.mul(0.9).add(sin(p.y.mul(1.3)).mul(1.7)));
  const b = sin(
    p.y
      .mul(1.1)
      .add(sin(p.x.mul(0.7)).mul(2.1))
      .add(1.3),
  );
  const c = sin(
    p.x
      .add(p.y)
      .mul(2.3)
      .add(sin(p.x.sub(p.y).mul(3.1))),
  );
  return a.mul(0.3).add(b.mul(0.3)).add(c.mul(0.1)).add(0.5) as FloatNode;
}

/** The paint sample with the lift applied: coverage thins in patches and the pigment glows as it goes. */
export function liftPaint(world: Vec2Node, sampled: Vec4Node): Vec4Node {
  const peel = clamp(paintLift.mul(1.7).sub(patches(world).mul(0.7)), 0, 1);
  const keep = float(1).sub(peel);
  return vec4(sampled.rgb.mul(peel.mul(1.6).add(1)), sampled.a.mul(keep)) as Vec4Node;
}
