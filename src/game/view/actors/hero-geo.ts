/** Merge Blender fittings into an indexed figure. Each vertex receives up to two bone weights. */
import * as THREE from 'three/webgpu';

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
        bestS = (at[i] as number) + tc * Math.sqrt(len2);
      }
    }
    // Shared weight around the joints at both ends of that segment.
    const jA = at[best] as number;
    const jB = at[best + 1] as number;
    const b = bones[best] as number;
    if (best > 0 && bestS - jA < blend) {
      const w = smooth01(-blend, blend, bestS - jA);
      return [b, w, bones[best - 1] as number, 1 - w];
    }
    if (best + 1 < bones.length && jB - bestS < blend) {
      const w = smooth01(-blend, blend, jB - bestS);
      return [b, w, bones[best + 1] as number, 1 - w];
    }
    return [b, 1, b, 0];
  };
}

const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();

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

  /** Consumes the cast fitting in bind space and releases its source buffers. */
  add(geo: THREE.BufferGeometry, weights: WeightFn): this {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const P = geo.attributes.position as THREE.BufferAttribute;
    const N = geo.attributes.normal as THREE.BufferAttribute;
    const base = this.pos.length / 3;
    const authored = geo.getAttribute('pbr');
    const pigment = geo.getAttribute('color');

    for (let i = 0; i < P.count; i++) {
      tmpV.fromBufferAttribute(P, i);
      tmpN.fromBufferAttribute(N, i).normalize();
      this.pos.push(tmpV.x, tmpV.y, tmpV.z);
      this.nor.push(tmpN.x, tmpN.y, tmpN.z);

      this.col.push(pigment.getX(i), pigment.getY(i), pigment.getZ(i));
      this.pbr.push(authored.getX(i), authored.getY(i), authored.getZ(i), authored.getW(i));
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
