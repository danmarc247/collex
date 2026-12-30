/**
 * Lean proportions for the minor figures. The shared skeleton has a hip at a quarter of the height and
 * a head of almost half of it; `leanProportions.json` moves its joints to those of a grown person of the
 * same total height. Clips turn joints, so they carry over, except for three things that are worked out
 * once for each clip, here, and cost nothing in play:
 * - the legs: the ankle keeps its place relative to the hip joint, stretched to the longer leg, and a
 *   two-bone solve finds thigh and shin, so a foot on the floor stays there
 * - the arms: the source holds them clear of a broad chest, a lean figure lets them hang
 * - the height of the hips: the lowest point of the body touches the floor when it does in the source
 */
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as THREE from 'three/webgpu';
import table from './leanProportions.json';
import type { MergedCharacter } from './rig';

type P3 = readonly [number, number, number];
type Key = keyof typeof table.bones;

/** Height of the hip joint over the figure's height. */
export const LEAN_HIP = (table.bones.upperleg[1] as number) / table.crown;

const SHAPE = {
  /** Sideways reach of a leg: the source stands wide to clear its broad body. */
  narrow: 0.95,
  /** Stride of the gaits as a share of what the longer leg would make of it, and how high a foot swings. */
  stride: { Walking_: 0.7, Running_: 0.72 } as Readonly<Record<string, number>>,
  lift: 0.5,
  /** Straighter knees than the squat source. */
  tall: 1.04,
  /** What stays of the sideways spread of an arm that hangs. A raised arm keeps all of it. */
  spread: 0.4,
  /** Height of a jump, as a multiple of the source's. */
  flight: 1.1,
  /** Movement of the whole body over the floor. */
  sway: 1.35,
  /** Longest reach of a leg as a share of its length: a knee never locks. */
  reach: 0.992,
  /** Radius around joints that may lie on the floor. */
  contact: { hips: 0.15, chest: 0.15, head: 0.14, lowerleg: 0.07, lowerarm: 0.05, hand: 0.05 },
  /** The same for the thicker source figure. */
  source: { hips: 0.16, chest: 0.2, head: 0.1, lowerleg: 0.08, lowerarm: 0.07, hand: 0.07 },
  /** Ends of a boot, ahead of the ankle. A boot is stiff, so its tip reaches lower than the toe joint. */
  boot: [-0.07, 0.185],
  /** The source floats this much in poses that lie or sit; less counts as touching the floor. */
  slack: 0.14,
  /** Sits on a chair of the usual height with both soles on the floor. */
  sits: 'Sit_',
} as const;

const plain = (name: string) => name.toLowerCase().replaceAll('.', '');
/** Rest place of a bone in the lean T-pose, null for authoring controls. `name` with or without its dot. */
export function leanPlace(name: string): P3 | null {
  const n = plain(name);
  const direct = table.bones[n as Key];
  if (direct) return direct as unknown as P3;
  const side = n.at(-1);
  const at = table.bones[n.slice(0, -1) as Key] as unknown as P3 | undefined;
  if (!at || (side !== 'l' && side !== 'r')) return null;
  return side === 'l' ? at : [-at[0], at[1], at[2]];
}

interface Joint {
  readonly name: string;
  readonly parent: number;
  readonly bone: THREE.Bone;
  readonly from: THREE.Vector3;
  readonly to: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}
interface Pose {
  readonly p: THREE.Vector3[];
  readonly q: THREE.Quaternion[];
}

