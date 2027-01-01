import {
  abs,
  dot,
  Fn,
  float,
  If,
  min,
  mix,
  screenSize,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { type Camera, type Node, type TextureNode, Vector3 } from 'three/webgpu';

type Pixel = Node<'vec4'>;
type UV = Node<'vec2'>;

/** Centre and projected radius in fractions of frame height, following the interpolated player. */
export function projectPlayer(target: Vector3, camera: Camera, at?: { x: number; z: number }) {
  if (!at) return target.set(0, 0, 0);
  target.set(at.x, 1, at.z).applyMatrix4(camera.matrixWorldInverse);
  if (target.z >= 0) return target.set(0, 0, 0);
  const radius = (0.95 * camera.projectionMatrix.elements[5]) / -target.z;
  target.applyMatrix4(camera.projectionMatrix);
  return target.set(0.5 + target.x * 0.5, 0.5 - target.y * 0.5, radius);
}

/** Resolve stair steps left by shading and coverage on bright floors. Use the existing
 * scene read, with four extra taps only near the player. Preserve straight edges. */
export function playerEdges(scene: TextureNode) {
  const centre = uniform(new Vector3());
  const sample = Fn(([at]: [UV]) => {
    const pixel = (scene.sample(at) as Pixel).toVar();
    const distance = at.sub(centre.xy).mul(screenSize).length().div(screenSize.y);
    If(distance.lessThan(centre.z), () => {
      const tap = (x: number, y: number) =>
        (scene.sample(at.add(vec2(x, y).div(screenSize))).level(float(0)) as Pixel).rgb;
      const left = tap(-1, 0);
      const right = tap(1, 0);
      const up = tap(0, -1);
      const down = tap(0, 1);
      const luma = vec3(0.2126, 0.7152, 0.0722);
      const across = abs(dot(left.sub(right), luma));
      const along = abs(dot(up.sub(down), luma));
      const corner = smoothstep(0.07, 0.32, min(across, along));
      const fade = smoothstep(centre.z.mul(0.72), centre.z, distance).oneMinus();
      const average = left.add(right).add(up).add(down).mul(0.25);
      pixel.assign(vec4(mix(pixel.rgb, average, corner.mul(fade).mul(0.38)), pixel.a));
    });
    return pixel;
  });
  return { centre: centre.value, sample };
}
