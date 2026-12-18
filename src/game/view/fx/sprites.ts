/**
 * Instanced camera-facing quads: the one draw call behind sparks, paint droplets, puffs, muzzle
 * flashes and projectile tracers. Two batches exist: additive (light) and alpha (matter).
 *
 * The CPU writes, per instance and per frame, a matrix (camera-facing or velocity-stretched), a
 * colour with alpha and a shape id; the fragment shader draws the shape. Nothing allocates per
 * frame: the instance arrays are written in place and uploaded as one range.
 *
 * Shapes (SHAPE): dot (soft round glow), streak (bright head, fading tail), bolt (jagged line),
 * ring (thin circle), drop (solid paint blob with a soft rim), puff (soft noisy cloud).
 */
import {
  abs,
  float,
  instancedDynamicBufferAttribute,
  length,
  mix,
  mx_noise_float,
  pow,
  sin,
  smoothstep,
  step,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import * as THREE from 'three/webgpu';
import type { CameraBasis } from './shared';
import { viewTime } from './shared';

export const SHAPE = { dot: 0, streak: 1, bolt: 2, ring: 3, drop: 4, puff: 5 } as const;
export type ShapeId = (typeof SHAPE)[keyof typeof SHAPE];

type F = Node<'float'>;

function pick(shape: F, id: number): F {
  return float(1).sub(step(0.5, abs(shape.sub(id)))) as F;
}

export class SpriteBatch {
  readonly mesh: THREE.InstancedMesh;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly paramAttr: THREE.InstancedBufferAttribute;
  private readonly m: Float32Array;
  private readonly c: Float32Array;
  private readonly p: Float32Array;
  readonly capacity: number;
  count = 0;

  constructor(capacity: number, additive: boolean, name: string) {
    this.capacity = capacity;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.colorAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.paramAttr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.c = this.colorAttr.array as Float32Array;
    this.p = this.paramAttr.array as Float32Array;

    const mat = new THREE.MeshBasicNodeMaterial();
    mat.name = `fx_sprites_${name}`;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = THREE.DoubleSide;
    if (additive) mat.blending = THREE.AdditiveBlending;
    const col = instancedDynamicBufferAttribute(this.colorAttr, 'vec4') as unknown as Node<'vec4'>;
    const par = instancedDynamicBufferAttribute(this.paramAttr, 'vec4') as unknown as Node<'vec4'>;
    const shape = par.x as unknown as F;
    const seed = par.y as unknown as F;
    const hot = par.z as unknown as F;
    const u = uv();
    const d = length(u.sub(0.5)) as F;
    const dot = pow(float(1).sub(smoothstep(0.0, 0.5, d)), 2.2) as F;
    const across = float(1).sub(abs(u.y.sub(0.5)).mul(2)) as F;
    const streak = pow(u.x, 1.6).mul(pow(across, 1.4)) as F;
    const yLine = float(0.5).add(
      sin(u.x.mul(31).add(seed.mul(17)).add(viewTime.mul(40)))
        .mul(0.18)
        .mul(sin(u.x.mul(9).add(seed))),
    );
    const bolt = float(1)
      .sub(smoothstep(0.02, 0.1, abs(u.y.sub(yLine))))
      .mul(smoothstep(0.0, 0.15, u.x)) as F;
    const ring = float(1).sub(smoothstep(0.0, 0.06, abs(d.sub(0.44)))) as F;
    const drop = float(1).sub(smoothstep(0.36, 0.5, d)) as F;
    const n = mx_noise_float(vec3(u.mul(3.2), seed.mul(5)))
      .mul(0.5)
      .add(0.5) as F;
    const puff = pow(float(1).sub(smoothstep(0.1, 0.5, d)), 1.5).mul(n.mul(0.8).add(0.3)) as F;
    const mask = dot
      .mul(pick(shape, SHAPE.dot))
      .add(streak.mul(pick(shape, SHAPE.streak)))
      .add(bolt.mul(pick(shape, SHAPE.bolt)))
      .add(ring.mul(pick(shape, SHAPE.ring)))
      .add(drop.mul(pick(shape, SHAPE.drop)))
      .add(puff.mul(pick(shape, SHAPE.puff))) as F;
    const a = mask.mul(col.w) as F;
    if (additive) {
      mat.colorNode = col.xyz.mul(a.mul(hot));
      mat.opacityNode = a;
    } else {
      // Paint and matter: thick glossy droplets with a darker rim and a sharp specular glint;
      // puffs stay soft.
      const body = float(0.5).add(
        float(1)
          .sub(smoothstep(0.0, 0.42, d))
          .mul(0.5),
      ) as F;
      const glint = float(1)
        .sub(smoothstep(0.0, 0.09, length(u.sub(vec2(0.62, 0.62)))))
        .mul(pick(shape, SHAPE.drop)) as F;
      const shade = mix(float(1), body, pick(shape, SHAPE.drop)) as F;
      mat.colorNode = col.xyz.mul(shade.mul(hot)).add(vec3(glint, glint, glint).mul(0.9));
      mat.opacityNode = a;
    }
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.name = `fx_sprites_${name}`;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = additive ? 20 : 15;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = this.mesh.instanceMatrix.array as Float32Array;
  }

  begin(): void {
    this.count = 0;
  }

  private slot(): number {
    if (this.count >= this.capacity) return -1;
    return this.count++;
  }

  private write(
    i: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    shape: number,
    seed: number,
    hot: number,
  ) {
    const c = this.c;
    c[i * 4] = r;
    c[i * 4 + 1] = g;
    c[i * 4 + 2] = b;
    c[i * 4 + 3] = alpha;
    const p = this.p;
    p[i * 4] = shape;
    p[i * 4 + 1] = seed;
    p[i * 4 + 2] = hot;
    p[i * 4 + 3] = 0;
  }

  /** A camera-facing square of side `size`, rotated by `rot` in the view plane. */
  billboard(
    cam: CameraBasis,
    x: number,
    y: number,
    z: number,
    size: number,
    rot: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    shape: number,
    seed: number,
    hot: number,
  ): void {
    const i = this.slot();
    if (i < 0) return;
    const cs = Math.cos(rot) * size;
    const sn = Math.sin(rot) * size;
    const R = cam.right;
    const U = cam.up;
    const B = cam.back;
    const m = this.m;
    const o = i * 16;
    m[o] = R.x * cs + U.x * sn;
    m[o + 1] = R.y * cs + U.y * sn;
    m[o + 2] = R.z * cs + U.z * sn;
    m[o + 3] = 0;
    m[o + 4] = U.x * cs - R.x * sn;
    m[o + 5] = U.y * cs - R.y * sn;
    m[o + 6] = U.z * cs - R.z * sn;
    m[o + 7] = 0;
    m[o + 8] = B.x;
    m[o + 9] = B.y;
    m[o + 10] = B.z;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    this.write(i, r, g, b, alpha, shape, seed, hot);
  }

  /**
   * A quad stretched from the tail to the head (x, y, z) along unit direction (dx, dy, dz),
   * turned to face the camera around that axis. uv.x is 1 at the head.
   */
  streak(
    cam: CameraBasis,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    len: number,
    width: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    shape: number,
    seed: number,
    hot: number,
  ): void {
    const i = this.slot();
    if (i < 0) return;
    const B = cam.back;
    // side = dir x back
    let sx = dy * B.z - dz * B.y;
    let sy = dz * B.x - dx * B.z;
    let sz = dx * B.y - dy * B.x;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl;
    sy /= sl;
    sz /= sl;
    const m = this.m;
    const o = i * 16;
    m[o] = dx * len;
    m[o + 1] = dy * len;
    m[o + 2] = dz * len;
    m[o + 3] = 0;
    m[o + 4] = sx * width;
    m[o + 5] = sy * width;
    m[o + 6] = sz * width;
    m[o + 7] = 0;
    m[o + 8] = B.x;
    m[o + 9] = B.y;
    m[o + 10] = B.z;
    m[o + 11] = 0;
    m[o + 12] = x - dx * len * 0.5;
    m[o + 13] = y - dy * len * 0.5;
    m[o + 14] = z - dz * len * 0.5;
    m[o + 15] = 1;
    this.write(i, r, g, b, alpha, shape, seed, hot);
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
    this.colorAttr.clearUpdateRanges();
    this.colorAttr.addUpdateRange(0, n * 4);
    this.colorAttr.needsUpdate = true;
    this.paramAttr.clearUpdateRanges();
    this.paramAttr.addUpdateRange(0, n * 4);
    this.paramAttr.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