const pose = (n: number): Pose => ({
  p: Array.from({ length: n }, () => new THREE.Vector3()),
  q: Array.from({ length: n }, () => new THREE.Quaternion()),
});
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** The deform joints, parents first, with their local places before and after. */
function readJoints(scene: THREE.Object3D, skeleton: THREE.Skeleton): Joint[] {
  scene.updateMatrixWorld(true);
  const out: Joint[] = [];
  const index = new Map<THREE.Object3D, number>();
  scene.traverse((o) => {
    const bone = o as THREE.Bone;
    if (!skeleton.bones.includes(bone)) return;
    const n = plain(bone.name);
    const place = leanPlace(n);
    if (n !== 'root' && !place) return;
    const parent = bone.parent ? (index.get(bone.parent) ?? -1) : -1;
    const to = bone.position.clone();
    if (place && parent >= 0) {
      const up = out[parent] as Joint;
      const at = leanPlace(up.name) ?? [0, 0, 0];
      to.set(place[0] - at[0], place[1] - at[1], place[2] - at[2]);
      to.applyQuaternion((bone.parent as THREE.Object3D).getWorldQuaternion(_q).invert());
    }
    index.set(bone, out.length);
    out.push({ name: n, parent, bone, from: bone.position.clone(), to, turn: bone.quaternion.clone() });
  });
  return out;
}

const track = (clip: THREE.AnimationClip, joint: Joint, what: 'position' | 'quaternion') =>
  clip.tracks.find((t) => t.name === `${joint.bone.name}.${what}`);
const reader = (t: THREE.KeyframeTrack | undefined) =>
  t
    ? (
        t as unknown as { createInterpolant(r?: unknown): { evaluate(at: number): ArrayLike<number> } }
      ).createInterpolant(undefined)
    : null;

const share = (clip: string) =>
  Object.entries(SHAPE.stride).find(([start]) => clip.startsWith(start))?.[1] ?? 0;

