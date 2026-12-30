/**
 * Hatching: short strokes on the side of a shape that is turned away from the light, where no lamp reaches
 * it. The strokes hang on the shape, not on the picture, and are filtered to the size of a pixel; beyond
 * the normal game distance they melt into an even tone, so nothing shimmers when the camera moves.
 */
import {
  clamp,
  diffuseColor,
  dot,
  float,
  floor,
  fract,
  fwidth,
  hash,
  luminance,
  max,
  mix,
  modelScale,
  normalView,
  output,
  positionGeometry,
  positionView,
  positionViewDirection,
  smoothstep,
  vec3,
  vec4,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { drawContour, pixelAt } from './contour';
import { gloss } from './gloss';
import { contoursOn, HATCH, inkHatch, inkLine } from './look';

type F = Node<'float'>;
type V = Node<'vec3'>;

/** Two ways the strokes run; the second serves faces the first would only graze. */
const ACROSS = [vec3(0.42, 0.86, 0.29), vec3(-0.75, 0.22, 0.62)] as const;
/** Where the light comes from in an ink drawing: above, from the left, as in `metalBounce`. */
const LIGHT = vec3(-0.5, 0.78, 0.37);

/** How much of a pixel the strokes cover, 0 to 1, and how far they are drawn at all at this distance. */
function strokes(at: V, across: V, gap: number): { cover: F; near: F; steep: F } {
  const run = dot(at, across).div(gap) as F;
  const pixel = fwidth(run).max(1e-5) as F;
  const row = floor(run) as F;
  const along = dot(at, vec3(across.z, across.x.negate(), across.y)).div(HATCH.length) as F;
  const bit = fract(along.add(hash(row.add(512)).mul(7))) as F;
  // Thick in the middle, thin at both ends.
  const end = bit
    .sub(HATCH.drawn / 2)
    .abs()
    .div(HATCH.drawn / 2) as F;
  const half = float(HATCH.stroke / 2).mul(clamp(end.mul(end).oneMinus(), 0, 1)) as F;
  const off = fract(run).sub(0.5).abs() as F;
  const cover = clamp(half.sub(off).div(pixel).add(0.5), 0, 1).mul(smoothstep(0, 0.02, half)) as F;
  const near = smoothstep(HATCH.fade[0], HATCH.fade[1], pixel).oneMinus() as F;
  // A face that lies along the rows would be one single stroke.
  const footprint = pixelAt(positionView.z.negate() as F).div(gap) as F;
  const steep = smoothstep(0.25, 0.6, pixel.div(footprint)) as F;
  return { cover, near, steep };
}

/** Factor on the light of a surface in its shade. */
function hatched(lit: V): F {
  const at = positionGeometry.mul(modelScale.y) as unknown as V;
  const turned = smoothstep(-0.25, 0.45, dot(normalView, LIGHT)).oneMinus() as F;
  const paint = max(luminance(diffuseColor.rgb), 0.02);
  const reached = smoothstep(0.5, 1.4, luminance(lit).div(paint)) as F;
  const shade = turned.mul(reached.oneMinus()) as F;
  const [first, second] = ACROSS;
  const a = strokes(at, first as unknown as V, HATCH.gap);
  const b = strokes(at, second as unknown as V, HATCH.gap);
  const cover = mix(b.cover.mul(b.steep), a.cover, a.steep) as F;
  const near = mix(b.near, a.near, a.steep) as F;
  const drawn = mix(float(1 + HATCH.paper), float(1 - HATCH.dark), cover) as F;
  return mix(float(1), drawn, shade.mul(near).mul(inkHatch)) as F;
}

/** For tiers without a contour: the surface darkens in the last pixels before it turns away. */
function turningAway(): F {
  const facing = dot(normalView, positionViewDirection).abs() as F;
  const pixels = facing.div(fwidth(facing).max(1e-4));
  return smoothstep(0.6, 2, pixels)
    .oneMinus()
    .mul(smoothstep(0.1, 0.4, facing).oneMinus())
    .mul(inkLine) as F;
}

/**
 * Gives a finished material the drawn look: polished parts that mirror, hatched shade and, if its geometry
 * carries one (`withContour`), the contour. Call it last, after colour, light and lamps are set.
 * `line`: false where the contour is a drawing of its own (`addContour`).
 */
export function inked(material: THREE.MeshStandardNodeMaterial, line: 'inside' | 'apart' = 'inside'): void {
  const shown = (material.outputNode ?? output) as unknown as Node<'vec4'>;
  let light = shown.rgb.add(gloss()).mul(hatched(shown.rgb as unknown as V));
  if (!contoursOn()) light = light.mul(turningAway().mul(0.85).oneMinus());
  material.outputNode = vec4(light, shown.a);
  if (contoursOn() && line === 'inside') drawContour(material);
}
