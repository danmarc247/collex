/**
 * Puts a pose on the bones of a lean figure, on top of what its clip has just written. Hips and feet are set
 * (footwork.ts), thigh and shin are solved between them, so a foot neither slides nor sinks.
 * All in skeleton units, z ahead, x to the figure's left. Allocates nothing after construction.
 */
import * as THREE from 'three/webgpu';
import { ANKLE, FOOT } from './footwork';
import { AT, type Pose } from './pose';

const JOINTS = [
  'root',
  'hips',
  'spine',
  'chest',
  'head',
  'upperarmr',
  'lowerarmr',
  'upperarml',
  'lowerarml',
  'upperlegr',
  'lowerlegr',
  'footr',
  'upperlegl',
  'lowerlegl',
  'footl',
] as const;
const PARENT = [-1, 0, 1, 2, 3, 3, 5, 3, 7, 1, 9, 10, 1, 12, 13] as const;
const HIPS = 1;
const TORSO = [
  [1, AT.hipsP],
  [2, AT.spineP],
  [3, AT.chestP],
  [4, AT.headP],
] as const;
/** First joint and side of each arm and each leg, right before left. */
const ARMS = [5, 7] as const;
const LEGS = [9, 12] as const;
/** A knee never locks. */
const REACH = 0.985;
/** Heel and tip of the boot behind and ahead of the ankle (as in leanRig.ts). */
const BOOT = [-0.07, 0.185] as const;
/** A foot whose sole is this far off the floor carries no weight. */
const PLANTED = 0.02;

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const SIDE = new THREE.Vector3(1, 0, 0);
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _m = new THREE.Matrix4();
const _a = V();
const _b = V();
const _c = V();
const _d = V();
const _n = V();
const _pole = V();
const _limb = V();
const _q = Q();
const _r = Q();
const RAD = Math.PI / 180;

/** The turn of a limb that lies along `d` with the hinge `n`. */
const lies = (out: THREE.Quaternion, d: THREE.Vector3, n: THREE.Vector3) =>
  out.setFromRotationMatrix(_m.makeBasis(d, n, _d.crossVectors(d, n)));

/** Direction `i` of a pose on one side of the body, turned about the upright. */
function way(out: THREE.Vector3, p: Pose, i: number, side: number, sin: number, cos: number): void {
  out.set((p[i] as number) * side, p[i + 1] as number, p[i + 2] as number).normalize();
  const { x, z } = out;
  out.x = x * cos + z * sin;
  out.z = z * cos - x * sin;
}

/** The turn that leads from `up` to `to`, of unit length. */
function between(out: THREE.Quaternion, up: THREE.Quaternion, to: THREE.Quaternion): void {
  const { x: a, y: b, z: c, w: d } = up;
  const { x, y, z, w } = to;
  const i = d * x - a * w - b * z + c * y;
  const j = d * y - b * w - c * x + a * z;
  const k = d * z - c * w - a * y + b * x;
  const r = d * w + a * x + b * y + c * z;
  const f = 1 / (Math.sqrt(i * i + j * j + k * k + r * r) || 1);
  out.set(i * f, j * f, k * f, r * f);
}

export class PoseSolver {
  private readonly bones: THREE.Object3D[];
  /** Turns of the joints in the T-pose, in the space of the figure. */
  private readonly rest: THREE.Quaternion[];
  /** What the clip wrote, and what this class wrote over it. */
  private readonly raw = JOINTS.map(Q);
  private readonly wrote = JOINTS.map(() => new THREE.Quaternion(Number.NaN, 0, 0, 0));
  private readonly rawHips = V();
  private readonly wroteHips = new THREE.Vector3(Number.NaN, 0, 0);
  /** Turns in the space of the figure: of the clip, and wanted. */
  private readonly from = JOINTS.map(Q);
  private readonly to = JOINTS.map(Q);
  private readonly hipsAt = V();
  private readonly ankles = [V(), V()] as const;
  private readonly goals = [V(), V()] as const;
  private readonly hips = [V(), V()] as const;
  private hipsYaw = 0;
  private readonly restHips: number;
  private readonly thigh: number;
  private readonly shin: number;
  /** Per limb: from its direction and hinge in the T-pose to the turn of its joint there. */
  private readonly seat = JOINTS.map(Q);

