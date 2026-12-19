/**
 * Smooth skinned geometry builder for the hero (Unit K-04). Shapes are authored in metres in the
 * hero's bind pose (T-pose, facing +Z, left hand at +X) and merged into one indexed geometry with
 * smooth normals and these attributes:
 * - `color`  vec3: albedo
 * - `pbr`    vec4: roughness, metalness, clearcoat, glow (emission strength of the albedo)
 * - `skinIndex`, `skinWeight`: up to two bones per vertex, from a weight function per shape
 *
 * Shapes: lofted tubes with superellipse cross-sections (limbs, torso), sphere caps (helmet,
 * visor, pauldron), thick sheets (coat-tails, crimson lining inside) and thin wires (antennae).
 * Each shape keeps its own vertices, so creases between shapes stay crisp while each surface is
 * smooth.
 */
import * as THREE from 'three/webgpu';

export interface Paint {
  color: number;
  /** 0 glossy .. 1 matte. */
  rough: number;
  metal: number;
  /** Clear lacquer layer (gloss-white shell, crimson pauldron). */
  coat?: number;
  /** Emission as a multiple of the albedo. */
  glow?: number;
}

/** Bone indices and weights for one vertex: [boneA, weightA, boneB, weightB]. */
export type Skin = [number, number, number, number];
export type WeightFn = (p: THREE.Vector3) => Skin;

export const rigid =
  (bone: number): WeightFn =>
  () => [bone, 1, bone, 0];

