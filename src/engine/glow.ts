/**
 * Which light glows. Lamps, signs and screens do, all of their light (`glowsLikeALamp`). Everything
 * else only when it is brighter than `from`, and only the part above it. White floors and fresh paint
 * in full light lie below or just above that, and spread no pale veil over the dark things on them:
 * the player, enemies and the outlines of attack markers.
 *
 * A lamp is marked in the alpha of the scene picture, which is 1 on every other solid surface and
 * which nothing reads after the glow. That costs no render target and no draw call.
 */
import { emissive, luminance, max, min, mix, output, smoothstep, vec3, vec4 } from 'three/tsl';
import type { MeshStandardNodeMaterial, Node, UniformNode } from 'three/webgpu';

/** Brighter than any lamp of the game; keeps the sum finite in half floats. */
const MAX_LIGHT = 1000;

/** Alpha of a lamp. High, because sparks, rain and light pools add their own alpha to a floor. */
const LAMP = 16;

/** Marks the parts of a solid material that shine by themselves. Its other parts stay as they are. */
export function glowsLikeALamp(material: MeshStandardNodeMaterial): void {
  const own = max(emissive.r, max(emissive.g, emissive.b));
  material.outputNode = vec4(output.rgb, output.a.add(smoothstep(0.2, 0.6, own).mul(LAMP)));
}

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
    const level = mix(from, 0, smoothstep(LAMP / 2, LAMP, input.a));
    const above = strongest.sub(level).max(0).div(strongest.max(0.0001));
    const on = smoothstep(threshold, threshold.add(smoothWidth), luminance(light));
    return vec4(light.mul(above).mul(on), on);
  };
}
