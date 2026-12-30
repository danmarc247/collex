/**
 * Instanced flat decals: one draw call per batch for every telegraph, swing trail, shock ring and
 * loot ground ring. Each instance is a 2 x 2 quad in its local XZ plane (local +z is "forward",
 * matching Facing: angle = atan2(dx, dz)); the fragment shader draws the shape from per-instance
 * parameters, so a cone, a circle, a line and a star cost the same.
 *
 * Shapes (DECAL):
 * - disk:    filled circle, fills from the centre outward (area slams)
 * - sector:  cone of `arc` radians, fills outward (sweeps, cones)
 * - line:    rectangle along +z, fills from the near end (lunges, shots)
 * - ring:    thin circle of radius `fill` (shock waves)
 * - polygon: outline with `sides` (0 circle, -2 double ring, 3..n polygon, -5 star) (loot tiers)
 * - band:    annulus sector from `inner` to 1, swept by `fill` (weapon swing trails)
 * - casing, chips, burn, gouge, arcs: what a fight leaves on the floor (./traces/traceShapes.ts), alpha batch only
 * Telegraph shapes carry animated hazard stripes, a strike flash and an outline that reads on every
 * ground (./markerEdge.ts).
 */

import {
  abs,
  atan,
  color,
  cos,
  Fn,
  float,
  floor,
  fract,
  fwidth,
  If,
  instancedBufferAttribute,
  length,
  max,
  min,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { screenPlate } from '../atmosphere';
import { edgeDistanceFor, MARKER_EDGE, markerEdge } from './markerEdge';
import { viewTime } from './shared';
import { drawTrace } from './traces/traceShapes';

/** Marks on the floor that tell the player something. The same on every tier: a tier may not hide a warning. */
export const GROUND_MARKS = 240;

export const DECAL = {
  disk: 0,
  sector: 1,
  line: 2,
  ring: 3,
  polygon: 4,
  band: 5,
  casing: 6,
  chips: 7,
  burn: 8,
  gouge: 9,
  arcs: 10,
} as const;

type F = Node<'float'>;

/** Attack markers on white floors: dark stripes and strike instead of amber and white, and more cover. */
const LIGHT_FLOOR = { stripe: 0x3d0a06, strike: 0x4a0805, cover: 1.8 } as const;

/** Reusable description of one decal instance (mutate and pass; nothing allocates). */
export interface DecalSpec {
  x: number;
  y: number;
  z: number;
  angle: number;
  /** Half extents in metres along local x and z. */
  sx: number;
  sz: number;
  shape: number;
  color: THREE.Color;
  alpha: number;
  fill: number;
  arc: number;
  flash: number;
  sides: number;
  inner: number;
  seed: number;
  gain: number;
  /** Hazard stripes on (telegraphs). */
  stripes: number;
}

export function decalSpec(): DecalSpec {
  return {
    x: 0,
    y: 0,
    z: 0,
    angle: 0,
    sx: 1,
    sz: 1,
    shape: 0,
    color: new THREE.Color(1, 1, 1),
    alpha: 1,
    fill: 1,
    arc: Math.PI * 2,
    flash: 0,
    sides: 0,
    inner: 0.1,
    seed: 0,
    gain: 1,
    stripes: 0,
  };
}

export class DecalBatch {
  readonly mesh: THREE.InstancedMesh;
  readonly capacity: number;
  /** 1 for attack markers (hazard stripes), 0 for loot rings, trails and scuffs. */
  readonly isAttack: Node<'float'>;
  private readonly cAttr: THREE.InstancedBufferAttribute;
  /**
   * 1 on the white floors of Sector IV: there the stripes of an attack are dark instead of amber, and
   * the marker covers more of the floor. 0 everywhere else.
   */
  readonly lightFloor = uniform(0);
  /** 1 with reduced motion or reduced flashing: the hazard stripes stand still. */
  readonly still = uniform(0);
  private readonly aAttr: THREE.InstancedBufferAttribute;
  private readonly bAttr: THREE.InstancedBufferAttribute;
  private readonly m: Float32Array;
  count = 0;
  /** Number of active attack marker instances (`stripes > 0`) pushed this frame. */
  attackCount = 0;
  /** Exclusive upper index covering all attack markers pushed this frame (0 when `attackCount === 0`). */
  attackEnd = 0;
  /** Places kept free for attack markers: every other mark stops short of them. */
  reserved = 0;

  constructor(capacity: number, additive: boolean, name: string, stripeA = 0xff2a1a, stripeB = 0xffb347) {
    this.capacity = capacity;
    const geo = screenPlate(2, 2);
    geo.rotateX(-Math.PI / 2);
    this.cAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.aAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.bAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    const col = instancedBufferAttribute(this.cAttr, 'vec4') as unknown as Node<'vec4'>;
    const A = instancedBufferAttribute(this.aAttr, 'vec4') as unknown as Node<'vec4'>;
    const B = instancedBufferAttribute(this.bAttr, 'vec4') as unknown as Node<'vec4'>;
    const shape = A.x as unknown as F;
    const fill = A.y as unknown as F;
    const arc = A.z as unknown as F;
    const flash = A.w as unknown as F;
    const sides = B.x as unknown as F;
    const inner = B.y as unknown as F;
    const gain = B.z as unknown as F;
    const stripes = B.w as unknown as F;
    this.isAttack = stripes;

    // Geometry is 2 x 2 in xz: local coordinates in -1..1.
    const p = vec2(positionGeometry.x, positionGeometry.z) as unknown as Node<'vec2'>;
    const half = arc.mul(0.5) as F;
    const aa = 0.02;
    const light = this.lightFloor as unknown as F;

    // Uniform-per-instance shape & stripe branching: each decal evaluates only its own shape
    // and non-attack decals skip hazard stripes and outline distance math entirely.
    const evalDecal = Fn(() => {
      const mask = float(0).toVar();
      const r = float(0).toVar();
      const theta = float(0).toVar();
      const tone = float(1).toVar();
      // Taken here: WGSL allows no derivative inside a branch.
      const pixel = float(aa).toVar();
      if (!additive) pixel.assign(max(fwidth(p.x), fwidth(p.y)));

      const shapes = If(shape.lessThan(0.5), () => {
        // Disk: filled circle, fills from centre outward.
        r.assign(length(p));
        const inCircle = float(1).sub(smoothstep(1 - aa, 1, r));
        const filled = float(1).sub(smoothstep(fill.sub(aa), fill, r));
        const rim = smoothstep(0.9, 0.96, r).mul(inCircle);
        const edgeA = float(1)
          .sub(smoothstep(0.0, 0.05, half.sub(abs(atan(p.x, p.y)))))
          .mul(step(half, 3.1));
        const tele = filled.mul(0.42).add(0.1).add(max(rim, edgeA)).min(1);
        mask.assign(inCircle.mul(tele));
      })
        .ElseIf(shape.lessThan(1.5), () => {
          // Sector: cone of `arc` radians, fills outward.
          r.assign(length(p));
          theta.assign(atan(p.x, p.y));
          const inCircle = float(1).sub(smoothstep(1 - aa, 1, r));
          const inArc = float(1)
            .sub(smoothstep(half.sub(0.02), half, abs(theta)))
            .max(step(3.1, half));
          const filled = float(1).sub(smoothstep(fill.sub(aa), fill, r));
          const rim = smoothstep(0.9, 0.96, r).mul(inCircle);
          const edgeA = float(1)
            .sub(smoothstep(0.0, 0.05, half.sub(abs(theta))))
            .mul(step(half, 3.1));
          const tele = filled.mul(0.42).add(0.1).add(max(rim, edgeA)).min(1);
          mask.assign(inCircle.mul(inArc).mul(tele));
        })
        .ElseIf(shape.lessThan(2.5), () => {
          // Line: forward fill along +z (p.y from -1 to 1).
          const v = p.y.add(1).mul(0.5);
          const lineFill = float(1).sub(smoothstep(fill.sub(0.02), fill, v));
          const lineEdge = max(smoothstep(0.82, 0.92, abs(p.x)), smoothstep(0.96, 0.99, v));
          mask.assign(
            lineFill
              .mul(0.42)
              .add(0.1)
              .add(lineEdge)
              .min(1)
              .mul(float(1).sub(smoothstep(0.98, 1.0, abs(p.x)))),
          );
        })
        .ElseIf(shape.lessThan(3.5), () => {
          // Ring: thin circle at radius `fill`, thickness `inner`.
          r.assign(length(p));
          mask.assign(
            float(1)
              .sub(smoothstep(0.0, inner, abs(r.sub(fill))))
              .mul(float(1).sub(smoothstep(0.0, 0.25, r.sub(fill)))),
          );
        })
        .ElseIf(shape.lessThan(4.5), () => {
          // Polygon outline (loot tiers): sides 0 circle, -2 double ring, n polygon, -5 star.
          r.assign(length(p));
          theta.assign(atan(p.x, p.y));
          const spin = theta.add(viewTime.mul(0.5));
          const n = max(abs(sides), 3);
          const seg = float(Math.PI * 2).div(n);
          const polyD = cos(floor(spin.div(seg).add(0.5)).mul(seg).sub(spin)).mul(r);
          const starMod = abs(fract(spin.div(seg)).sub(0.5)).mul(2);
          const starR = mix(float(0.9), float(0.45), starMod);
          const isCircle = float(1).sub(step(0.5, abs(sides)));
          const isDouble = float(1).sub(step(0.5, abs(sides.add(2))));
          const isStar = float(1).sub(step(0.5, abs(sides.add(5))));
          const isPoly = float(1).sub(isCircle).sub(isDouble).sub(isStar).max(0);
          const outline = (d: F, at: F | number) => float(1).sub(smoothstep(0.0, inner, abs(d.sub(at))));
          const poly = outline(r as unknown as F, 0.85)
            .mul(isCircle)
            .add(max(outline(r as unknown as F, 0.9), outline(r as unknown as F, 0.62)).mul(isDouble))
            .add(outline(polyD as unknown as F, 0.85).mul(isPoly))
            .add(outline(r as unknown as F, starR as unknown as F).mul(isStar));
          const polyFill = float(1)
            .sub(smoothstep(0.0, 0.9, r))
            .mul(0.25);
          mask.assign(poly.add(polyFill));
        })
        .ElseIf(shape.lessThan(5.5), () => {
          // Swing band: annulus inner..1 within the arc, swept by fill.
          r.assign(length(p));
          theta.assign(atan(p.x, p.y));
          const inArc = float(1)
            .sub(smoothstep(half.sub(0.02), half, abs(theta)))
            .max(step(3.1, half));
          const s = theta.add(half).div(max(arc, 0.001));
          const inBand = smoothstep(inner, inner.add(0.08), r).mul(float(1).sub(smoothstep(0.94, 1.0, r)));
          const swept = step(s, fill).mul(smoothstep(fill.sub(0.7), fill, s));
          mask.assign(
            inBand
              .mul(inArc)
              .mul(swept)
              .mul(smoothstep(inner, 1.0, r).mul(0.7).add(0.3)),
          );
        });
      if (!additive)
        shapes.Else(() =>
          drawTrace(
            { shape, p, amount: fill, seed: arc, half: sides, form: inner, pixel: pixel as unknown as F },
            mask as unknown as F,
            tone as unknown as F,
          ),
        );

      const base = vec3(col.xyz).toVar();
      const coverScale = float(1).toVar();
      If(stripes.greaterThan(0.5), () => {
        const crawl = viewTime.mul(1.6).mul(float(1).sub(this.still as unknown as F));
        const stripe = step(0.62, fract(p.x.add(p.y).mul(5.5).sub(crawl)));
        const second = mix(color(stripeB), color(LIGHT_FLOOR.stripe), light);
        const hazard = mix(color(stripeA), second, stripe.mul(0.8));
        base.assign(mix(col.xyz, hazard, stripes));
        coverScale.assign(mix(float(1), float(LIGHT_FLOOR.cover), light.mul(stripes)));
      });

      const strike = mix(vec3(1, 0.96, 0.9), color(LIGHT_FLOOR.strike), light);
      const struck = (c: Node<'vec3'>) => mix(c, strike, flash.mul(0.85)) as unknown as Node<'vec3'>;
      const rgb = struck(base as unknown as Node<'vec3'>);
      const a = mask.mul(coverScale).mul(col.w).mul(flash.mul(0.5).add(1)).min(1);

      if (additive) {
        return vec4(rgb.mul(a.mul(gain)), a);
      }

      const outRgb = rgb.mul(gain).mul(tone).toVar();
      const outA = a.toVar();
      // Attack markers (stripes on) bring their half extents in `sides` and `inner`, see push().
      If(stripes.greaterThan(0.5).and(shape.lessThan(DECAL.line + 0.5)), () => {
        const away = edgeDistanceFor(shape, {
          x: p.x as F,
          z: p.y as F,
          r: r as unknown as F,
          theta: theta as unknown as F,
          half,
          sx: sides,
          sz: inner,
        });
        const edge = markerEdge(away, sides);
        const edgeCover = min(col.w.mul(MARKER_EDGE.cover), 1).mul(stripes);
        const dark = edge.dark.mul(edgeCover);
        // The rim is all amber: red stripes in it would vanish on red paint.
        const rimColor = struck(color(stripeB) as unknown as Node<'vec3'>);
        const lit = mix(rgb, rimColor, edge.rim.mul(stripes));
        outRgb.assign(mix(lit.mul(gain), color(MARKER_EDGE.color), edge.dark.mul(stripes)));
        outA.assign(max(a, max(dark, edge.rim.mul(edgeCover))));
      });
      return vec4(outRgb, outA);
    })();

    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = `fx_decals_${name}`;
    mat.transparent = true;
    mat.depthWrite = false;
    // A swing from the left is a mirrored one. Both sides in one drawing.
    mat.side = THREE.DoubleSide;
    mat.forceSinglePass = true;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
    if (additive) mat.blending = THREE.AdditiveBlending;
    mat.colorNode = evalDecal.xyz;
    mat.opacityNode = evalDecal.w;

    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.name = `fx_decals_${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = additive ? 12 : 10;
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }

  begin(): void {
    this.count = 0;
    this.attackCount = 0;
    this.attackEnd = 0;
  }

  push(d: DecalSpec): void {
    if (this.count >= this.capacity - (d.stripes > 0 ? 0 : this.reserved)) return;
    const i = this.count++;
    if (d.stripes > 0) {
      this.attackCount++;
      this.attackEnd = i + 1;
    }
    const cs = Math.cos(d.angle);
    const sn = Math.sin(d.angle);
    // Rotation about y by `angle` (local +z turns toward atan2 direction), scaled by sx, sz.
    const m = this.m;
    const o = i * 16;
    m[o] = cs * d.sx;
    m[o + 1] = 0;
    m[o + 2] = -sn * d.sx;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = 1;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = sn * d.sz;
    m[o + 9] = 0;
    m[o + 10] = cs * d.sz;
    m[o + 11] = 0;
    m[o + 12] = d.x;
    m[o + 13] = d.y;
    m[o + 14] = d.z;
    m[o + 15] = 1;
    const c = this.cAttr.array as Float32Array;
    c[i * 4] = d.color.r;
    c[i * 4 + 1] = d.color.g;
    c[i * 4 + 2] = d.color.b;
    c[i * 4 + 3] = d.alpha;
    const a = this.aAttr.array as Float32Array;
    a[i * 4] = d.shape;
    a[i * 4 + 1] = d.fill;
    a[i * 4 + 2] = d.arc;
    a[i * 4 + 3] = d.flash;
    const b = this.bAttr.array as Float32Array;
    // Circle, cone and lane do not use `sides` and `inner`; an attack marker needs its size there.
    const marker = d.stripes > 0 && d.shape <= DECAL.line;
    b[i * 4] = marker ? d.sx : d.sides;
    b[i * 4 + 1] = marker ? d.sz : d.inner;
    b[i * 4 + 2] = d.gain;
    b[i * 4 + 3] = d.stripes;
  }

  end(): void {
    const n = this.count;
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    const im = this.mesh.instanceMatrix;
    im.clearUpdateRanges();
    im.addUpdateRange(0, n * 16);
    im.needsUpdate = true;
    this.flush(this.cAttr, n);
    this.flush(this.aAttr, n);
    this.flush(this.bAttr, n);
  }

  private flush(a: THREE.InstancedBufferAttribute, n: number): void {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * 4);
    a.needsUpdate = true;
  }

  dispose(): void {
    this.cAttr.dispose();
    this.aAttr.dispose();
    this.bAttr.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