  constructor(skeleton: THREE.Skeleton) {
    const found = JOINTS.map((name) =>
      skeleton.bones.findIndex((b) => b.name.toLowerCase().replaceAll('.', '') === name),
    );
    if (found.includes(-1)) throw new Error(`no bone ${JOINTS[found.indexOf(-1)]}`);
    this.bones = found.map((i) => skeleton.bones[i] as THREE.Object3D);
    const place = found.map((i) => (skeleton.boneInverses[i] as THREE.Matrix4).clone().invert());
    this.rest = place.map((m) => Q().setFromRotationMatrix(m));
    const at = place.map((m) => V().setFromMatrixPosition(m));
    this.restHips = (at[HIPS] as THREE.Vector3).y;
    this.thigh = (at[9] as THREE.Vector3).distanceTo(at[10] as THREE.Vector3);
    this.shin = (at[10] as THREE.Vector3).distanceTo(at[11] as THREE.Vector3);
    for (const leg of LEGS)
      for (const i of [leg, leg + 1]) {
        const along = V()
          .copy(at[i + 1] as THREE.Vector3)
          .sub(at[i] as THREE.Vector3)
          .normalize();
        this.sit(i, along, V().crossVectors(along, AHEAD).normalize());
      }
    for (const [k, arm] of ARMS.entries())
      for (const i of [arm, arm + 1]) this.sit(i, V().set(k ? 1 : -1, 0, 0), V().set(0, k ? -1 : 1, 0));
  }

  private sit(i: number, along: THREE.Vector3, hinge: THREE.Vector3): void {
    lies(this.seat[i] as THREE.Quaternion, along, hinge)
      .invert()
      .multiply(this.rest[i] as THREE.Quaternion);
  }

  /**
   * Reads the pose of the clip. The mixer leaves a bone alone while its value stays: then the last reading holds.
   * `covered`: the pose that `write` gets leaves nothing of the clip, so where its joints and feet are is not asked.
   */
  read(covered = false): void {
    const { bones, raw, wrote, from } = this;
    for (let i = 0; i < bones.length; i++) {
      const now = (bones[i] as THREE.Object3D).quaternion;
      const own = raw[i] as THREE.Quaternion;
      if (!now.equals(wrote[i] as THREE.Quaternion)) own.copy(now);
      if (covered && i > 0) continue;
      const up = PARENT[i] as number;
      const q = from[i] as THREE.Quaternion;
      if (up < 0) q.copy(own);
      else q.multiplyQuaternions(from[up] as THREE.Quaternion, own);
    }
    const root = bones[0] as THREE.Object3D;
    const hips = bones[HIPS] as THREE.Object3D;
    if (!hips.position.equals(this.wroteHips)) this.rawHips.copy(hips.position);
    if (covered) return;
    this.hipsAt
      .copy(this.rawHips)
      .applyQuaternion(from[0] as THREE.Quaternion)
      .add(root.position);
    for (let k = 0; k < 2; k++) {
      const leg = LEGS[k] as number;
      const at = (this.ankles[k] as THREE.Vector3).copy(this.hipsAt);
      for (let i = 0; i < 3; i++)
        at.add(
          _a
            .copy((bones[leg + i] as THREE.Object3D).position)
            .applyQuaternion(from[i ? leg + i - 1 : HIPS] as THREE.Quaternion),
        );
    }
  }

  /**
   * After the layers on top have written. Without it their share would come back as a pose of the clip and grow with
   * every frame.
   */
  seal(): void {
    const { bones, wrote } = this;
    for (let i = 0; i < bones.length; i++)
      (wrote[i] as THREE.Quaternion).copy((bones[i] as THREE.Object3D).quaternion);
    this.wroteHips.copy((this.bones[HIPS] as THREE.Object3D).position);
  }

  /** The clip alone, clean of whatever was laid over it in the last frame. After `read`. */
  plain(): void {
    this.bones.forEach((b, i) => {
      b.quaternion.copy(this.raw[i] as THREE.Quaternion);
    });
    (this.bones[HIPS] as THREE.Object3D).position.copy(this.rawHips);
  }