/** Smooth 0..1 step between a and b. */
export function smooth01(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Weights along a chain of joints (bone i owns the stretch from joint i to joint i+1). Within
 * `blend` metres of an inner joint the two bones meeting there share the vertex.
 */
export function chain(joints: readonly THREE.Vector3[], bones: readonly number[], blend: number): WeightFn {
  const seg = new THREE.Vector3();
  const rel = new THREE.Vector3();
  // Arc length of each joint along the chain.
  const at: number[] = [0];
  for (let i = 1; i < joints.length; i++)
    at.push((at[i - 1] as number) + (joints[i] as THREE.Vector3).distanceTo(joints[i - 1] as THREE.Vector3));
  return (p) => {
    // Project onto the polyline: pick the nearest segment.
    let best = 0;
    let bestD = Number.POSITIVE_INFINITY;
    let bestS = 0;
    for (let i = 0; i < joints.length - 1; i++) {
      const a = joints[i] as THREE.Vector3;
      seg.subVectors(joints[i + 1] as THREE.Vector3, a);
      const len2 = Math.max(1e-9, seg.lengthSq());
      rel.subVectors(p, a);
      const t = rel.dot(seg) / len2;
      const tc = Math.min(1, Math.max(0, t));
      const d = rel.addScaledVector(seg, -tc).length();
      if (d < bestD) {
        bestD = d;
        best = i;
        bestS = (at[i] as number) + t * Math.sqrt(len2);
      }
    }
    // Shared weight around the joints at both ends of that segment.
    const jA = at[best] as number;
    const jB = at[best + 1] as number;
    const b = bones[best] as number;
    if (best > 0 && bestS - jA < blend) {
      const w = 0.5 + 0.5 * smooth01(-blend, blend, bestS - jA);
      return [b, w, bones[best - 1] as number, 1 - w];
    }
    if (best + 1 < bones.length && jB - bestS < blend) {
      const w = 0.5 + 0.5 * smooth01(-blend, blend, jB - bestS);
      return [b, w, bones[best + 1] as number, 1 - w];
    }
    return [b, 1, b, 0];
  };
}

/** One ring of a loft: centre along the axis (0..1), half sizes and superellipse exponent. */
export interface Ring {
  t: number;
  /** Half width along the side axis. */
  a: number;
  /** Half depth along the front axis. */
  b: number;
  /** Superellipse exponent: 2 is an ellipse, 3 to 4 a rounded box. */
  n?: number;
  /** Offset of the ring centre along the front axis (chest forward, back flat). */
  front?: number;
  /** Offset of the ring centre along the side axis. */
  side?: number;
}

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const tmpC = new THREE.Color();

export class SkinBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private pbr: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];

  get triangles(): number {
    return this.idx.length / 3;
  }

  /** Adds an indexed geometry already in bind space (consumed: disposed after copying). */
  add(geo: THREE.BufferGeometry, paint: Paint, weights: WeightFn, at?: THREE.Matrix4): this {
    if (at) geo.applyMatrix4(at);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const P = geo.attributes.position as THREE.BufferAttribute;
    const N = geo.attributes.normal as THREE.BufferAttribute;
    const base = this.pos.length / 3;
    tmpC.setHex(paint.color);
    for (let i = 0; i < P.count; i++) {
      tmpV.fromBufferAttribute(P, i);
      tmpN.fromBufferAttribute(N, i).normalize();
      this.pos.push(tmpV.x, tmpV.y, tmpV.z);
      this.nor.push(tmpN.x, tmpN.y, tmpN.z);
      this.col.push(tmpC.r, tmpC.g, tmpC.b);
      this.pbr.push(paint.rough, paint.metal, paint.coat ?? 0, paint.glow ?? 0);
      const [b0, w0, b1, w1] = weights(tmpV);
      this.si.push(b0, b1, 0, 0);
      this.sw.push(w0, w1, 0, 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    geo.dispose();
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('pbr', new THREE.Float32BufferAttribute(this.pbr, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx.length / 3 > 21845 ? new THREE.Uint32BufferAttribute(this.idx, 1) : this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

function superPoint(c: number, s: number, a: number, b: number, n: number): [number, number] {
  const e = 2 / n;
  return [a * Math.sign(c) * Math.abs(c) ** e, b * Math.sign(s) * Math.abs(s) ** e];
}

/**
 * Lofted tube from `from` to `to` through rings of superellipse cross-section. `front` is the
 * direction the ring's b axis faces (perpendicular to the axis is enforced). Ends are closed with
 * a smooth dome when `capStart`/`capEnd` are set (the dome bulges by `dome` metres).
 */
export function loft(
  from: THREE.Vector3,
  to: THREE.Vector3,
  rings: readonly Ring[],
  radial: number,
  front: THREE.Vector3,
  caps: { start?: number; end?: number } = {},
): THREE.BufferGeometry {
  const axis = new THREE.Vector3().subVectors(to, from);
  const len = axis.length();
  axis.normalize();
  const fwd = front.clone().addScaledVector(axis, -front.dot(axis)).normalize();
  const side = new THREE.Vector3().crossVectors(axis, fwd).normalize();
  const pos: number[] = [];
  const idx: number[] = [];
  const centre = new THREE.Vector3();
  const pt = new THREE.Vector3();
  for (const r of rings) {
    centre
      .copy(from)
      .addScaledVector(axis, r.t * len)
      .addScaledVector(fwd, r.front ?? 0)
      .addScaledVector(side, r.side ?? 0);
    for (let j = 0; j < radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      const [x, y] = superPoint(Math.cos(ang), Math.sin(ang), r.a, r.b, r.n ?? 2);
      pt.copy(centre).addScaledVector(side, x).addScaledVector(fwd, y);
      pos.push(pt.x, pt.y, pt.z);
    }
  }
  const R = rings.length;
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  const cap = (ringIdx: number, bulge: number, dirSign: number) => {
    const r = rings[ringIdx] as Ring;
    centre
      .copy(from)
      .addScaledVector(axis, r.t * len + dirSign * bulge)
      .addScaledVector(fwd, r.front ?? 0)
      .addScaledVector(side, r.side ?? 0);
    const ci = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    for (let j = 0; j < radial; j++) {
      const a = ringIdx * radial + j;
      const b = ringIdx * radial + ((j + 1) % radial);
      if (dirSign > 0) idx.push(a, b, ci);
      else idx.push(b, a, ci);
    }
  };
  if (caps.start !== undefined) cap(0, caps.start, -1);
  if (caps.end !== undefined) cap(R - 1, caps.end, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A spherical cap around `dir` with half angle `angle` (radians); `lip` adds a short inward rim
 * so the edge reads as a thick shell instead of a paper-thin surface.
 */
export function sphereCap(
  centre: THREE.Vector3,
  radius: number,
  dir: THREE.Vector3,
  angle: number,
  radial: number,
  rings: number,
  lip = 0,
  scale = new THREE.Vector3(1, 1, 1),
): THREE.BufferGeometry {
  const z = dir.clone().normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const basis = new THREE.Matrix4().makeBasis(x, y, z);
  const pos: number[] = [0, 0, radius];
  const idx: number[] = [];
  for (let i = 1; i <= rings; i++) {
    const th = (i / rings) * angle;
    for (let j = 0; j < radial; j++) {
      const ph = (j / radial) * Math.PI * 2;
      pos.push(
        radius * Math.sin(th) * Math.cos(ph),
        radius * Math.sin(th) * Math.sin(ph),
        radius * Math.cos(th),
      );
    }
  }
  for (let j = 0; j < radial; j++) idx.push(0, 1 + j, 1 + ((j + 1) % radial));
  for (let i = 0; i < rings - 1; i++)
    for (let j = 0; j < radial; j++) {
      const a = 1 + i * radial + j;
      const b = 1 + i * radial + ((j + 1) % radial);
      const c = a + radial;
      const d = b + radial;
      idx.push(a, c, b, b, c, d);
    }
  if (lip > 0) {
    // Inner rim ring: same angle, radius - lip.
    const r2 = radius - lip;
    const first = pos.length / 3;
    for (let j = 0; j < radial; j++) {
      const ph = (j / radial) * Math.PI * 2;
      pos.push(
        r2 * Math.sin(angle) * Math.cos(ph),
        r2 * Math.sin(angle) * Math.sin(ph),
        r2 * Math.cos(angle),
      );
    }
    const outer = 1 + (rings - 1) * radial;
    for (let j = 0; j < radial; j++) {
      const a = outer + j;
      const b = outer + ((j + 1) % radial);
      const c = first + j;
      const d = first + ((j + 1) % radial);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.applyMatrix4(new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z));
  g.applyMatrix4(basis);
  g.translate(centre.x, centre.y, centre.z);
  return g;
}

/**
 * A thick sheet: a grid of points (rows top to bottom, columns across) given by `at(u, v)`, with
 * an outer face (normal du x dv), an inner face offset by `thick` behind it, and closed edges. Returns the
 * outer shell and the inner lining as separate geometries so they can take different paints.
 */
export function thickSheet(
  cols: number,
  rows: number,
  at: (u: number, v: number, out: THREE.Vector3) => void,
  thick: number,
): { outer: THREE.BufferGeometry; inner: THREE.BufferGeometry } {
  const P: THREE.Vector3[] = [];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const v = new THREE.Vector3();
      at(c / cols, r / rows, v);
      P.push(v);
    }
  const W = cols + 1;
  // Normals of the outer surface (central differences).
  const nrm: THREE.Vector3[] = [];
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const c0 = Math.max(0, c - 1);
      const c1 = Math.min(cols, c + 1);
      const r0 = Math.max(0, r - 1);
      const r1 = Math.min(rows, r + 1);
      du.subVectors(P[r * W + c1] as THREE.Vector3, P[r * W + c0] as THREE.Vector3);
      dv.subVectors(P[r1 * W + c] as THREE.Vector3, P[r0 * W + c] as THREE.Vector3);
      nrm.push(new THREE.Vector3().crossVectors(du, dv).normalize());
    }
  const outerPos: number[] = [];
  const innerPos: number[] = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i] as THREE.Vector3;
    const n = nrm[i] as THREE.Vector3;
    outerPos.push(p.x, p.y, p.z);
    innerPos.push(p.x - n.x * thick, p.y - n.y * thick, p.z - n.z * thick);
  }
  const oIdx: number[] = [];
  const iIdx: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * W + c;
      const b = a + 1;
      const d = a + W;
      const e = d + 1;
      oIdx.push(a, b, d, b, e, d);
      iIdx.push(a, d, b, b, d, e);
    }
  // Edge band (part of the outer shell): border loop of outer points joined to inner points.
  const loop: number[] = [];
  for (let c = 0; c <= cols; c++) loop.push(c);
  for (let r = 1; r <= rows; r++) loop.push(r * W + cols);
  for (let c = cols - 1; c >= 0; c--) loop.push(rows * W + c);
  for (let r = rows - 1; r >= 1; r--) loop.push(r * W);
  const base = outerPos.length / 3;
  for (const k of loop)
    outerPos.push(innerPos[k * 3] as number, innerPos[k * 3 + 1] as number, innerPos[k * 3 + 2] as number);
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i] as number;
    const b = loop[(i + 1) % loop.length] as number;
    const ai = base + i;
    const bi = base + ((i + 1) % loop.length);
    oIdx.push(a, ai, b, b, ai, bi);
  }
  const outer = new THREE.BufferGeometry();
  outer.setAttribute('position', new THREE.Float32BufferAttribute(outerPos, 3));
  outer.setIndex(oIdx);
  outer.computeVertexNormals();
  const inner = new THREE.BufferGeometry();
  inner.setAttribute('position', new THREE.Float32BufferAttribute(innerPos, 3));
  inner.setIndex(iIdx);
  inner.computeVertexNormals();
  return { outer, inner };
}

/** A thin round wire through points (antennae, piping), closed at both ends. */
export function wire(points: readonly THREE.Vector3[], radius: number, radial = 6): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points as THREE.Vector3[]);
  const g = new THREE.TubeGeometry(curve, Math.max(2, points.length * 4), radius, radial, false);
  return g;
}

