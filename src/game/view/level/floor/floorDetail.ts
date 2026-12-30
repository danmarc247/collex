/**
 * The scan of a floor, sharp near the camera and without a visible repeat.
 *
 * Build 131 showed one photograph of 3 m again and again. Close up its grain was as fine as the screen, but its
 * brown and black patches, wider than a hand, were four times as strong as that grain, so the eye saw blotches in
 * rows. Three steps change that and keep the mean colour:
 *  - `cut`: every slab lies on a part of the scan of its own; the joint hides the edge;
 *  - `calm`: the scan is divided by a blurred copy of itself, a small step of its own mip chain;
 *  - `grain`: the same scan again, smaller and turned, as brightness and relief.
 */
import { dFdx, dFdy, float, fract, mix, texture, vec2, vec3 } from 'three/tsl';
import type { SurfaceMaps } from '../../../../engine/assets/loader';
import type { FloatNode, Vec2Node, Vec3Node, Vec4Node } from '../../../../engine/fx';
import type { FloorDetail } from '../harmony/wearTable';

/** 32 pixels for the whole scan: about 9 cm each. */
const BLURRED = 5;
/** Turn of the second layer, so that no line of it runs along the first. */
const TURN = 0.65;

export interface ScanSampler {
  /** The maps at the place this slab shows. */
  read(map: SurfaceMaps['color']): Vec4Node;
  /** Colour with even patches and the second layer of grain. */
  color: Vec3Node;
  /** Brightness of the second layer round 1. */
  grain: FloatNode;
  /** Slope of the second layer, to add to the normal of the first. */
  slope: Vec2Node;
}

export function sampleScan(
  maps: SurfaceMaps,
  uvT: Vec2Node,
  slab: FloatNode,
  mean: { r: number; g: number; b: number },
  detail: FloorDetail,
): ScanSampler {
  // The joint between two slabs would otherwise read as a huge step and pick the blurriest picture.
  const dx = dFdx(uvT);
  const dy = dFdy(uvT);
  const place = detail.cut ? uvT.add(vec2(fract(slab.mul(37.7)), fract(slab.mul(91.3)))) : uvT;
  const read = (map: SurfaceMaps['color']) => texture(map, place).grad(dx, dy) as unknown as Vec4Node;

  const scan = read(maps.color).rgb;
  let color: Vec3Node = scan as unknown as Vec3Node;
  const weights = vec3(0.2126, 0.7152, 0.0722);
  const usual = mean.r * 0.2126 + mean.g * 0.7152 + mean.b * 0.0722;
  if (detail.calm > 0) {
    const patches = texture(maps.color, place).level(float(BLURRED)).rgb.dot(weights);
    const even = float(usual).div(patches.max(1e-3)).clamp(0.35, 2.6);
    const lit = scan.mul(mix(float(1), even, detail.calm));
    // Brown and black patches differ in hue as well: most of it goes, the brightness stays.
    const grey = vec3(mean.r, mean.g, mean.b).mul(lit.dot(weights).div(usual));
    color = mix(lit, grey, detail.calm * 0.8) as unknown as Vec3Node;
  }

  const c = Math.cos(TURN);
  const s = Math.sin(TURN);
  const turned = (v: Vec2Node) => vec2(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)));
  const small = turned(place as Vec2Node).mul(detail.finer);
  const sx = turned(dx as unknown as Vec2Node).mul(detail.finer);
  const sy = turned(dy as unknown as Vec2Node).mul(detail.finer);
  const light = texture(maps.color, small).grad(sx, sy).rgb.dot(weights);
  const grain = light
    .div(usual)
    .clamp(0.2, 2.6)
    .sub(1)
    .mul(detail.grain)
    .add(1)
    .max(0.08) as unknown as FloatNode;
  const bump = texture(maps.normal, small).grad(sx, sy).xy.mul(2).sub(1);
  // Back into the direction of the first layer.
  const slope = vec2(bump.x.mul(c).add(bump.y.mul(s)), bump.y.mul(c).sub(bump.x.mul(s)));
  return {
    read,
    color: color.mul(grain) as Vec3Node,
    grain,
    slope: slope.mul(Math.min(1, detail.grain) * 0.7) as unknown as Vec2Node,
  };
}
