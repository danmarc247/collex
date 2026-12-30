/** Draws posed figures in grey on the processor: a z-buffer, one light, and marks on the floor every half metre. */
import * as THREE from 'three/webgpu';

export type Bodies = readonly { readonly points: Float32Array; readonly index: ArrayLike<number> }[];

export interface Camera {
  /** Turn around the upright, and height angle, in radians. */
  readonly turn: number;
  readonly high: number;
  /** Metres from the lower to the upper edge. */
  readonly metres: number;
  /** Place on the floor in the middle of the picture. */
  readonly x: number;
  readonly z: number;
}

const SKY = 26;

export function draw(bodies: Bodies, size: number, cam: Camera): Uint8Array {
  const out = new Uint8Array(size * size).fill(SKY);
  const depth = new Float32Array(size * size).fill(-1e9);
  const [ca, sa] = [Math.cos(cam.turn), Math.sin(cam.turn)];
  const [ch, sh] = [Math.cos(cam.high), Math.sin(cam.high)];
  const scale = size / cam.metres;
  const place = (x: number, y: number, z: number): [number, number, number] => {
    const dx = x - cam.x;
    const dz = z - cam.z;
    const right = dx * ca - dz * sa;
    const near = dx * sa + dz * ca;
    return [
      size / 2 + right * scale,
      size * 0.88 - (y * ch - near * sh) * scale,
      (near * ch + y * sh) * scale,
    ];
  };
  const dot = (p: readonly [number, number, number], tone: number) => {
    const x = Math.round(p[0]);
    const y = Math.round(p[1]);
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    out[y * size + x] = Math.max(out[y * size + x] as number, tone);
  };
  // The floor: a cross every half metre, longer at every second one. A foot that slides moves against them.
  const reach = Math.ceil(cam.metres) * 2;
  const [mx, mz] = [Math.round(cam.x * 2), Math.round(cam.z * 2)];
  for (let i = -reach; i <= reach; i++)
    for (let k = -reach; k <= reach; k++) {
      const whole = (mx + i) % 2 === 0 && (mz + k) % 2 === 0;
      const arm = whole ? 0.09 : 0.03;
      for (let t = -arm; t <= arm; t += 0.5 / scale) {
        dot(place((mx + i) / 2 + t, 0, (mz + k) / 2), whole ? 120 : 70);
        dot(place((mx + i) / 2, 0, (mz + k) / 2 + t), whole ? 120 : 70);
      }
    }
  for (const { points, index } of bodies) {
    const p = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 3)
      p.set(place(points[i] as number, points[i + 1] as number, points[i + 2] as number), i);
    for (let t = 0; t < index.length; t += 3) triangle(p, index, t);
  }
  return out;

  function triangle(p: Float32Array, index: ArrayLike<number>, t: number): void {
    const [a, b, c] = [(index[t] as number) * 3, (index[t + 1] as number) * 3, (index[t + 2] as number) * 3];
    const [ax, ay, az] = [p[a] as number, p[a + 1] as number, p[a + 2] as number];
    const [bx, by, bz] = [p[b] as number, p[b + 1] as number, p[b + 2] as number];
    const [cx, cy, cz] = [p[c] as number, p[c + 1] as number, p[c + 2] as number];
    const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (!d) return;
    const [ux, uy, uz, wx, wy, wz] = [bx - ax, ay - by, bz - az, cx - ax, ay - cy, cz - az];
    let nx = uy * wz - uz * wy;
    let ny = uz * wx - ux * wz;
    let nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const side = nz < 0 ? -1 : 1;
    nx *= side / l;
    ny *= side / l;
    nz *= side / l;
    const tone = Math.min(255, 58 + 190 * Math.max(0, nz * 0.45 + ny * 0.5 + nx * 0.3));
    const x1 = Math.min(size - 1, Math.max(ax, bx, cx));
    const y1 = Math.min(size - 1, Math.max(ay, by, cy));
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= y1; y++)
      for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= x1; x++) {
        const e = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d;
        const f = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d;
        if (e < 0 || f < 0 || e + f > 1) continue;
        const z = az + e * (bz - az) + f * (cz - az);
        const at = y * size + x;
        if (z <= (depth[at] as number)) continue;
        depth[at] = z;
        out[at] = tone;
      }
  }
}

const _v = new THREE.Vector3();
/** Corners of a rigid part in the world. */
export function rigid(geometry: THREE.BufferGeometry, world: THREE.Matrix4) {
  const p = geometry.getAttribute('position');
  const points = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++)
    _v.fromBufferAttribute(p, i)
      .applyMatrix4(world)
      .toArray(points, i * 3);
  return { points, index: geometry.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i) };
}

/** Corners of a skinned body in the world. `joints`: one matrix per number in `skinIndex`. */
export function skinned(geometry: THREE.BufferGeometry, joints: readonly THREE.Matrix4[]) {
  const p = geometry.getAttribute('position');
  const at = geometry.getAttribute('skinIndex');
  const w = geometry.getAttribute('skinWeight');
  const points = new Float32Array(p.count * 3);
  const sum = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    sum.set(0, 0, 0);
    let all = 0;
    for (let k = 0; k < 4; k++) {
      const share = w.getComponent(i, k);
      if (!share) continue;
      all += share;
      sum.addScaledVector(
        _v.fromBufferAttribute(p, i).applyMatrix4(joints[at.getComponent(i, k)] as THREE.Matrix4),
        share,
      );
    }
    sum.multiplyScalar(1 / (all || 1)).toArray(points, i * 3);
  }
  return { points, index: geometry.index?.array ?? [] };
}
