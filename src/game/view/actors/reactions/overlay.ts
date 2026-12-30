/**
 * Lays turns and shifts over the pose that clip and stance have written. The mixer leaves a bone alone while its
 * value stays, so what is not taken off again would add up: the stance does that for the joints it writes (its
 * `seal`), this class for the plates and for bodies without a stance. All turns are in the space of the figure:
 * x to its left, y up, z ahead. Allocates nothing per frame.
 */
import * as THREE from 'three/webgpu';

const NAMES = [
  'root',
  'hips',
  'spine',
  'chest',
  'head',
  'upperarmr',
  'upperarml',
  'upperlegr',
  'lowerlegr',
  'footr',
  'upperlegl',
  'lowerlegl',
  'footl',
] as const;
const [ROOT, HIPS, SPINE, CHEST, HEAD, ARM_R, ARM_L] = [0, 1, 2, 3, 4, 5, 6];
const LEGS = [7, 10] as const;
/** Bones that jump off their seat with the plates on them. */
const SEATS = [CHEST, HEAD, ARM_R, ARM_L] as const;

export interface Lay {
  /** Degrees. Pitch ahead, roll to the right, twist to the left; the head on top of that. */
  pitch: number;
  roll: number;
  twist: number;
  nod: number;
  tip: number;
  /** Degrees each upper arm is thrown back, and spread away from the body. */
  armR: number;
  armL: number;
  spread: number;
  /** Skeleton units. */
  sink: number;
  hipsLeft: number;
  hipsAhead: number;
  leg: 0 | 1;
  footLeft: number;
  footUp: number;
  footAhead: number;
  joltLeft: number;
  joltUp: number;
  joltAhead: number;
}
export const lay = (): Lay => ({
  pitch: 0,
  roll: 0,
  twist: 0,
  nod: 0,
  tip: 0,
  armR: 0,
  armL: 0,
  spread: 0,
  sink: 0,
  hipsLeft: 0,
  hipsAhead: 0,
  leg: 0,
  footLeft: 0,
  footUp: 0,
  footAhead: 0,
  joltLeft: 0,
  joltUp: 0,
  joltAhead: 0,
});

export function clearLay(l: Lay): Lay {
  l.pitch = 0;
  l.roll = 0;
  l.twist = 0;
  l.nod = 0;
  l.tip = 0;
  l.armR = 0;
  l.armL = 0;
  l.spread = 0;
  l.sink = 0;
  l.hipsLeft = 0;
  l.hipsAhead = 0;
  l.leg = 0;
  l.footLeft = 0;
  l.footUp = 0;
  l.footAhead = 0;
  l.joltLeft = 0;
  l.joltUp = 0;
  l.joltAhead = 0;
  return l;
}

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const RAD = Math.PI / 180;
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _turn = Q();
const _in = Q();
const _hip = V();
const _knee = V();
const _ankle = V();
const _goal = V();
const _line = V();
const _pole = V();
const _was = V();
const _now = V();
const _shift = V();
/** A leg is never quite straight. */
const REACH = 0.99;

export class Overlay {
  private readonly bones: (THREE.Object3D | null)[];
  private readonly raw = NAMES.map(Q);
  private readonly wrote = NAMES.map(() => new THREE.Quaternion(Number.NaN, 0, 0, 0));
  private readonly rawAt = NAMES.map(V);
  private readonly wroteAt = NAMES.map(() => new THREE.Vector3(Number.NaN, 0, 0));
  /** Turns in the space of the figure. */
  private readonly own = NAMES.map(Q);
  private written = false;

  constructor(
    bones: readonly THREE.Object3D[],
    /** A stance cleans the joints of this body before each pose. */
    private readonly cleaned: boolean,
  ) {
    const named = new Map(bones.map((b) => [b.name.toLowerCase().replaceAll('.', ''), b]));
    this.bones = NAMES.map((n) => named.get(n) ?? null);
  }

  /** The pose without this layer, after the clip and before `apply`. What something else has written stays. */
  undo(): void {
    if (!this.written) return;
    this.written = false;
    for (let i = 0; i < NAMES.length; i++) {
      const b = this.bones[i];
      if (!b) continue;
      const q = this.wrote[i] as THREE.Quaternion;
      const p = this.wroteAt[i] as THREE.Vector3;
      if (!this.cleaned && b.quaternion.equals(q)) b.quaternion.copy(this.raw[i] as THREE.Quaternion);
      if (!(this.cleaned && i === HIPS) && b.position.equals(p))
        b.position.copy(this.rawAt[i] as THREE.Vector3);
      q.x = Number.NaN;
      p.x = Number.NaN;
    }
  }

  apply(l: Readonly<Lay>): void {
    const { bones, own } = this;
    const [root, hips, spine, chest] = bones;
    if (!root || !hips || !spine || !chest) return;
    this.written = true;
    (own[ROOT] as THREE.Quaternion).copy(root.quaternion);
    (own[HIPS] as THREE.Quaternion).multiplyQuaternions(root.quaternion, hips.quaternion);
    const legs = l.sink !== 0 || l.hipsLeft !== 0 || l.hipsAhead !== 0 || l.footUp !== 0;
    if (legs) this.legs(l, hips);
    this.turn(SPINE, HIPS, l.pitch * 0.45, l.twist * 0.35, l.roll * 0.45);
    this.turn(CHEST, SPINE, l.pitch * 0.55, l.twist * 0.65, l.roll * 0.55);
    this.turn(HEAD, CHEST, l.nod, -l.twist * 0.5, l.tip);
    // Thrown back is a turn about the way to the left; the arms trail the chest a little.
    this.turn(ARM_R, CHEST, l.armR, 0, -l.spread);
    this.turn(ARM_L, CHEST, l.armL, 0, l.spread);
    if (l.joltLeft || l.joltAhead || l.joltUp) this.jolt(l);
  }

