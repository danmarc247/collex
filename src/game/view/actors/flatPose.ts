/**
 * The world matrices of a figure in one flat pass. `updateMatrixWorld(true)` walks the tree of bones by recursion and
 * composes and multiplies full matrices; here the nodes lie in a list, parents first, and the last row, which is
 * always 0 0 0 1, is left out. The result is that of three to the last bit that matters (flatPose.test.ts).
 */
import type * as THREE from 'three/webgpu';

/** Children of `lean`, parents first. The rig's skin carrier has no place in it: it is never drawn. */
function nodesUnder(lean: THREE.Object3D): THREE.Object3D[] {
  const list: THREE.Object3D[] = [];
  const add = (o: THREE.Object3D) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.children.length === 0) return;
    list.push(o);
    for (const c of o.children) add(c);
  };
  for (const c of lean.children) add(c);
  return list;
}

export class FlatPose {
  private nodes: THREE.Object3D[] = [];
  private lean: THREE.Object3D | null = null;
  private weapon: THREE.Object3D | null = null;
  private parts: unknown = null;

  /** `lean.matrixWorld` must be current. The list is made anew when the body or the weapon is another one. */
  update(lean: THREE.Object3D, parts: unknown, weapon: THREE.Object3D | null): void {
    if (lean !== this.lean || parts !== this.parts || weapon !== this.weapon) {
      this.nodes = nodesUnder(lean);
      this.lean = lean;
      this.parts = parts;
      this.weapon = weapon;
    }
    const { nodes } = this;
    for (let i = 0; i < nodes.length; i++) place(nodes[i] as THREE.Object3D);
  }
}

function place(o: THREE.Object3D): void {
  if (o.pivot !== null) o.updateMatrix();
  else if (o.matrixAutoUpdate) compose(o);
  affine(o.matrixWorld, (o.parent as THREE.Object3D).matrixWorld, o.matrix);
  o.matrixWorldNeedsUpdate = false;
}

/** `to` = `up` times `own`, all three without perspective. `to` must be neither of them. */
export function affine(to: THREE.Matrix4, up: THREE.Matrix4, own: THREE.Matrix4): void {
  const a = up.elements;
  const b = own.elements;
  const out = to.elements;
  const a0 = a[0] as number;
  const a1 = a[1] as number;
  const a2 = a[2] as number;
  const a4 = a[4] as number;
  const a5 = a[5] as number;
  const a6 = a[6] as number;
  const a8 = a[8] as number;
  const a9 = a[9] as number;
  const a10 = a[10] as number;
  for (let c = 0; c < 16; c += 4) {
    const x = b[c] as number;
    const y = b[c + 1] as number;
    const z = b[c + 2] as number;
    out[c] = a0 * x + a4 * y + a8 * z;
    out[c + 1] = a1 * x + a5 * y + a9 * z;
    out[c + 2] = a2 * x + a6 * y + a10 * z;
    out[c + 3] = 0;
  }
  out[12] = (out[12] as number) + (a[12] as number);
  out[13] = (out[13] as number) + (a[13] as number);
  out[14] = (out[14] as number) + (a[14] as number);
  out[15] = 1;
}

function compose(o: THREE.Object3D): void {
  const m = o.matrix.elements;
  const { x, y, z, w } = o.quaternion;
  const { x: sx, y: sy, z: sz } = o.scale;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  m[0] = (1 - (yy + zz)) * sx;
  m[1] = (xy + wz) * sx;
  m[2] = (xz - wy) * sx;
  m[4] = (xy - wz) * sy;
  m[5] = (1 - (xx + zz)) * sy;
  m[6] = (yz + wx) * sy;
  m[8] = (xz + wy) * sz;
  m[9] = (yz - wx) * sz;
  m[10] = (1 - (xx + yy)) * sz;
  m[12] = o.position.x;
  m[13] = o.position.y;
  m[14] = o.position.z;
}
