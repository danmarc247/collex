/** Fills the frame with K-04 and whatever they hold, without cutting anything off. */
import * as THREE from 'three/webgpu';

/** Share of the frame that the figure takes, in each direction. */
export const FILLS = 0.985;

/** K-04 with the small movements of heroIdle.ts, from every side: heights, and how far each reaches from the axis. */
const FIGURE: readonly (readonly [y: number, reach: number])[] = [
  [0, 0.26], // soles
  [0.9, 0.46], // coat
  [1.36, 0.36], // shoulders
  [1.71, 0.21], // helmet
  [1.805, 0.36], // aerial
];
/** How far the plates of the Artifact armour stand off, which hang on no hand: behind the head and around the body. */
export const PLATES: readonly THREE.Vector3[] = [
  [1.9, 0.3],
  [1.4, 0.56],
].flatMap(([y = 0, r = 0]) =>
  [0, 1, 2, 3].map(
    (k) => new THREE.Vector3(Math.sin((k * Math.PI) / 2) * r, y, Math.cos((k * Math.PI) / 2) * r),
  ),
);
/** Sides from which a held thing is looked at, as shares of the slow turn. */
const SIDES = [-1, -0.5, 0, 0.5, 1];

/** Metres that parts of such a model drift from where they were measured. */
const HOVERS = 0.025;
const box = new THREE.Box3();
const seen = new THREE.Matrix4();
const back = new THREE.Matrix4();

/** The corners of all visible models in `hand`, seen from `root`. Call it when they change, not for every picture. */
export function cornersOf(root: THREE.Object3D, hand: THREE.Object3D): THREE.Vector3[] {
  const corners: THREE.Vector3[] = [];
  root.updateMatrixWorld(true);
  back.copy(root.matrixWorld).invert();
  hand.traverseVisible((object) => {
    const { geometry } = object as THREE.Mesh;
    if (!geometry?.getAttribute('position')) return;
    // The own models of the two highest tiers hang on bones and hover a little: only the bones know where they are.
    const boned = object instanceof THREE.SkinnedMesh;
    if (boned) object.computeBoundingBox();
    else if (!geometry.boundingBox) geometry.computeBoundingBox();
    box.copy((boned ? object : geometry).boundingBox as THREE.Box3).expandByScalar(boned ? HOVERS : 0);
    const { min, max } = box;
    seen.multiplyMatrices(back, object.matrixWorld);
    for (let i = 0; i < 8; i++) {
      const corner = new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z);
      corners.push(corner.applyMatrix4(seen));
    }
  });
  return corners;
}

export interface View {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  /** How far the figure turns by itself, to each side. The zoom stays the same meanwhile. */
  readonly turn: number;
  readonly fov: number;
  readonly aspect: number;
}

const found = { x: 0, y: 1, zoom: 1 };

/** The middle of the picture, `x` metres to the right of the axis and `y` high, and its zoom. The result is used again by the next call. */
export function frameFor(held: readonly THREE.Vector3[], view: View): Readonly<typeof found> {
  const { yaw, pitch, distance, turn, fov, aspect } = view;
  const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const [cos, sin] = [Math.cos(pitch), Math.sin(pitch)];
  let [x, y, low, high, left, right] = [0, 1, 0, 0, 0, 0];
  /** `near`: metres towards the camera, `aside`: to the right of the axis. */
  const take = (up: number, near: number, aside: number): void => {
    const depth = Math.max(0.5, distance - up * sin - near * cos);
    const v = (up * cos - near * sin) / depth;
    low = Math.min(low, v);
    high = Math.max(high, v);
    left = Math.min(left, (aside - x) / depth);
    right = Math.max(right, (aside - x) / depth);
  };
  for (let round = 0; round < 4; round++) {
    [low, high, left, right] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [height, reach] of FIGURE) {
      take(height - y, reach, 0);
      take(height - y, -reach, 0);
      take(height - y, reach * 0.12, reach);
      take(height - y, reach * 0.12, -reach);
    }
    for (const side of SIDES) {
      const [s, c] = [Math.sin(yaw + side * turn), Math.cos(yaw + side * turn)];
      for (const p of held) take(p.y - y, p.x * s + p.z * c, p.x * c - p.z * s);
    }
    x += ((left + right) / 2) * distance;
    y += (((low + high) / 2) * distance) / cos;
  }
  found.x = x;
  found.y = y;
  found.zoom = FILLS * Math.min((2 * tan) / (high - low), (2 * tan * aspect) / (right - left));
  return found;
}