  /** The clip's own pose again. */
  restore(): void {
    this.bones.forEach((b, i) => {
      if (b.quaternion.equals(this.wrote[i] as THREE.Quaternion))
        b.quaternion.copy(this.raw[i] as THREE.Quaternion);
    });
    const hips = this.bones[HIPS] as THREE.Object3D;
    if (hips.position.equals(this.wroteHips)) hips.position.copy(this.rawHips);
    for (const q of this.wrote) q.x = Number.NaN;
    this.wroteHips.x = Number.NaN;
  }

  /** Writes `p` over `feet`; `seal` has to follow. Tables hold the heavy arm on the right; `heavy` 1 puts it on the left. */
  write(p: Pose, heavy: 1 | -1, feet: Float32Array, bob: number): void {
    const mirror = -heavy;
    this.torso(p, mirror);
    this.arm(0, p, heavy < 0 ? AT.ruX : AT.luX, heavy < 0 ? AT.armR : AT.armL, mirror);
    this.arm(1, p, heavy < 0 ? AT.luX : AT.ruX, heavy < 0 ? AT.armL : AT.armR, mirror);
    this.legs(p, feet, bob, mirror);
    const { bones, to } = this;
    for (let i = 1; i < bones.length; i++) {
      const up = (PARENT[i] ? to[PARENT[i] as number] : this.from[0]) as THREE.Quaternion;
      between((bones[i] as THREE.Object3D).quaternion, up, to[i] as THREE.Quaternion);
    }
    const root = bones[0] as THREE.Object3D;
    const hips = (bones[HIPS] as THREE.Object3D).position;
    hips
      .copy(this.hipsAt)
      .sub(root.position)
      .applyQuaternion(_q.copy(this.from[0] as THREE.Quaternion).invert());
  }

  private torso(p: Pose, mirror: number): void {
    const hold = Math.min(1, p[AT.torso] as number);
    this.hipsYaw = (p[AT.hipsY] as number) * RAD * mirror * hold;
    for (const [i, at] of TORSO) {
      _e.set(
        (p[at] as number) * RAD,
        (p[at + 1] as number) * RAD * mirror,
        (p[at + 2] as number) * RAD * mirror,
      );
      const q = (this.to[i] as THREE.Quaternion).setFromEuler(_e).multiply(this.rest[i] as THREE.Quaternion);
      this.blend(i, q, hold);
    }
  }

  /** Leaves `1 - hold` of the clip in the wanted turn `q` of a joint. */
  private blend(i: number, q: THREE.Quaternion, hold: number): void {
    if (hold < 1) q.copy(_q.copy(this.from[i] as THREE.Quaternion).slerp(q, hold));
  }

  private arm(k: 0 | 1, p: Pose, at: number, weight: number, mirror: number): void {
    const upper = ARMS[k];
    const side = k ? 1 : -1;
    const hold = Math.min(1, p[weight] as number);
    // The arm hangs on the shoulder: it turns with the chest, but its own directions stay level.
    const yaw = (p[AT.chestY] as number) * RAD * mirror * Math.min(1, p[AT.torso] as number);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    way(_a, p, at, side, sin, cos);
    way(_b, p, at + 3, side, sin, cos);
    const d0 = _c.set(side, 0, 0);
    const n0 = _n.set(0, -side, 0);
    // The hinge of the elbow. A straight arm has none of its own and takes that of the resting arm.
    _pole.copy(n0).applyQuaternion(_q.setFromUnitVectors(d0, _a)).multiplyScalar(0.12);
    _pole.add(_limb.crossVectors(_a, _b));
    this.limb(upper, _a, 0, side, hold);
    this.limb(upper + 1, _b, p[at + 6] as number, side, hold);
  }

  /** One bone of an arm along `along`, its hinge as near to `_pole` as it can be. */
  private limb(i: number, along: THREE.Vector3, turn: number, side: number, hold: number): void {
    const hinge = _limb.copy(_pole).addScaledVector(along, -_pole.dot(along)).normalize();
    if (turn) hinge.applyAxisAngle(along, turn * RAD * side);
    const q = this.to[i] as THREE.Quaternion;
    lies(q, along, hinge).multiply(this.seat[i] as THREE.Quaternion);
    this.blend(i, q, hold);
  }

