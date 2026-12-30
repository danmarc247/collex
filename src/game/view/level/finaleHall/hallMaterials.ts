/**
 * Materials of the hall. Both are unlit and painted: no lamp, flash or shot changes them, nothing in
 * them blinks, and their brightest tone stays below the bloom. Only the clouds drift, very slowly;
 * with reduced motion they stand still.
 */
import {
  abs,
  attribute,
  float,
  length,
  mix,
  mx_noise_float,
  normalLocal,
  positionLocal,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import type { LevelUniforms } from '../uniforms';
import { HALL } from './layout';
import { sunkPosition } from './sink';
import { PART } from './slabGeometry';

const tone = (hex: number): Vec3Node => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b) as Vec3Node;
};
/** 1 on a line of half width `w` around 0, with a soft edge. */
const line = (d: FloatNode, w: number): FloatNode => float(1).sub(smoothstep(w, w + 0.025, abs(d)));

export function createSlabMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  m.name = 'finale-hall-slabs';
  const out = attribute('aOut', 'vec2');
  m.positionNode = sunkPosition(out, HALL.slab);

  const part = attribute('aPart', 'vec3');
  const at = varying(part.xy);
  const kind = varying(part.z);
  const isOpen = float(1).sub(step(0.5, kind));
  const isBird = step(PART.bird - 0.5, kind);
  // How far a face looks back at the chair (1), or stands across like the inside of an opening (0).
  const facing = varying(normalLocal.xz.dot(out).negate().max(0));
  const upward = varying(normalLocal.y);

  // Board-marked concrete in its own shade: the light is behind it.
  const grain = mx_noise_float(vec2(at.x.mul(1.7), at.y.mul(0.5))).mul(0.16);
  const boards = line(at.y.mul(0.8).fract().sub(0.5), 0.012).mul(0.3);
  const concrete = tone(0x35373a).mul(grain.add(0.95)).mul(float(1).sub(boards));
  const low = smoothstep(0, 5, at.y).mul(0.45).add(0.55);
  // Crimson rims round the openings, and one upright conduit on the plain slabs.
  const r = length(at.sub(vec2(0, HALL.opening.y)));
  const { radius, slotIn, slotOut } = HALL.opening;
  const rims = line(r.sub(radius + 0.09), 0.06)
    .max(line(r.sub(slotIn - 0.08), 0.045))
    .max(line(r.sub(slotOut + 0.09), 0.06));
  const conduit = line(abs(at.x).sub(2.4), 0.05).max(line(abs(at.x).sub(2.65), 0.03));
  const crimson = mix(conduit, rims, isOpen).mul(facing);
  const front = mix(concrete.mul(low), tone(0xa01c30), crimson);
  // The sides are the same stained concrete. The sun behind the slabs only grazes them, in long broken streaks.
  const run = mx_noise_float(vec2(at.x.mul(5), at.y.mul(0.35)));
  const grazed = smoothstep(0.1, 0.55, run)
    .mul(low)
    .mul(float(1).sub(smoothstep(0.5, 0.9, upward.abs()).mul(0.6)));
  const reveal = mix(concrete.mul(low).mul(1.25), tone(0x6d6455).mul(grain.add(0.9)), grazed.mul(0.7));
  const slab = mix(reveal, front, smoothstep(0.3, 0.7, facing));
  m.colorNode = mix(slab, tone(0x1b2126), isBird);
  return m;
}

export function createViewMaterial(u: LevelUniforms): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  m.name = 'finale-hall-view';
  const flat = positionLocal.xz.sub(vec2(HALL.centre.x, HALL.centre.z));
  const out = flat.div(length(flat).max(0.001));
  m.positionNode = sunkPosition(out as Vec2Node, HALL.view, 7);

  const y = varying(positionLocal.y);
  const way = varying(out);
  // Sunlit sky: pale and warm over the shore, blue above, with wide soft clouds.
  const drift = u.airTime.mul(0.003);
  const cloud = smoothstep(
    0.02,
    0.5,
    mx_noise_float(vec3(way.x.mul(9).add(drift), y.mul(0.9), way.y.mul(9))).add(
      mx_noise_float(vec3(way.x.mul(21).add(drift), y.mul(2.1), way.y.mul(21))).mul(0.4),
    ),
  );
  const sky = mix(tone(0xd9d6c4), tone(0x7fb0d2), smoothstep(1, 4.6, y));
  const clouded = mix(sky, tone(0xe4e4dc), cloud.mul(0.7));
  // A green shore with an uneven crest, and calm water with still, flat bands of light.
  const crest = mx_noise_float(vec3(way.x.mul(14), 0, way.y.mul(14)))
    .mul(0.28)
    .add(1.35);
  const green = mix(
    tone(0x3b4f2c),
    tone(0x71844c),
    mx_noise_float(vec3(way.x.mul(60), y.mul(5), way.y.mul(60)))
      .add(0.5)
      .clamp(0, 1),
  );
  const ripple = mx_noise_float(vec3(way.x.mul(16), y.mul(9), way.y.mul(16)));
  const water = mix(tone(0x3f6f86), tone(0xa9c4c8), smoothstep(0.1, 0.55, ripple).mul(0.55));
  const land = mix(water, green, smoothstep(0.7, 0.74, y));
  m.colorNode = mix(land, clouded, smoothstep(crest.sub(0.03), crest.add(0.03), y)) as Vec3Node;
  return m;
}
