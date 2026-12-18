/**
 * TSL lookup of the floor decal map (decalMap.ts) and the shared atlas (kit/atlas.ts).
 *
 * For a world position: find the cell, read its tile id, rotation, colour and wear (nearest
 * texel), rotate the cell-local uv, and sample the atlas tile with explicit gradients (so mip
 * selection does not jump at cell borders). Worn decals are eaten away by grain noise.
 */
import { dFdx, dFdy, float, floor, fract, mix, mod, smoothstep, step, texture, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { sampleNoise } from '../../../../engine/fx/noiseTexture';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx/tsl';
import { ATLAS_TILES } from '../kit/atlas';
import { DECALS } from '../tuning';

export interface DecalSample {
  /** Paint / tape coverage 0..1 (already worn). */
  paint: FloatNode;
  /** Paint colour (linear). */
  color: Vec3Node;
  /** Darkening 0..1 (oil, cracks, slots, black stripes). */
  dark: FloatNode;
  /** Gloss / water 0..1. */
  gloss: FloatNode;
}

const byte = (v: FloatNode): FloatNode => floor(v.mul(255).add(0.5));

/** Cell-local uv rotated by `rot` quarter turns (see decalMap.ts). */
export function rotateLocal(l: Vec2Node, rot: FloatNode): Vec2Node {
  const r1 = vec2(l.y, l.x.oneMinus());
  const r2 = vec2(l.x.oneMinus(), l.y.oneMinus());
  const r3 = vec2(l.y.oneMinus(), l.x);
  const a = mix(l, r1, step(0.5, rot));
  const b = mix(a, r2, step(1.5, rot));
  return mix(b, r3, step(2.5, rot));
}

/** Atlas RGB of tile `id` at tile-local uv `t`, with mip gradients taken from `p` (metres). */
export function sampleAtlasTile(atlas: THREE.Texture, id: FloatNode, t: Vec2Node, p: Vec2Node): Vec3Node {
  const tile = vec2(mod(id, ATLAS_TILES), floor(id.div(ATLAS_TILES)));
  const auv = tile.add(t.clamp(0.008, 0.992)).div(ATLAS_TILES);
  return texture(atlas, auv).grad(dFdx(p).div(ATLAS_TILES), dFdy(p).div(ATLAS_TILES)).rgb;
}

export function sampleDecals(
  map: THREE.DataTexture,
  atlas: THREE.Texture,
  level: { w: number; h: number },
  p: Vec2Node,
): DecalSample {
  const cell = floor(p);
  const idx = texture(map, cell.add(0.5).div(vec2(level.w, level.h)));
  const id = byte(idx.r);
  const rot = byte(idx.g);
  const colId = byte(idx.b);
  const keep = idx.a;
  const s = sampleAtlasTile(atlas, id, rotateLocal(fract(p), rot), p);
  const present = step(0.5, id);
  const grain = sampleNoise(p.mul(0.37))
    .a.mul(0.6)
    .add(sampleNoise(p.mul(1.9)).r.mul(0.4));
  const worn = smoothstep(keep.oneMinus().sub(0.05), keep.oneMinus().add(0.2), grain);
  let col: Vec3Node = vec3(0, 0, 0);
  DECALS.colors.forEach((hex, i) => {
    const c = new THREE.Color(hex);
    const v = vec3(c.r, c.g, c.b);
    col = i === 0 ? v : mix(col, v, step(float(i - 0.5), colId));
  });
  return {
    paint: s.r.mul(present).mul(worn),
    color: col,
    dark: s.g.mul(present).mul(worn.mul(0.5).add(0.5)),
    gloss: s.b.mul(present),
  };
}
