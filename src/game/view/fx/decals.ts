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
 * Telegraph shapes carry animated hazard stripes and a strike flash.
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
  positionWorld,
  pow,
  smoothstep,
  step,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import { TELEGRAPH } from './fx-tuning';
import { viewTime } from './shared';

export const DECAL = { disk: 0, sector: 1, line: 2, ring: 3, polygon: 4, band: 5 } as const;

type F = Node<'float'>;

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
  private readonly cAttr: THREE.InstancedBufferAttribute;
  private readonly aAttr: THREE.InstancedBufferAttribute;
  private readonly bAttr: THREE.InstancedBufferAttribute;
  private readonly m: Float32Array;
  count = 0;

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

    // Geometry is 2 x 2 in xz: local coordinates in -1..1.
    const p = vec2(positionGeometry.x, positionGeometry.z) as unknown as Node<'vec2'>;
    const r = length(p) as F;
    const theta = atan(p.x, p.y) as F;
    const half = arc.mul(0.5) as F;
    const aa = 0.02;
    const inCircle = float(1).sub(smoothstep(1 - aa, 1, r)) as F;
    const inArc = float(1)
      .sub(smoothstep(half.sub(0.02), half, abs(theta)))
      .max(step(3.1, half)) as F;

    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = `fx_decals_${name}`;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;

    if (!additive) {
      // Telegraphs: crimson fill growing toward the strike, a bright front line at the fill
      // radius, and a crisp border of amber-on-black hazard tape crawling along the edge.
      const v = p.y.add(1).mul(0.5) as F;
      const isLine = pick(shape, DECAL.line);
      const isSector = pick(shape, DECAL.sector);
      const lineIn = float(1)
        .sub(smoothstep(0.97, 1.0, abs(p.x)))
        .mul(smoothstep(0.0, 0.01, v))
        .mul(float(1).sub(smoothstep(0.99, 1.0, v))) as F;
      const inside = mix(inCircle.mul(mix(float(1), inArc, isSector)), lineIn, isLine) as F;
      const sideEdge = mix(float(9), half.sub(abs(theta)).mul(r), isSector.mul(step(half, 3.1))) as F;
      const edgeRound = min(float(1).sub(r), sideEdge) as F;
      const edgeLine = min(float(1).sub(abs(p.x)), float(1).sub(v).mul(4)) as F;
      const edge = mix(edgeRound, edgeLine, isLine) as F;
      const rho = mix(r, v, isLine) as F;
      const tapeW = float(TELEGRAPH.tape);
      const tape = float(1)
        .sub(smoothstep(tapeW.sub(0.012), tapeW, edge))
        .mul(inside) as F;
      const inner = float(1).sub(tape) as F;
      const filled = float(1)
        .sub(smoothstep(fill.sub(0.015), fill, rho))
        .mul(inside)
        .mul(inner) as F;
      const front = float(1)
        .sub(smoothstep(0.0, 0.03, abs(rho.sub(fill))))
        .mul(step(0.02, fill))
        .mul(inside)
        .mul(inner) as F;
      const stripe = step(
        0.5,
        fract(positionWorld.x.add(positionWorld.z).mul(2.6).sub(viewTime.mul(1.4))),
      ) as F;
      const tapeCol = mix(
        vec3(0.015, 0.012, 0.01),
        color(stripeB).mul(1.6),
        stripe,
      ) as unknown as Node<'vec3'>;
      const fillCol = color(stripeA).mul(fill.mul(1.2).add(0.6)) as unknown as Node<'vec3'>;
      const frontCol = mix(color(stripeA), vec3(1, 0.85, 0.8), 0.35).mul(3.2) as unknown as Node<'vec3'>;
      let rgb = mix(mix(fillCol, frontCol, front), tapeCol, tape) as unknown as Node<'vec3'>;
      rgb = mix(rgb, vec3(1.6, 1.2, 1.0), flash.mul(0.7)) as unknown as Node<'vec3'>;
      const a = max(max(tape.mul(0.95), filled.mul(fill.mul(0.28).add(0.12))), front)
        .add(flash.mul(inside).mul(0.45))
        .mul(col.w)
        .min(1) as F;
      mat.colorNode = rgb.mul(gain);
      mat.opacityNode = a;
    } else {
      // Ring: thin circle at radius `fill`, thickness `inner`, with chromatic fringes.
      const ringAt = (f: F | number): F =>
        float(1)
          .sub(smoothstep(0.0, inner, abs(r.sub(f))))
          .mul(float(1).sub(smoothstep(0.0, 0.25, r.sub(f)))) as F;
      const d = inner.mul(0.9) as F;
      const ring = ringAt(fill);
      const ringRGB = col.xyz
        .mul(ring)
        .add(
          vec3(ringAt(fill.add(d)), ring.mul(0.25), ringAt(fill.sub(d))).mul(0.6),
        ) as unknown as Node<'vec3'>;

      // Polygon outline (loot tiers). sides 0 circle, -2 double ring, n polygon, -5 star; plus
      // twelve turning tick marks just outside, a faint core.
      const spin = theta.add(viewTime.mul(0.5)) as F;
      const n = max(abs(sides), 3) as F;
      const seg = float(Math.PI * 2).div(n) as F;
      const polyD = cos(floor(spin.div(seg).add(0.5)).mul(seg).sub(spin)).mul(r) as F;
      const starMod = abs(fract(spin.div(seg)).sub(0.5)).mul(2) as F;
      const starR = mix(float(0.9), float(0.45), starMod) as F;
      const isCircle = float(1).sub(step(0.5, abs(sides))) as F;
      const isDouble = float(1).sub(step(0.5, abs(sides.add(2)))) as F;
      const isStar = float(1).sub(step(0.5, abs(sides.add(5)))) as F;
      const isPoly = float(1).sub(isCircle).sub(isDouble).sub(isStar).max(0) as F;
      const outline = (dd: F, at: F | number): F =>
        float(1).sub(smoothstep(0.0, inner, abs(dd.sub(at)))) as F;
      const poly = outline(r, 0.8)
        .mul(isCircle)
        .add(max(outline(r, 0.8), outline(r, 0.6)).mul(isDouble))
        .add(outline(polyD, 0.78).mul(isPoly))
        .add(outline(r, starR).mul(isStar)) as F;
      const ticks = step(
        0.8,
        fract(
          theta
            .sub(viewTime.mul(0.3))
            .div(Math.PI * 2)
            .mul(12),
        ),
      )
        .mul(float(1).sub(smoothstep(0.0, 0.035, abs(r.sub(0.95)))))
        .mul(0.8) as F;
      const polyFill = float(1)
        .sub(smoothstep(0.0, 0.5, r))
        .mul(0.3) as F;
      const polygon = poly.add(ticks).add(polyFill) as F;

      // Swing ribbon: a thin bright line near the tip of the reach over a soft band, swept by
      // `fill` (0..1 over the arc), brightest and white-hot at the head, fading along the tail.
      const sArc = theta.add(half).div(max(arc, 0.001)) as F;
      const prof = smoothstep(inner, 0.94, r)
        .mul(float(1).sub(smoothstep(0.95, 1.0, r)))
        .mul(0.45) as F;
      const line = float(1).sub(smoothstep(0.0, 0.018, abs(r.sub(0.955)))) as F;
      const trail = pow(smoothstep(fill.sub(0.8), fill, sArc), 2.2).mul(step(sArc, fill)) as F;
      const headHot = smoothstep(fill.sub(0.1), fill, sArc).mul(step(sArc, fill)) as F;
      const band = prof.add(line).mul(trail).mul(inArc) as F;

      const isRing = pick(shape, DECAL.ring);
      const mask = ring
        .mul(isRing)
        .add(polygon.mul(pick(shape, DECAL.polygon)))
        .add(band.mul(pick(shape, DECAL.band))) as F;
      const base = mix(
        col.xyz,
        vec3(1.4, 1.35, 1.3),
        headHot.mul(line).mul(pick(shape, DECAL.band)),
      ) as unknown as Node<'vec3'>;
      const rgb = mix(base.mul(mask), ringRGB, isRing) as unknown as Node<'vec3'>;
      const a = mask.mul(col.w).min(1) as F;
      mat.blending = THREE.AdditiveBlending;
      mat.colorNode = rgb.mul(col.w).mul(gain);
      mat.opacityNode = a;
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
    if (this.count >= this.capacity) return;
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
    b[i * 4] = d.sides;
    b[i * 4 + 1] = d.inner;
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