  private legs(p: Pose, feet: Float32Array, bob: number, mirror: number): void {
    const { hipsAt, goals, hips, bones } = this;
    const hold = Math.min(1, p[AT.torso] as number);
    _a.set(
      (p[AT.aside] as number) * mirror,
      this.restHips - (p[AT.sink] as number) + bob,
      p[AT.ahead] as number,
    );
    if (hold < 1) hipsAt.lerp(_a, hold);
    else hipsAt.copy(_a);
    const longest = (this.thigh + this.shin) * REACH;
    for (let k = 0; k < 2; k++) {
      const leg = LEGS[k] as number;
      const at = k * FOOT;
      const own = this.rest[leg + 2] as THREE.Quaternion;
      const foot = this.to[leg + 2] as THREE.Quaternion;
      foot.setFromAxisAngle(SIDE, feet[at + 3] as number).multiply(own);
      this.blend(leg + 2, foot, hold);
      const goal = goals[k] as THREE.Vector3;
      _a.set(feet[at] as number, feet[at + 1] as number, feet[at + 2] as number);
      if (hold < 1) goal.copy(this.ankles[k] as THREE.Vector3).lerp(_a, hold);
      else goal.copy(_a);
      const turn = _q.copy(foot).multiply(_r.copy(own).invert());
      let low = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 2; i++)
        low = Math.min(low, _a.set(0, -ANKLE, BOOT[i] as number).applyQuaternion(turn).y);
      if (hold > 0.5) goal.y = Math.max(goal.y, -low);
      // The hip joint, which leans with the hips. A foot that stands must be in reach.
      const hip = (hips[k] as THREE.Vector3)
        .copy((bones[leg] as THREE.Object3D).position)
        .applyQuaternion(this.to[HIPS] as THREE.Quaternion);
      if (goal.y + low > PLANTED) continue;
      const dx = hipsAt.x + hip.x - goal.x;
      const dz = hipsAt.z + hip.z - goal.z;
      const high = goal.y + Math.sqrt(Math.max(0.04, longest ** 2 - dx * dx - dz * dz)) - hip.y;
      hipsAt.y = Math.min(hipsAt.y, high);
    }
    for (let k = 0; k < 2; k++) {
      const leg = LEGS[k] as number;
      const line = _limb
        .copy(goals[k] as THREE.Vector3)
        .sub(hipsAt)
        .sub(hips[k] as THREE.Vector3);
      const reach = THREE.MathUtils.clamp(line.length(), Math.abs(this.thigh - this.shin) + 0.02, longest);
      line.normalize();
      // Held, it points ahead and a little out, as far as the feet are apart.
      _a.set((k ? 1 : -1) * (0.1 + (p[AT.wide] as number) * 2.2), 0, 1).applyAxisAngle(
        UP,
        this.hipsYaw * 0.5,
      );
      if (hold < 1) {
        // The knee bends to the front of the thigh, as in the clip.
        _q.copy(this.from[leg] as THREE.Quaternion);
        _pole.copy(AHEAD).applyQuaternion(_q.multiply(_r.copy(this.rest[leg] as THREE.Quaternion).invert()));
        _pole.lerp(_a, hold);
      } else _pole.copy(_a);
      _pole.addScaledVector(line, -_pole.dot(line));
      if (_pole.lengthSq() < 1e-6) _pole.copy(AHEAD).addScaledVector(line, -line.z);
      _pole.normalize();
      const cos = THREE.MathUtils.clamp(
        (this.thigh ** 2 + reach ** 2 - this.shin ** 2) / (2 * this.thigh * reach),
        -1,
        1,
      );
      const upper = _a
        .copy(line)
        .multiplyScalar(cos)
        .addScaledVector(_pole, Math.sqrt(1 - cos * cos));
      const lower = _b.copy(line).multiplyScalar(reach).addScaledVector(upper, -this.thigh).normalize();
      const hinge = _pole.cross(line).negate().normalize();
      lies(this.to[leg] as THREE.Quaternion, upper, hinge).multiply(this.seat[leg] as THREE.Quaternion);
      lies(this.to[leg + 1] as THREE.Quaternion, lower, hinge).multiply(
        this.seat[leg + 1] as THREE.Quaternion,
      );
    }
  }
}
