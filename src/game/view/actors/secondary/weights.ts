/**
 * Which corners of a body hang or stick out, and how far each may lag. Read once from the shape when a kit
 * loads: a body is built from closed pieces, so a strip, a spine or a claw is an island of its own.
 * One number a corner: twice its class (see `CLASS`) plus its share of the lag, 0 at the root and up to 1.
 * openspec: art-direction-overhaul, minor-figure-look "Hanging parts follow".
 */
import * as THREE from 'three/webgpu';

/** What a part follows. Each class has its own spring (lag.ts). */
export const CLASS = { soft: 0, stiff: 1, armL: 2, armR: 3 } as const;
export const CLASSES = 4;

/** Metres and shares. */
const LONG = 0.18;
const SLENDER = 0.3;
const OUTSIDE = 0.08;
/** A part this long lags in full. */
const FULL = 0.55;
/** Claws grow from the wrist. What is rooted higher up is a blade or a plate and stays hard. */
const WRIST = 0.17;
/** A piece this close to a hanging part sits on it. */
const NEAR = 0.05;
/** Jaws and masks stand ahead of the head and stay hard. */
const JAW = 0.2;

export interface Hung {
  readonly bone: string;
  readonly local: THREE.Matrix4;
  /** Moves by itself: a leg or a ring of an enemy that flies. */
  readonly swings: boolean;
}

interface Island {
  readonly corners: number[];
  readonly root: THREE.Vector3;
  readonly tip: THREE.Vector3;
  readonly long: number;
  readonly wide: number;
}

