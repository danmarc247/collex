/** Soft light over the curved parts of the kit: corners that share a point share a normal, unless the edge is sharp. */
import type * as THREE from 'three/webgpu';

/** Cosine of the angle between two faces from which their edge stays hard. */
const HARD = Math.cos((38 * Math.PI) / 180);

/**
 * `geometry` has no index and still the normal of its face at every corner. `points`: for each corner from
 * `first` on, which point of the shape it lies on. Each face counts by its angle there, however it is cut into triangles.
 */
export function softenNormals(
  geometry: THREE.BufferGeometry,
  points: readonly number[],
  first: number,
): void {
  const normal = geometry.getAttribute('normal');
  const position = geometry.getAttribute('position');
  const count = points.length;
  const face = new Float32Array(count * 3);
  const share = new Float32Array(count);
  const meeting = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const c = first + i;
    face.set([normal.getX(c), normal.getY(c), normal.getZ(c)], i * 3);
    const start = c - (i % 3);
    const [one, two] = [start + ((i + 1) % 3), start + ((i + 2) % 3)];
    const u = [0, 1, 2].map((k) => position.getComponent(one, k) - position.getComponent(c, k));
    const v = [0, 1, 2].map((k) => position.getComponent(two, k) - position.getComponent(c, k));
    const along = u.reduce((sum, x, k) => sum + x * (v[k] as number), 0);
    const size = Math.hypot(...u) * Math.hypot(...v);
    share[i] = size > 0 ? Math.acos(Math.min(1, Math.max(-1, along / size))) : 0;
    const point = points[i] as number;
    const list = meeting.get(point);
    if (list) list.push(i);
    else meeting.set(point, [i]);
  }
  const at = (i: number, k: number) => face[i * 3 + k] as number;
  for (const corners of meeting.values()) {
    for (const i of corners) {
      let [x, y, z] = [0, 0, 0];
      for (const j of corners) {
        if (at(i, 0) * at(j, 0) + at(i, 1) * at(j, 1) + at(i, 2) * at(j, 2) < HARD) continue;
        const w = share[j] as number;
        x += at(j, 0) * w;
        y += at(j, 1) * w;
        z += at(j, 2) * w;
      }
      const length = Math.hypot(x, y, z);
      if (length > 0) normal.setXYZ(first + i, x / length, y / length, z / length);
    }
  }
}