/** Turns `clip` of the source skeleton into one of the lean skeleton. */
function leanClip(clip: THREE.AnimationClip, joints: readonly Joint[]): THREE.AnimationClip {
  const at = (name: string) => joints.findIndex((j) => j.name === name);
  const hips = at('hips');
  const legs = ['l', 'r'].map((s) => [`upperleg${s}`, `lowerleg${s}`, `foot${s}`, `toes${s}`].map(at)) as [
    number,
    number,
    number,
    number,
  ][];
  const places = joints.map((j) => reader(track(clip, j, 'position')));
  const turns = joints.map((j) => reader(track(clip, j, 'quaternion')));
  const driving = [hips, ...legs.flatMap((l) => l.slice(0, 3)), at('root'), at('spine'), at('chest')];
  const arms = ['l', 'r'].map((s) => [at(`upperarm${s}`), at(`lowerarm${s}`)] as const);
  const times = new Set<number>([0]);
  for (const i of [...driving, ...arms.map((a) => a[0])])
    for (const what of ['position', 'quaternion'] as const)
      for (const t of track(clip, joints[i] as Joint, what)?.times ?? []) times.add(Math.fround(t));
  const keys = [...times].sort((a, b) => a - b);

  const S = pose(joints.length);
  const T = pose(joints.length);
  const [thigh, shin] = [1, 2].map((k) =>
    (joints[(legs[0] as number[])[k] as number] as Joint).to.length(),
  ) as [number, number];
  const [thigh0, shin0] = [1, 2].map((k) =>
    (joints[(legs[0] as number[])[k] as number] as Joint).from.length(),
  ) as [number, number];
  const longer = (thigh + shin) / (thigh0 + shin0);
  const gait = share(clip.name);
  const place = (from: Pose, i: number, local: THREE.Vector3, turn: THREE.Quaternion) => {
    const { parent } = joints[i] as Joint;
    const p = from.p[i] as THREE.Vector3;
    const q = from.q[i] as THREE.Quaternion;
    if (parent < 0) {
      p.copy(local);
      q.copy(turn);
      return;
    }
    p.copy(local)
      .applyQuaternion(from.q[parent] as THREE.Quaternion)
      .add(from.p[parent] as THREE.Vector3);
    q.multiplyQuaternions(from.q[parent] as THREE.Quaternion, turn);
  };
  const lowest = (from: Pose, radii: Readonly<Record<string, number>>, soles: boolean) => {
    let low = Number.POSITIVE_INFINITY;
    joints.forEach((j, i) => {
      const y = (from.p[i] as THREE.Vector3).y;
      const r = radii[j.name] ?? radii[j.name.slice(0, -1)];
      if (r !== undefined) low = Math.min(low, y - r);
      if (soles && j.name.startsWith('toes')) low = Math.min(low, y - 0.026);
      if (soles && j.name.startsWith('foot')) {
        // The heel, below and behind the ankle in the rest pose.
        _w.set(0, -0.135, -0.05).applyQuaternion(_q.copy(from.q[i] as THREE.Quaternion).multiply(rest(i)));
        low = Math.min(low, y + _w.y);
      }
    });
    return low;
  };
  const restTurn = pose(joints.length);
  joints.forEach((j, i) => {
    place(restTurn, i, j.from, j.turn);
  });
  const rest = (i: number) => new THREE.Quaternion().copy(restTurn.q[i] as THREE.Quaternion).invert();

  const hipOut: number[] = [];
  const legOut = legs.map(() => [[], [], []] as [number[], number[], number[]]);
  const armOut: number[][] = [[], []];
  const local = new THREE.Quaternion();
  const tip = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const upper = new THREE.Vector3();
  const dir = new THREE.Vector3();
  /** World turn that carries the rest direction of a leg bone to `to`, twisted as the source bone is. */
  const aim = (i: number, child: number, to: THREE.Vector3) => {
    const now = _v
      .copy((joints[child] as Joint).to)
      .applyQuaternion(S.q[i] as THREE.Quaternion)
      .normalize();
    return new THREE.Quaternion()
      .setFromUnitVectors(now, _w.copy(to).normalize())
      .multiply(S.q[i] as THREE.Quaternion);
  };
  const push = (out: number[], q: THREE.Quaternion) => {
    const n = out.length;
    const flip =
      n >= 4 &&
      (out[n - 4] ?? 0) * q.x + (out[n - 3] ?? 0) * q.y + (out[n - 2] ?? 0) * q.z + (out[n - 1] ?? 0) * q.w <
        0
        ? -1
        : 1;
    out.push(q.x * flip, q.y * flip, q.z * flip, q.w * flip);
  };
  const solveLeg = (leg: readonly [number, number, number, number], goal: THREE.Vector3, lift: number) => {
    const [a, b, c, d] = leg;
    const start = T.p[a] as THREE.Vector3;
    dir.copy(goal).sub(start);
    dir.y += lift;
    const reach = Math.min(dir.length(), (thigh + shin) * SHAPE.reach);
    dir.normalize();
    // The knee bends to the front of the thigh. Where the source knee lies says little on a straight leg.
    pole.set(0, 0, 1).applyQuaternion(_q.copy(S.q[a] as THREE.Quaternion).multiply(rest(a)));
    pole.addScaledVector(dir, -pole.dot(dir));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(dir, -dir.z);
    pole.normalize();
    const cos = THREE.MathUtils.clamp((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach), -1, 1);
    upper
      .copy(dir)
      .multiplyScalar(cos * thigh)
      .addScaledVector(pole, Math.sqrt(1 - cos * cos) * thigh);
    tip.copy(dir).multiplyScalar(reach).sub(upper);
    const qa = aim(a, b, upper);
    const qb = aim(b, c, tip);
    (T.q[a] as THREE.Quaternion).copy(qa);
    (T.p[b] as THREE.Vector3).copy(start).add(upper);
    (T.q[b] as THREE.Quaternion).copy(qb);
    (T.p[c] as THREE.Vector3).copy(T.p[b] as THREE.Vector3).add(tip);
    (T.q[c] as THREE.Quaternion).copy(S.q[c] as THREE.Quaternion);
    place(T, d, (joints[d] as Joint).to, (joints[d] as Joint).turn);
  };

  const goals = legs.map(() => new THREE.Vector3());
  for (const t of keys) {
    joints.forEach((j, i) => {
      const at3 = places[i]?.evaluate(t);
      const q4 = turns[i]?.evaluate(t);
      if (at3) _v.fromArray(at3 as number[]);
      else _v.copy(j.from);
      if (q4) local.fromArray(q4 as number[]);
      else local.copy(j.turn);
      place(S, i, _v, local);
      if (i === hips) _v.set(_v.x * SHAPE.sway, j.to.y + (_v.y - j.from.y) * longer, _v.z * SHAPE.sway);
      else if (places[i] && j.name !== 'root') _v.sub(j.from).add(j.to);
      else _v.copy(j.name === 'root' ? _v : j.to);
      place(T, i, _v, local);
    });
    legs.forEach((leg, k) => {
      const goal = (goals[k] as THREE.Vector3)
        .copy(S.p[leg[2]] as THREE.Vector3)
        .sub(S.p[leg[0]] as THREE.Vector3);
      goal.multiplyScalar(longer);
      goal.x = (goal.x / longer) * SHAPE.narrow;
      goal.y *= SHAPE.tall;
      if (gait) goal.z *= gait;
      goal.add(T.p[leg[0]] as THREE.Vector3);
      solveLeg(leg, goal, 0);
    });
    const above = lowest(S, SHAPE.source, true);
    let flight = 0;
    if (gait) flight = Math.max(0, above);
    else if (!clip.name.startsWith(SHAPE.sits)) flight = Math.max(0, above - SHAPE.slack) * SHAPE.flight;
    let shift = flight - lowest(T, SHAPE.contact, true);
    if (gait) {
      // A swinging foot stays near the floor; the standing leg carries the height.
      const low = Math.min(...goals.map((g) => g.y));
      legs.forEach((leg, k) => {
        const goal = goals[k] as THREE.Vector3;
        goal.y = low + (goal.y - low) * SHAPE.lift;
        solveLeg(leg, goal, 0);
      });
      shift = flight - lowest(T, SHAPE.contact, true);
    }
    // A boot that would dip into the floor lifts its own ankle; the hips and the other foot stay.
    legs.forEach((leg, k) => {
      const turn = _q.copy(T.q[leg[2]] as THREE.Quaternion).multiply(rest(leg[2]));
      const ends = SHAPE.boot.map((z) => _w.set(0, -0.135, z).applyQuaternion(turn).y);
      const under = (T.p[leg[2]] as THREE.Vector3).y + Math.min(...ends) + shift;
      if (under >= 0) return;
      const goal = (goals[k] as THREE.Vector3).copy(T.p[leg[2]] as THREE.Vector3);
      goal.y -= under;
      solveLeg(leg, goal, 0);
    });
    const hip = joints[hips] as Joint;
    _v.copy(T.p[hips] as THREE.Vector3);
    _v.y += shift;
    // Back into the space of the hips' parent, the root, which stands still or travels level.
    _v.sub(T.p[hip.parent] as THREE.Vector3).applyQuaternion(
      _q.copy(T.q[hip.parent] as THREE.Quaternion).invert(),
    );
    hipOut.push(_v.x, _v.y, _v.z);
    arms.forEach(([i, next], k) => {
      const chest = T.q[(joints[i] as Joint).parent] as THREE.Quaternion;
      const own = T.q[i] as THREE.Quaternion;
      dir
        .copy((joints[next] as Joint).to)
        .applyQuaternion(own)
        .normalize();
      _q.copy(chest).invert();
      upper.copy(dir).applyQuaternion(_q);
      const hangs = 1 - THREE.MathUtils.smoothstep(upper.y, -0.45, 0.15);
      upper.x *= 1 - (1 - SHAPE.spread) * hangs;
      upper.normalize().applyQuaternion(chest);
      local.setFromUnitVectors(dir, upper).multiply(own);
      push(armOut[k] as number[], local.premultiply(_q.copy(chest).invert()).normalize());
    });
    legs.forEach((leg, k) => {
      let up = (joints[leg[0]] as Joint).parent;
      leg.slice(0, 3).forEach((i, n) => {
        local
          .copy(T.q[up] as THREE.Quaternion)
          .invert()
          .multiply(T.q[i] as THREE.Quaternion)
          .normalize();
        push((legOut[k] as number[][])[n] as number[], local);
        up = i;
      });
    });
  }

  const solved = new Set(
    [...legs.flatMap((l) => l.slice(0, 3)), ...arms.map((a) => a[0])].map(
      (i) => (joints[i] as Joint).bone.name,
    ),
  );
  const moved = new Map(joints.map((j) => [`${j.bone.name}.position`, j]));
  const tracks: THREE.KeyframeTrack[] = [];
  for (const old of clip.tracks) {
    const [bone = '', what] = old.name.split('.');
    if (what === 'quaternion' && solved.has(bone)) continue;
    if (what !== 'position') {
      tracks.push(old);
      continue;
    }
    const j = moved.get(old.name);
    if (!j) tracks.push(old);
    else if (j.name === 'root') tracks.push(old);
    else if (j.name !== 'hips' && !/leg|foot/.test(j.name)) {
      const own = old.clone();
      let still = true;
      for (let i = 0; i < own.values.length; i += 3)
        for (const [k, axis] of (['x', 'y', 'z'] as const).entries()) {
          const by = (own.values[i + k] ?? 0) - j.from[axis];
          if (Math.abs(by) > 1e-4) still = false;
          own.values[i + k] = j.to[axis] + by;
        }
      // A joint that does not move needs no track; the mixer keeps its rest place.
      if (!still) tracks.push(own);
    }
  }
  const all = Float32Array.from(keys);
  tracks.push(new THREE.VectorKeyframeTrack(`${(joints[hips] as Joint).bone.name}.position`, all, hipOut));
  legs.forEach((leg, k) => {
    leg.slice(0, 3).forEach((i, n) => {
      const name = `${(joints[i] as Joint).bone.name}.quaternion`;
      tracks.push(new THREE.QuaternionKeyframeTrack(name, all, (legOut[k] as number[][])[n] as number[]));
    });
  });
  arms.forEach(([i], k) => {
    const name = `${(joints[i] as Joint).bone.name}.quaternion`;
    tracks.push(new THREE.QuaternionKeyframeTrack(name, all, armOut[k] as number[]));
  });
  const out = new THREE.AnimationClip(clip.name, clip.duration, tracks);
  out.userData = clip.userData;
  return out;
}

