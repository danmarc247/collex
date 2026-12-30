/**
 * How floor paint looks: a hard outline one screen pixel wide, a thick dark rim, a scraped middle
 * that lets the floor through, wet when new and matt when old (`ref-08`).
 *
 * Works on the stored distance in metres, so the outline is as sharp as the screen at every zoom.
 */
import {
  dFdx,
  dFdy,
  dot,
  float,
  length,
  max,
  min,
  mix,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { FloatNode, Vec2Node, Vec3Node } from '../../../../engine/fx';
import { PAINT } from '../tuning';

/** Places along a hair where the noise is read, in hair lengths. */
const HAIR_TAPS = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5] as const;

export interface PaintNodes {
  /** Pigment, with rim and scrape marks. */
  color: Vec3Node;
  /** 0 bare floor .. 1 closed paint. */
  coverage: FloatNode;
  /** What thin paint leaves of the floor's own colour: it stains, it never bleaches. */
  stain: Vec3Node;
  /** 0 dry .. 1 just thrown. */
  wet: FloatNode;
  roughness: FloatNode;
  /** World normal of the paint surface; flat without `relief`. */
  normal: Vec3Node;
  /** Light the paint gives off by itself. */
  glow: Vec3Node;
}

export interface PaintInput {
  world: Vec2Node;
  color: Vec3Node;
  distance: FloatNode;
  age: FloatNode;
  direction: Vec2Node;
  grain: THREE.Texture;
  relief: boolean;
}

/** Self-light of pigment: warm colours stay paint, cyan keeps a faint charge, greys and black none. */
export function paintGlow(rgb: Vec3Node, amount: FloatNode): Vec3Node {
  const high = max(max(rgb.r, rgb.g), rgb.b);
  const low = min(min(rgb.r, rgb.g), rgb.b);
  const cold = smoothstep(0.2, 0.8, rgb.b.div(high.max(1e-4)));
  return rgb
    .mul(high.sub(low))
    .mul(mix(float(PAINT.glow.warm), float(PAINT.glow.cold), cold))
    .mul(amount);
}

export function shadePaint(i: PaintInput): PaintNodes {
  const { world, direction } = i;
  // Hairs: fine noise dragged along the throw. Offsets, not rotated coordinates, so neighbouring throws
  // blend without a seam. The direction is stored as its double angle.
  const drag = vec2(
    direction.x.add(1).mul(0.5).max(0).sqrt(),
    direction.x
      .oneMinus()
      .mul(0.5)
      .max(0)
      .sqrt()
      .mul(mix(float(-1), float(1), step(0, direction.y))),
  ).mul(PAINT.hairMetres / PAINT.grainMetres);
  const at = world.div(PAINT.grainMetres);
  let dragged: FloatNode = float(0);
  for (const k of HAIR_TAPS)
    dragged = dragged.add(texture(i.grain, at.add(drag.mul(k))).r as unknown as FloatNode);
  const hair = dragged.div(HAIR_TAPS.length).sub(0.5).mul(1.7).add(0.5).clamp(0, 1);
  const pull = texture(i.grain, world.div(PAINT.grainMetres * 1.9)).g as unknown as FloatNode;

  // The outline follows the hairs by a few centimetres.
  const d = i.distance.add(hair.sub(0.5).mul(PAINT.torn));
  const pixel = max(length(dFdx(world)), length(dFdy(world))).max(1e-4);
  const inside = smoothstep(pixel.mul(-0.6), pixel.mul(0.6), d);

  const middle = smoothstep(PAINT.rim * 0.4, PAINT.rim * 2.2, d);
  const rim = float(1).sub(middle);
  // Paint gathers at the rim and in broad pulls; between them the knife left a film.
  const film = middle.mul(smoothstep(0.6, 0.36, pull.mul(0.62).add(hair.mul(0.38))));
  const gap = smoothstep(0.76, 0.9, hair).mul(film);
  const coverage = inside.mul(float(1).sub(max(gap, film.mul(0.62))));
  const stain = mix(
    vec3(1),
    min(i.color.mul(1.15).add(0.012), vec3(1)),
    inside.mul(float(1).sub(gap.mul(0.6))),
  );

  const wet = float(1).sub(smoothstep(PAINT.drySeconds * 0.2, PAINT.drySeconds, i.age));
  const body = mix(float(0.42), float(0.96), pull).mul(mix(float(0.78), float(1.12), hair));
  const shade = body.mul(mix(float(1), float(PAINT.rimShade), rim));
  const color = i.color.mul(shade).mul(mix(float(0.78), float(1), wet));
  // Only the thick ridges stay glossy; a mirror over the whole pool would hide its colour.
  const ridge = smoothstep(0.72, 0.95, pull.mul(0.8).add(hair.mul(0.2))).mul(middle);
  const fresh = mix(float(PAINT.roughness.damp), float(PAINT.roughness.wet), ridge);
  const roughness = mix(float(PAINT.roughness.dry), fresh, wet);

  let normal: Vec3Node = vec3(0, 1, 0);
  if (i.relief) {
    // From the smooth distance: hairs are finer than a pixel at this range and would sparkle.
    const height = smoothstep(0, PAINT.rim * 1.6, i.distance).mul(PAINT.relief);
    const px = dFdx(world);
    const py = dFdy(world);
    const hx = dFdx(height);
    const hy = dFdy(height);
    const det = px.x.mul(py.y).sub(px.y.mul(py.x));
    const safe = det.abs().max(1e-9).mul(det.sign());
    const slope = vec2(hx.mul(py.y).sub(hy.mul(px.y)), hy.mul(px.x).sub(hx.mul(py.x))).div(safe);
    // Steep steps between pixels far away would sparkle.
    const calm = float(1).div(max(length(slope).mul(1.4), 1));
    const n = slope.mul(calm);
    normal = vec3(n.x.negate(), 1, n.y.negate()).div(dot(n, n).add(1).sqrt());
  }
  return { color, coverage, stain, wet, roughness, normal, glow: paintGlow(i.color.mul(shade), coverage) };
}