/** Corners at the same place belong together, whatever their normals and colours. */
function islandsOf(at: readonly THREE.Vector3[], index: THREE.BufferAttribute | null): number[][] {
  const ids = new Map<string, number>();
  const weld = at.map((v) => {
    const key = `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
    const id = ids.get(key) ?? ids.size;
    ids.set(key, id);
    return id;
  });
  const parent = Array.from(ids, (_, i) => i);
  const find = (i: number): number => {
    let a = i;
    while (parent[a] !== a) {
      parent[a] = parent[parent[a] as number] as number;
      a = parent[a] as number;
    }
    return a;
  };
  const corner = (i: number) => weld[index ? index.getX(i) : i] as number;
  for (let t = 0; t + 2 < (index?.count ?? at.length); t += 3) {
    parent[find(corner(t + 1))] = find(corner(t));
    parent[find(corner(t + 2))] = find(corner(t));
  }
  const found = new Map<number, number[]>();
  weld.forEach((id, i) => {
    const root = find(id);
    const island = found.get(root);
    if (island) island.push(i);
    else found.set(root, [i]);
  });
  return [...found.values()];
}

/** Measures a piece from its end nearest to `from`. */
function measure(corners: number[], at: readonly THREE.Vector3[], from: THREE.Vector3): Island {
  let root = at[corners[0] as number] as THREE.Vector3;
  for (const c of corners) {
    const v = at[c] as THREE.Vector3;
    if (v.distanceToSquared(from) < root.distanceToSquared(from)) root = v;
  }
  let tip = root;
  for (const c of corners) {
    const v = at[c] as THREE.Vector3;
    if (v.distanceToSquared(root) > tip.distanceToSquared(root)) tip = v;
  }
  const line = new THREE.Line3(root, tip);
  const foot = new THREE.Vector3();
  let wide = 0;
  if (root !== tip)
    for (const c of corners) {
      const v = at[c] as THREE.Vector3;
      wide = Math.max(wide, line.closestPointToPoint(v, false, foot).distanceTo(v));
    }
  return { corners, root, tip, long: root.distanceTo(tip), wide };
}

const slender = (i: Island) => i.long > LONG && i.wide < i.long * SLENDER;

/** `fourLegs`: its arms are legs. Returns null when nothing on the part may lag. */
export function swayOf(part: Hung, shape: THREE.BufferGeometry, fourLegs: boolean): Float32Array | null {
  const baked = shape.getAttribute('_sway');
  if (baked) {
    const out = new Float32Array(baked.count);
    let any = false;
    for (let i = 0; i < baked.count; i++) {
      const value =
        baked.itemSize >= 2
          ? Math.round(baked.getX(i)) * 2 + Math.min(1, Math.max(0, baked.getY(i)))
          : baked.getX(i);
      out[i] = value;
      if (value % 2 > 1e-4) any = true;
    }
    return any ? out : null;
  }
  const position = shape.getAttribute('position');
  const at = Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(part.local),
  );
  const out = new Float32Array(at.length);
  const { bone } = part;
  if (part.swings) {
    // It hangs from its own joint as a whole.
    const joint = new THREE.Vector3().setFromMatrixPosition(part.local);
    at.forEach((v, i) => {
      out[i] = CLASS.soft * 2 + Math.min(1, v.distanceTo(joint) / FULL) ** 2;
    });
    return out;
  }
  const arm =
    !fourLegs && bone.startsWith('lowerarm') ? (bone.endsWith('l') ? CLASS.armL : CLASS.armR) : null;
  if (arm === null && !['hips', 'spine', 'chest', 'head', 'body'].includes(bone)) return null;

  const pieces = islandsOf(at, shape.index as THREE.BufferAttribute | null);
  const origin = new THREE.Vector3();
  const core = new THREE.Box3();
  if (arm === null) {
    const box = new THREE.Box3().setFromPoints(at as THREE.Vector3[]);
    if (bone === 'body') box.getCenter(origin);
    for (const c of pieces)
      if (!slender(measure(c, at, origin))) for (const i of c) core.expandByPoint(at[i] as THREE.Vector3);
    if (!core.isEmpty()) core.getCenter(origin);
  }
  const islands = pieces.map((c) => measure(c, at, origin));
  const hangs = (i: Island) => {
    if (!slender(i)) return false;
    if (arm !== null) return i.root.y > WRIST && i.tip.y > i.root.y + 0.1;
    if (bone === 'head' && i.tip.z > JAW) return false;
    return core.isEmpty() || core.distanceToPoint(i.tip) > OUTSIDE;
  };
  /** Corners that lag already, for what grows out of them or sits on them. */
  const done: number[] = [];
  const nearest = (v: THREE.Vector3) => {
    let best = -1;
    let least = NEAR * NEAR;
    for (const c of done) {
      const d = (at[c] as THREE.Vector3).distanceToSquared(v);
      if (d < least) {
        least = d;
        best = c;
      }
    }
    return best;
  };
  const share = (c: number) => (c < 0 ? 0 : (out[c] as number) % 2);
  const kind = (c: number) => Math.floor((out[c] as number) / 2);
  const loose = islands.filter(hangs).sort((a, b) => a.root.distanceTo(origin) - b.root.distanceTo(origin));
  for (const i of loose) {
    const on = nearest(i.root);
    const start = share(on);
    const falls = bone === 'hips' || i.root.y - i.tip.y > 0.1;
    const own = start > 0 ? kind(on) : (arm ?? (falls ? CLASS.soft : CLASS.stiff));
    for (const c of i.corners) {
      const along = (at[c] as THREE.Vector3).distanceTo(i.root) / i.long;
      out[c] = own * 2 + Math.min(1, start + along * along * Math.min(1, i.long / FULL));
    }
    done.push(...i.corners);
  }
  if (!done.length) return null;
  // Rings, rivets and lamps on a hanging part go with it.
  const set = new Set(loose);
  for (const i of islands) {
    if (set.has(i) || i.long > 0.3) continue;
    const centre = new THREE.Box3()
      .setFromPoints(i.corners.map((c) => at[c] as THREE.Vector3))
      .getCenter(new THREE.Vector3());
    const on = nearest(centre);
    if (share(on) < 0.02) continue;
    for (const c of i.corners) out[c] = out[on] as number;
  }
  return out;
}