/** Clips already converted, by name. Share them only between figures with the same bones. */
export type LeanClips = Map<string, THREE.AnimationClip>;

/**
 * The same character on lean bones. Shares the merged geometry, which is never drawn: a body hangs on the
 * bones instead (enemyMesh.ts, kits). `only` limits the clips to those that are played.
 */
export function leanCharacter(
  m: MergedCharacter,
  done: LeanClips = new Map(),
  only?: ReadonlySet<string>,
): MergedCharacter {
  const scene = SkeletonUtils.clone(m.scene);
  let mesh: THREE.SkinnedMesh | null = null;
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
  });
  const body = mesh as THREE.SkinnedMesh | null;
  if (!body) throw new Error('character has no skinned mesh');
  const joints = readJoints(scene, body.skeleton);
  const clips = new Map<string, THREE.AnimationClip>();
  for (const [name, clip] of m.clips) {
    if (only && !only.has(name)) continue;
    const ready = done.get(name) ?? leanClip(clip, joints);
    done.set(name, ready);
    clips.set(name, ready);
  }
  for (const j of joints) j.bone.position.copy(j.to);
  scene.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(
    body.skeleton.bones,
    body.skeleton.bones.map((b) => b.matrixWorld.clone().invert()),
  );
  body.bind(skeleton, new THREE.Matrix4());
  return {
    ...m,
    scene,
    clips,
    height: table.crown,
    addClips: undefined,
    dispose: () => skeleton.dispose(),
  };
}
