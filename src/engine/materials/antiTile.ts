/**
 * Anti-tiling sampler for scanned PBR sets: kills the checkerboard that a repeating scan
 * shows from far away.
 *
 * The set is sampled twice: once as is, once rotated, scaled and offset. A low-frequency noise
 * mask picks between them, sharpened by the samples' own luminance so the transition follows
 * the material's features instead of fading through a blurry average (height-blend). Normals
 * from the rotated sample are rotated back so lighting stays consistent.
 *
 * With `breakup` off it degrades to one plain sample (low tier).
 */
import { float, mix, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import type { SurfaceMaps } from '../assets/loader';
import { sampleNoise } from '../fx/noiseTexture';
import type { FloatNode, Vec2Node, Vec3Node } from '../fx/tsl';

export interface ScanSample {
  /** Raw colour map value (sRGB decoded to linear by the texture). */
  color: Vec3Node;
  /** Occlusion, roughness, metalness. */
  orm: Vec3Node;
  /** Tangent-space normal (x along +u, y along +v, z out), not yet scaled. */
  normal: Vec3Node;
  /** The blend weight used (0 = first sample), for effects that want it. */
  mask: FloatNode;
}

export interface AntiTileOptions {
  breakup: boolean;
  /** Rotation of the second sample in radians. */
  angle?: number;
  /** Scale of the second sample. */
  scale?: number;
  /** Size of the mask's features in texture repeats. */
  maskScale?: number;
  /** Salt that moves the mask (use a different value per surface). */
  salt?: number;
}

const lum = (c: Vec3Node): FloatNode => c.dot(vec3(0.299, 0.587, 0.114));

export function antiTiledScan(maps: SurfaceMaps, uv: Vec2Node, o: AntiTileOptions): ScanSample {
  const normalAt = (q: Vec2Node): Vec3Node => texture(maps.normal, q).xyz.mul(2).sub(1);
  const cA = texture(maps.color, uv).rgb;
  const oA = texture(maps.orm, uv).rgb;
  const nA = normalAt(uv);
  if (!o.breakup) return { color: cA, orm: oA, normal: nA, mask: float(0) };

  const a = o.angle ?? 0.71;
  const s = o.scale ?? 0.83;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const salt = o.salt ?? 0;
  const uvB = vec2(uv.x.mul(c).sub(uv.y.mul(sn)), uv.x.mul(sn).add(uv.y.mul(c)))
    .mul(s)
    .add(vec2(0.37 + salt * 0.13, 0.71 - salt * 0.29));
  const cB = texture(maps.color, uvB).rgb;
  const oB = texture(maps.orm, uvB).rgb;
  const nBr = normalAt(uvB);
  // Rotate the second normal back into the first sample's frame (R transposed).
  const nB = vec3(nBr.x.mul(c).add(nBr.y.mul(sn)), nBr.x.mul(-sn).add(nBr.y.mul(c)), nBr.z);

  const m = sampleNoise(uv.div(o.maskScale ?? 5.5).add(vec2(salt * 0.17, salt * 0.41))).g;
  // Height blend: the brighter (higher) sample wins near the mask's middle.
  const w = smoothstep(0.42, 0.58, m.add(lum(cB).sub(lum(cA)).mul(0.6)));
  return {
    color: mix(cA, cB, w),
    orm: mix(oA, oB, w),
    normal: mix(nA, nB, w),
    mask: w,
  };
}
