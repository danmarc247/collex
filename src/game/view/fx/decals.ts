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
 * Telegraph shapes carry animated hazard stripes, a strike flash and an outline that reads on every
 * ground (./markerEdge.ts).
 */
import {
  abs,
  atan,
  color,
  cos,
  float,
  floor,
  fract,
  instancedDynamicBufferAttribute,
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
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { edgeDistance, MARKER_EDGE, markerEdge } from './markerEdge';
import { viewTime } from './shared';

/** Marks on the floor that tell the player something. The same on every tier: a tier may not hide a warning. */
export const GROUND_MARKS = 240;

export const DECAL = { disk: 0, sector: 1, line: 2, ring: 3, polygon: 4, band: 5 } as const;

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

function pick(shape: F, id: number): F {
  return float(1).sub(step(0.5, abs(shape.sub(id)))) as F;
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
  /** Places kept free for attack markers: every other mark stops short of them. */
  reserved = 0;

  constructor(capacity: number, additive: boolean, name: string, stripeA = 0xff2a1a, stripeB = 0xffb347) {
    this.capacity = capacity;
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    this.cAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.aAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.bAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    const col = instancedDynamicBufferAttribute(this.cAttr, 'vec4') as unknown as Node<'vec4'>;
    const A = instancedDynamicBufferAttribute(this.aAttr, 'vec4') as unknown as Node<'vec4'>;
    const B = instancedDynamicBufferAttribute(this.bAttr, 'vec4') as unknown as Node<'vec4'>;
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
    const r = length(p) as F;
    const theta = atan(p.x, p.y) as F;
    const half = arc.mul(0.5) as F;
    const aa = 0.02;

    // Stripes: diagonal hazard bands crawling outward.
    const crawl = viewTime.mul(1.6).mul(float(1).sub(this.still as unknown as F));
    const stripe = step(0.62, fract(p.x.add(p.y).mul(5.5).sub(crawl))) as F;

    // Disk and sector share the fill logic.
    const inCircle = float(1).sub(smoothstep(1 - aa, 1, r)) as F;
    const inArc = float(1)
      .sub(smoothstep(half.sub(0.02), half, abs(theta)))
      .max(step(3.1, half)) as F;
    const filled = float(1).sub(smoothstep(fill.sub(aa), fill, r)) as F;
    const rim = smoothstep(0.9, 0.96, r).mul(inCircle) as F;
    const edgeA = float(1)
      .sub(smoothstep(0.0, 0.05, half.sub(abs(theta))))
      .mul(step(half, 3.1)) as F;
    const tele = (filled.mul(0.42).add(0.1).add(max(rim, edgeA).mul(1.0)) as F).min(1) as F;
    const disk = inCircle.mul(tele) as F;
    const sector = inCircle.mul(inArc).mul(tele) as F;

    // Line: forward fill along +z (p.y from -1 to 1).
    const v = p.y.add(1).mul(0.5) as F;
    const lineFill = float(1).sub(smoothstep(fill.sub(0.02), fill, v)) as F;
    const lineEdge = max(smoothstep(0.82, 0.92, abs(p.x)), smoothstep(0.96, 0.99, v)) as F;
    const line = (lineFill.mul(0.42).add(0.1).add(lineEdge.mul(1.0)) as F)
      .min(1)
      .mul(float(1).sub(smoothstep(0.98, 1.0, abs(p.x)))) as F;

    // Ring: thin circle at radius `fill`, thickness `inner`.
    const ring = float(1)
      .sub(smoothstep(0.0, inner, abs(r.sub(fill))))
      .mul(float(1).sub(smoothstep(0.0, 0.25, r.sub(fill)))) as F;

    // Polygon outline (loot tiers). sides 0 circle, -2 double ring, n polygon, -5 star.
    const spin = theta.add(viewTime.mul(0.5)) as F;
    const n = max(abs(sides), 3) as F;
    const seg = float(Math.PI * 2).div(n) as F;
    const polyD = cos(floor(spin.div(seg).add(0.5)).mul(seg).sub(spin)).mul(r) as F;
    const starMod = abs(fract(spin.div(seg)).sub(0.5)).mul(2) as F; // 0 at spike, 1 between
    const starR = mix(float(0.9), float(0.45), starMod) as F;
    const isCircle = float(1).sub(step(0.5, abs(sides))) as F;
    const isDouble = float(1).sub(step(0.5, abs(sides.add(2)))) as F;
    const isStar = float(1).sub(step(0.5, abs(sides.add(5)))) as F;
    const isPoly = float(1).sub(isCircle).sub(isDouble).sub(isStar).max(0) as F;
    const outline = (d: F, at: F | number): F => float(1).sub(smoothstep(0.0, inner, abs(d.sub(at)))) as F;
    const poly = outline(r, 0.85)
      .mul(isCircle)
      .add(max(outline(r, 0.9), outline(r, 0.62)).mul(isDouble))
      .add(outline(polyD, 0.85).mul(isPoly))
      .add(outline(r, starR).mul(isStar)) as F;
    const polyFill = float(1)
      .sub(smoothstep(0.0, 0.9, r))
      .mul(0.25) as F;
    const polygon = poly.add(polyFill) as F;

    // Swing band: annulus inner..1 within the arc, swept by fill (0..1 over the arc).
    const s = theta.add(half).div(max(arc, 0.001)) as F;
    const inBand = smoothstep(inner, inner.add(0.08), r).mul(float(1).sub(smoothstep(0.94, 1.0, r))) as F;
    const swept = step(s, fill).mul(smoothstep(fill.sub(0.7), fill, s)) as F;
    const band = inBand
      .mul(inArc)
      .mul(swept)
      .mul(smoothstep(inner, 1.0, r).mul(0.7).add(0.3)) as F;

    const mask = disk
      .mul(pick(shape, DECAL.disk))
      .add(sector.mul(pick(shape, DECAL.sector)))
      .add(line.mul(pick(shape, DECAL.line)))
      .add(ring.mul(pick(shape, DECAL.ring)))
      .add(polygon.mul(pick(shape, DECAL.polygon)))
      .add(band.mul(pick(shape, DECAL.band))) as F;

    const light = this.lightFloor as unknown as F;
    const second = mix(color(stripeB), color(LIGHT_FLOOR.stripe), light) as unknown as Node<'vec3'>;
    const hazard = mix(color(stripeA), second, stripe.mul(0.8)) as unknown as Node<'vec3'>;
    const base = mix(col.xyz, hazard, stripes) as unknown as Node<'vec3'>;
    const strike = mix(vec3(1, 0.96, 0.9), color(LIGHT_FLOOR.strike), light) as unknown as Node<'vec3'>;
    const struck = (c: Node<'vec3'>) => mix(c, strike, flash.mul(0.85)) as unknown as Node<'vec3'>;
    const rgb = struck(base);
    const cover = mix(float(1), float(LIGHT_FLOOR.cover), light.mul(stripes)) as F;
    const a = mask.mul(cover).mul(col.w).mul(flash.mul(0.5).add(1)).min(1) as F;

    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = `fx_decals_${name}`;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
    if (additive) {
      mat.blending = THREE.AdditiveBlending;
      mat.colorNode = rgb.mul(a.mul(gain));
      mat.opacityNode = a;
    } else {
      // Attack markers (stripes on) bring their half extents in `sides` and `inner`, see push().
      const d = edgeDistance({ x: p.x as F, z: p.y as F, r, theta, half, sx: sides, sz: inner });
      const inShape = (of: F, id: number): F => of.mul(pick(shape, id)) as F;
      const away = inShape(d.disk, DECAL.disk)
        .add(inShape(d.sector, DECAL.sector))
        .add(inShape(d.line, DECAL.line)) as F;
      const marked = stripes.mul(step(shape, DECAL.line + 0.5)) as F;
      const edge = markerEdge(away, sides);
      const cover = min(col.w.mul(MARKER_EDGE.cover), 1).mul(marked) as F;
      const dark = edge.dark.mul(cover) as F;
      // The rim is all amber: red stripes in it would vanish on red paint.
      const rimColor = struck(color(stripeB) as unknown as Node<'vec3'>);
      const lit = mix(rgb, rimColor, edge.rim.mul(marked)) as unknown as Node<'vec3'>;
      mat.colorNode = mix(lit.mul(gain), color(MARKER_EDGE.color), edge.dark.mul(marked));
      mat.opacityNode = max(a, max(dark, edge.rim.mul(cover)));
    }
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.name = `fx_decals_${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = additive ? 12 : 10;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }

  begin(): void {
    this.count = 0;
  }

  push(d: DecalSpec): void {
    if (this.count >= this.capacity - (d.stripes > 0 ? 0 : this.reserved)) return;
    const i = this.count++;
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
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
