/**
 * Contact shade: corners, creases and the floor under feet get less light from their surroundings.
 *
 * It is part of the light calculation of the materials (`builtinAOContext`), so it weakens the sky
 * light and reflections only. Lamps, glowing parts and what a lamp shines on keep their brightness,
 * and pale surfaces throw light back into their own corners (multi-bounce).
 *
 * The shade has to exist before the scene is drawn. A depth pass of its own would draw every body
 * twice, so it is computed from the depth of the frame before, and every surface point looks up the
 * place where it was in that frame. Places that were off screen are unshaded for one frame.
 *
 * Dark Zones have next to no light from their surroundings: there the shade could not be seen and still
 * took up to a millisecond of the graphics card. `use(false)` skips its passes.
 */
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import {
  builtinAOContext,
  Fn,
  float,
  getScreenPositionFromClip,
  mix,
  positionWorld,
  rtt,
  step,
  texture,
  textureSize,
  uniform,
  uv,
  vec2,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

export const CONTACT_SHADE = {
  /** Reach in metres. */
  radius: 0.9,
  scale: 1.25,
  thickness: 1,
  /** 0 to 1: how much of the found shade counts. */
  strength: 1,
  resolutionScale: 0.5,
} as const;

export interface ContactShade {
  /** Goes to the pass that draws the scene. */
  readonly context: ReturnType<typeof builtinAOContext>;
  /** Draws the shade or leaves it out. Never compiles anything: the materials stay as they are. */
  use(on: boolean): void;
  /** Call after the scene is drawn: the next frame looks its shade up from here. */
  remember(): void;
  dispose(): void;
}

export function createContactShade(depthTexture: THREE.DepthTexture, camera: THREE.Camera): ContactShade {
  // A plain texture, not the pass: the shade must not wait for the scene that needs it.
  const found = ao(texture(depthTexture), null as unknown as THREE.Node, camera);
  found.radius.value = CONTACT_SHADE.radius;
  found.scale.value = CONTACT_SHADE.scale;
  found.thickness.value = CONTACT_SHADE.thickness;
  found.resolutionScale = CONTACT_SHADE.resolutionScale;
  const raw = found.getTextureNode();

  // The search uses a pattern of 5 by 5 pixels. Nine smoothed samples 1.5 pixels apart even it out.
  const smooth = Fn(() => {
    const pixel = vec2(1).div(vec2(textureSize(raw, 0)));
    let sum: THREE.Node<'float'> = float(0);
    for (const x of [-1.5, 0, 1.5])
      for (const y of [-1.5, 0, 1.5]) sum = sum.add(raw.sample(uv().add(pixel.mul(vec2(x, y)))).r);
    return vec4(sum.div(9), 0, 0, 1);
  })();
  const blurred = rtt(smooth, null, null, {
    type: THREE.UnsignedByteType,
    format: THREE.RedFormat,
    depthBuffer: false,
  }).setResolutionScale(CONTACT_SHADE.resolutionScale);
  blurred.name = 'Contact shade';

  // Both draw themselves once a frame. Without them the materials read an old picture at strength 0.
  let on = true;
  for (const node of [found, blurred] as { updateBefore(frame: THREE.NodeFrame): unknown }[]) {
    const draw = node.updateBefore.bind(node);
    node.updateBefore = (frame) => (on ? draw(frame) : undefined);
  }

  const amount = uniform(CONTACT_SHADE.strength as number);
  const lastView = uniform(new THREE.Matrix4());
  const shade = Fn(() => {
    const at = getScreenPositionFromClip(lastView.mul(vec4(positionWorld, 1)));
    const seen = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));
    return mix(float(1), blurred.sample(at).r, seen.mul(amount));
  })();

  return {
    context: builtinAOContext(shade),
    use(next) {
      on = next;
      amount.value = next ? CONTACT_SHADE.strength : 0;
    },
    remember() {
      lastView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    },
    dispose() {
      found.dispose();
      blurred.dispose();
    },
  };
}
