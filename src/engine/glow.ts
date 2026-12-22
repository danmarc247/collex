/**
 * Which light glows: only what is brighter than `from`, and only the part above it. A lamp is many
 * times brighter and keeps its glow. White floors and fresh paint in full light lie below or just
 * above it, and no longer spread a pale veil over the dark things on them: the player, enemies and
 * the outlines of attack markers.
 */
import { luminance, max, min, smoothstep, vec3, vec4 } from 'three/tsl';
import type { Node, UniformNode } from 'three/webgpu';

/** Brighter than any lamp of the game; keeps the sum finite in half floats. */
const MAX_LIGHT = 1000;

interface HighPass {
  input: Node<'vec4'>;
  threshold: UniformNode<'float'>;
  smoothWidth: UniformNode<'float'>;
}

/** For `BloomNode.highPassFn`. The strongest channel counts, or coloured neon would lose its glow. */
export function glowAbove(from: number): (p: HighPass) => Node<'vec4'> {
  return ({ input, threshold, smoothWidth }) => {
    const light = min(input.rgb, vec3(MAX_LIGHT));
    const strongest = max(light.r, max(light.g, light.b));
    const above = strongest.sub(from).max(0).div(strongest.max(0.0001));
    const on = smoothstep(threshold, threshold.add(smoothWidth), luminance(light));
    return vec4(light.mul(above).mul(on), on);
  };
}