/** A closed ring (torus) around `axis` at `centre`. */
export function ring(
  centre: THREE.Vector3,
  axis: THREE.Vector3,
  radius: number,
  tube: number,
  seg = 32,
  radial = 6,
): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(radius, tube, radial, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis.clone().normalize());
  g.applyQuaternion(q);
  g.translate(centre.x, centre.y, centre.z);
  return g;
}

/** A rounded box (sphere pushed toward a box), smooth everywhere. */
export function roundBox(
  centre: THREE.Vector3,
  half: THREE.Vector3,
  roundness: number,
  seg = 12,
  q = new THREE.Quaternion(),
): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, seg * 2, seg);
  const P = g.attributes.position as THREE.BufferAttribute;
  const e = 2 / Math.max(2, 2 + (1 - roundness) * 8);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = P.getZ(i);
    P.setXYZ(
      i,
      Math.sign(x) * Math.abs(x) ** e * half.x,
      Math.sign(y) * Math.abs(y) ** e * half.y,
      Math.sign(z) * Math.abs(z) ** e * half.z,
    );
  }
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  // SphereGeometry duplicates the seam; merge so normals are smooth across it.
  const merged = mergeVerts(g);
  merged.computeVertexNormals();
  merged.applyQuaternion(q);
  merged.translate(centre.x, centre.y, centre.z);
  return merged;
}

/** Welds vertices at identical positions (indexed result). */
export function mergeVerts(g: THREE.BufferGeometry, eps = 1e-6): THREE.BufferGeometry {
  const P = g.attributes.position as THREE.BufferAttribute;
  const map = new Map<string, number>();
  const remap: number[] = [];
  const pos: number[] = [];
  const k = 1 / eps;
  for (let i = 0; i < P.count; i++) {
    const key = `${Math.round(P.getX(i) * k)},${Math.round(P.getY(i) * k)},${Math.round(P.getZ(i) * k)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = pos.length / 3;
      map.set(key, id);
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
    }
    remap.push(id);
  }
  const idx: number[] = [];
  const src = g.index;
  const n = src ? src.count : P.count;
  for (let i = 0; i < n; i += 3) {
    const a = remap[src ? src.getX(i) : i] as number;
    const b = remap[src ? src.getX(i + 1) : i + 1] as number;
    const c = remap[src ? src.getX(i + 2) : i + 2] as number;
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}
