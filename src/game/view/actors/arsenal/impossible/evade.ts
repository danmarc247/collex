/** Plates that never touch: whatever limb or floor comes near, they give way, and return when it has gone. */
import * as THREE from 'three/webgpu';

type Three = readonly [number, number, number];

/** The body in the drawing pose, as thick lines on its joints: from, to, radius, in metres. For `l`; `r` is its mirror. */
const LINES: readonly (readonly [string, Three, Three, number])[] = [
  ['head', [0, 1.57, 0], [0, 1.63, 0], 0.155],
  ['chest', [-0.06, 1.3, 0], [0.06, 1.3, 0], 0.13],
  ['chest', [-0.08, 1.4, 0], [0.08, 1.4, 0], 0.1],
  ['chest', [-0.09, 1.3, -0.1], [0.09, 1.3, -0.1], 0.115],
  ['chest', [-0.09, 1.23, -0.1], [0.09, 1.23, -0.1], 0.115],
  ['spine', [-0.06, 1.14, 0], [0.06, 1.14, 0], 0.13],
  ['hips', [-0.07, 0.98, 0], [0.07, 0.98, 0], 0.13],
  ['upperarml', [0.18, 1.415, 0], [0.45, 1.415, -0.01], 0.075],
  ['lowerarml', [0.46, 1.415, -0.01], [0.72, 1.415, 0], 0.08],
  ['upperlegl', [0.09, 0.86, 0], [0.09, 0.52, 0.01], 0.1],
  ['lowerlegl', [0.09, 0.46, 0], [0.09, 0.14, -0.03], 0.1],
  ['footl', [0.09, 0.05, -0.07], [0.09, 0.05, 0.08], 0.065],
];

interface Limb {
  readonly bone: string;
  readonly from: THREE.Vector3;
  readonly to: THREE.Vector3;
  readonly radius: number;
}

const limbs: readonly Limb[] = LINES.flatMap(([bone, a, b, radius]) => {
  const one = (name: string, way: number): Limb => ({
    bone: name,
    from: new THREE.Vector3(a[0] * way, a[1], a[2]),
    to: new THREE.Vector3(b[0] * way, b[1], b[2]),
    radius,
  });
  return bone.endsWith('l') ? [one(bone, 1), one(`${bone.slice(0, -1)}r`, -1)] : [one(bone, 1)];
});

/** The points of a plate that are watched, seen from its pivot. */
export interface Feelers {
  readonly points: readonly THREE.Vector3[];
  readonly middle: THREE.Vector3;
  readonly radius: number;
}

/** Picks `count` corners that lie far from each other. */
export function feelers(corners: readonly THREE.Vector3[], count = 48): Feelers {
  const { center: middle, radius } = new THREE.Box3()
    .setFromPoints([...corners])
    .getBoundingSphere(new THREE.Sphere());
  const points: THREE.Vector3[] = [];
  const gap = corners.map((c) => c.distanceTo(middle) + 10);
  while (points.length < Math.min(count, corners.length)) {
    const next = corners[gap.indexOf(Math.max(...gap))] as THREE.Vector3;
    points.push(next);
    for (const [i, c] of corners.entries()) gap[i] = Math.min(gap[i] as number, c.distanceTo(next));
  }
  return { points, middle, radius };
}

const FLOOR = 0.012;
/** Kept clear around the lines above, for the corners between two feelers. */
const MARGIN = 0.016;
const ROUNDS = 10;
const seen = limbs.map(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3() }));
const p = new THREE.Vector3();
const q = new THREE.Vector3();
const out = new THREE.Vector3();
const middle = new THREE.Vector3();
const line = new THREE.Line3();

/** Puts the body where it is now. `joint`: as in `Wearer`. */
export function placeBody(joint: (name: string, out: THREE.Matrix4) => THREE.Matrix4): void {
  const m = new THREE.Matrix4();
  for (const [i, limb] of limbs.entries()) {
    joint(limb.bone, m);
    seen[i]?.from.copy(limb.from).applyMatrix4(m);
    seen[i]?.to.copy(limb.to).applyMatrix4(m);
  }
}

/** What has become of a plate: how far it is out of its place on its one way, and whether it lies on the floor. */
export interface Pushed {
  away: number;
  lies: boolean;
}

/** Lifts a plate off the floor. True if it was in it. */
function lift(place: THREE.Vector3, turn: THREE.Quaternion, plate: Feelers): boolean {
  let low = 0;
  for (const f of plate.points) low = Math.min(low, p.copy(f).applyQuaternion(turn).y + place.y - FLOOR);
  place.y -= low;
  return low < 0;
}

/**
 * Moves a plate out of the body and off the floor. Call `placeBody` first. Both count from the root of the figure.
 * `axis`: the one way it gives, seen from the plate. With several ways it would be thrown back and forth.
 * `own`: the joint whose limb wears it. It is avoided only on the floor, where the plate has left its seat.
 */
export function evade(
  place: THREE.Vector3,
  turn: THREE.Quaternion,
  plate: Feelers,
  axis: readonly [number, number, number],
  state: Pushed,
  own?: string,
): void {
  out.set(...axis).applyQuaternion(turn);
  state.lies = lift(place, turn, plate);
  if (state.lies) {
    // On the floor it can only slide aside, from under a body that has fallen on it.
    if (Math.hypot(out.x, out.z) < 0.4) out.set(out.y, 0, 0.3);
    out.y = 0;
    out.normalize();
  }
  place.addScaledVector(out, state.away);
  for (let round = 0; round < ROUNDS; round++) {
    lift(place, turn, plate);
    middle.copy(plate.middle).applyQuaternion(turn).add(place);
    let far = 0;
    for (const [i, limb] of limbs.entries()) {
      if (limb.bone === own && !state.lies) continue;
      const { from, to } = seen[i] as (typeof seen)[number];
      line.set(from, to).closestPointToPoint(middle, true, q);
      if (q.distanceTo(middle) > plate.radius + limb.radius + MARGIN) continue;
      for (const f of plate.points) {
        p.copy(f).applyQuaternion(turn).add(place);
        line.closestPointToPoint(p, true, q);
        const deep = limb.radius + MARGIN - q.distanceTo(p);
        if (deep > 0.002) far = Math.max(far, deep / Math.max(0.5, p.sub(q).normalize().dot(out)));
      }
    }
    if (!far) return;
    place.addScaledVector(out, far);
    state.away += far;
  }
}