  /** Remembers the bone as it is, before its first change of the frame. */
  private keep(i: number, b: THREE.Object3D): void {
    (this.raw[i] as THREE.Quaternion).copy(b.quaternion);
  }

  private turn(i: number, parent: number, pitch: number, yaw: number, roll: number): void {
    const b = this.bones[i];
    if (!b) return;
    const up = this.own[parent] as THREE.Quaternion;
    const q = this.own[i] as THREE.Quaternion;
    this.keep(i, b);
    q.multiplyQuaternions(up, b.quaternion);
    if (pitch || yaw || roll) {
      _turn.setFromEuler(_e.set(pitch * RAD, yaw * RAD, roll * RAD));
      q.premultiply(_turn);
      b.quaternion.copy(_in.copy(up).invert().multiply(q).normalize());
    }
    (this.wrote[i] as THREE.Quaternion).copy(b.quaternion);
  }

  private jolt(l: Readonly<Lay>): void {
    for (const i of SEATS) {
      const b = this.bones[i];
      if (!b) continue;
      const side = i === ARM_R ? -1 : i === ARM_L ? 1 : 0;
      const out = Math.abs(l.joltLeft) + Math.abs(l.joltAhead) + Math.abs(l.joltUp);
      const share = i === CHEST ? 0.35 : 1;
      _shift
        .set(l.joltLeft * share + side * out * 0.7, l.joltUp * share, l.joltAhead * share)
        .applyQuaternion(_in.copy(this.own[i === CHEST ? SPINE : CHEST] as THREE.Quaternion).invert());
      this.move(i, b, _shift);
    }
  }

  private move(i: number, b: THREE.Object3D, by: THREE.Vector3): void {
    (this.rawAt[i] as THREE.Vector3).copy(b.position);
    b.position.add(by);
    (this.wroteAt[i] as THREE.Vector3).copy(b.position);
  }

  /** Moves the hips and one foot. The other foot stays where it stands, to the millimetre. */
  private legs(l: Readonly<Lay>, hips: THREE.Object3D): void {
    const turnHips = this.own[HIPS] as THREE.Quaternion;
    _shift.set(l.hipsLeft, -l.sink, l.hipsAhead);
    for (let k = 0; k < 2; k++) {
      const first = LEGS[k] as number;
      const upper = this.bones[first];
      const lower = this.bones[first + 1];
      const foot = this.bones[first + 2];
      if (!upper || !lower || !foot) return;
      const a = this.own[first] as THREE.Quaternion;
      const b = this.own[first + 1] as THREE.Quaternion;
      const c = this.own[first + 2] as THREE.Quaternion;
      for (let i = 0; i < 3; i++) this.keep(first + i, this.bones[first + i] as THREE.Object3D);
      a.multiplyQuaternions(turnHips, upper.quaternion);
      b.multiplyQuaternions(a, lower.quaternion);
      c.multiplyQuaternions(b, foot.quaternion);
      // From the hip joint: thigh, shin, and where the ankle has to be now that the hip has moved.
      _knee.copy(lower.position).applyQuaternion(a);
      _ankle.copy(foot.position).applyQuaternion(b);
      const thigh = _knee.length();
      const shin = _ankle.length();
      _goal.copy(_knee).add(_ankle).sub(_shift);
      if (k === l.leg) _goal.add(_hip.set(l.footLeft, l.footUp, l.footAhead));
      const far = Math.min(_goal.length(), (thigh + shin) * REACH);
      const reach = Math.max(far, Math.abs(thigh - shin) + 0.02);
      _line.copy(_goal).normalize();
      // The knee keeps its side.
      _pole.copy(_knee).addScaledVector(_line, -_knee.dot(_line));
      if (_pole.lengthSq() < 1e-6) _pole.set(0, 0, 1).addScaledVector(_line, -_line.z);
      _pole.normalize();
      const cos = THREE.MathUtils.clamp((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach), -1, 1);
      _now
        .copy(_line)
        .multiplyScalar(cos)
        .addScaledVector(_pole, Math.sqrt(1 - cos * cos));
      a.premultiply(_turn.setFromUnitVectors(_was.copy(_knee).normalize(), _now));
      const bend = _knee.copy(_now).multiplyScalar(thigh);
      _now.copy(_line).multiplyScalar(reach).sub(bend).normalize();
      b.premultiply(_turn.setFromUnitVectors(_was.copy(_ankle).normalize(), _now));
      // One write a bone: each makes its Euler angles anew.
      upper.quaternion.copy(_in.copy(turnHips).invert().multiply(a).normalize());
      lower.quaternion.copy(_in.copy(a).invert().multiply(b).normalize());
      foot.quaternion.copy(_in.copy(b).invert().multiply(c).normalize());
      for (let i = 0; i < 3; i++)
        (this.wrote[first + i] as THREE.Quaternion).copy(
          (this.bones[first + i] as THREE.Object3D).quaternion,
        );
    }
    this.move(HIPS, hips, _shift.applyQuaternion(_in.copy(this.own[ROOT] as THREE.Quaternion).invert()));
  }
}
