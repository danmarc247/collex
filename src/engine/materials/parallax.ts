/**
 * Cheap one-step parallax from a scan's height map (white = high), for detailed tiers.
 *
 * Shifts the lookup coordinate along the tangent-space view direction by the local height, so
 * pits and ridges slide against the surface as the camera moves, and returns the height for
 * cavity shading. One extra texture fetch; call before the colour/normal lookups.
 */
import { texture } from 'three/tsl';
import type { Texture } from 'three/webgpu';
import type { FloatNode, Vec2Node } from '../fx/tsl';

export interface ParallaxResult {
  uv: Vec2Node;
  /** Height at the shifted coordinate (0 low .. 1 high). */
  height: FloatNode;
}

/**
 * @param viewXY tangent-space view direction divided by its normal component, pre-clamped.
 * @param scale  shift in texture repeats at full height (about 0.02 to 0.05).
 */
export function parallaxUv(height: Texture, uv: Vec2Node, viewXY: Vec2Node, scale: number): ParallaxResult {
  const h0 = texture(height, uv).r;
  const shifted = uv.add(viewXY.mul(h0.sub(0.5).mul(scale)));
  return { uv: shifted, height: texture(height, shifted).r };
}
