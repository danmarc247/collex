/**
 * Puts a pose of K-04 on its bones, over what the clip wrote. Pelvis and feet are set and the legs solved between them;
 * the weapon is set and both arms solved onto it. All in the space of the figure, in metres. Allocates nothing in play.
 */
import * as THREE from 'three/webgpu';
import type { HeroBoneName } from '../hero-rig';
import { HERO_BODY } from '../tuning';
import { FOOT } from './feet';
import { AT, type Pose } from './pose';
import type { Hold } from './style';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const RAD = Math.PI / 180;
const SIDE = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
/** A knee and an elbow never lock. */
const REACH = 0.992;
/** Below this height of its sole a foot carries, and the pelvis comes down until the leg reaches it. */
const CARRIES = 0.02;
const _m = new THREE.Matrix4();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = Q();
const _r = Q();
const _c = V();
const _line = V();
const _pole = V();
const _hinge = V();
const _upper = V();
const _lower = V();
const _root = V();
const _goal = V();
const _hand = V();
const _along = V();
const _palm = V();
const _shaft = V();
const _face = V();
const _up = V();
const _grip = V();
const _foot = V();
const _tilt = Q();

const TORSO = [
  ['hips', AT.hipsP],
  ['spine', AT.spineP],
  ['chest', AT.chestP],
  ['head', AT.headP],
] as const;

const basis = (out: THREE.Quaternion, x: THREE.Vector3, y: THREE.Vector3) =>
  out.setFromRotationMatrix(_m.makeBasis(x, y, _c.crossVectors(x, y)));

interface Limb {
  readonly upper: number;
  readonly lower: number;
  readonly end: number;
  readonly a: number;
  readonly b: number;
  readonly seatA: THREE.Quaternion;
  readonly seatB: THREE.Quaternion;
}
interface Hand {
  readonly side: 1 | -1;
  readonly arm: Limb;
  readonly wrist: number;
  readonly hand: number;
  readonly slot: number;
  /** From (fingers, shaft) in the T-pose to the turn of wrist, hand and slot there. */
  readonly seat: THREE.Quaternion;
  readonly rests: readonly [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  /** From the wrist to the middle of the grip: along the fingers, and down into the palm. */
  readonly out: number;
  readonly down: number;
}

export interface HeroBones {
  readonly bones: readonly THREE.Bone[];
  readonly bind: readonly THREE.Vector3[];
  readonly skeleton: THREE.Skeleton;
  readonly root: THREE.Object3D;
  i(name: HeroBoneName): number;
}

/** Times a wrist is turned towards its forearm. */
const TRIES = 3;
/** Moves `what` so that `held`, which it carries, is no farther from `from` than `most`. */
const pull = (what: THREE.Vector3, held: THREE.Vector3, from: THREE.Vector3, most: number, share: number) => {
  const far = held.distanceTo(from);
  if (far > most) what.addScaledVector(_c.subVectors(from, held), ((far - most) / far) * share);
};

export class HeroSolver {
  private readonly rest: THREE.Quaternion[];
  /** Turns and places in the space of the figure. */
  private readonly to: THREE.Quaternion[];
  private readonly at: THREE.Vector3[];
  private readonly parent: number[];
  private readonly legs: readonly [Limb, Limb];
  private readonly hands: readonly [Hand, Hand];
  private readonly toes: readonly [number, number];
  private readonly torso: readonly (readonly [number, number])[];
  private readonly body: readonly number[];
  private readonly arms: readonly number[];
  private readonly base: THREE.Quaternion[];
  private readonly ankle: number;

  constructor(private readonly hero: HeroBones) {
    const { bones, bind, skeleton } = hero;
    this.rest = bones.map((_, i) =>
      Q().setFromRotationMatrix(_m.copy(skeleton.boneInverses[i] as THREE.Matrix4).invert()),
    );
    this.to = bones.map(Q);
    this.base = bones.map(Q);
    this.at = bind.map((b) => b.clone());
    this.parent = bones.map((b) => bones.indexOf(b.parent as THREE.Bone));
    const at = (n: HeroBoneName) => bind[hero.i(n)] as THREE.Vector3;
    const limb = (a: HeroBoneName, b: HeroBoneName, c: HeroBoneName, hinge: THREE.Vector3): Limb => {
      const [upper, lower, end] = [hero.i(a), hero.i(b), hero.i(c)];
      const seat = (from: THREE.Vector3, to: THREE.Vector3, i: number) => {
        const d = V().subVectors(to, from).normalize();
        const n = hinge.clone().addScaledVector(d, -hinge.dot(d)).normalize();
        return basis(Q(), d, n)
          .invert()
          .multiply(this.rest[i] as THREE.Quaternion);
      };
      return {
        upper,
        lower,
        end,
        a: at(a).distanceTo(at(b)),
        b: at(b).distanceTo(at(c)),
        seatA: seat(at(a), at(b), upper),
        seatB: seat(at(b), at(c), lower),
      };
    };
    // A knee bends the shin back, an elbow the forearm ahead.
    this.legs = [
      limb('upperlegr', 'lowerlegr', 'footr', V().set(-1, 0, 0)),
      limb('upperlegl', 'lowerlegl', 'footl', V().set(-1, 0, 0)),
    ];
    const hand = (s: 'r' | 'l', side: 1 | -1): Hand => {
      const [wrist, palm, slot] = [hero.i(`wrist${s}`), hero.i(`hand${s}`), hero.i(`handslot${s}`)];
      const off = V().subVectors(bind[slot] as THREE.Vector3, bind[wrist] as THREE.Vector3);
      return {
        side,
        arm: limb(`upperarm${s}`, `lowerarm${s}`, `wrist${s}`, V().set(0, -side, 0)),
        wrist,
        hand: palm,
        slot,
        seat: basis(Q(), V().set(side, 0, 0), V().set(0, 0, 1)).invert(),
        rests: [wrist, palm, slot].map((i) => this.rest[i] as THREE.Quaternion) as unknown as Hand['rests'],
        out: off.x * side,
        down: -off.y,
      };
    };
    this.hands = [hand('r', -1), hand('l', 1)];
    this.toes = [hero.i('toesr'), hero.i('toesl')];
    this.torso = TORSO.map(([n, f]) => [hero.i(n), f] as const);
    this.arms = this.hands.flatMap((h) => [h.arm.upper, h.arm.lower, h.wrist, h.hand, h.slot]);
    this.body = [
      0,
      ...this.torso.map(([i]) => i),
      ...this.legs.flatMap((l, k) => [l.upper, l.lower, l.end, this.toes[k as 0 | 1]]),
    ];
    this.ankle = at('footr').y - HERO_BODY.sole;
  }

  /**
   * `feet` as `Footing.out`. `own`: how the pose holds the weapon; without it the pose is added to the torso of the clip,
   * whose arms stay. `share`: weight against the clip.
   */
  write(p: Pose, feet: Float64Array, lift: number, own: Hold | null, share: number): void {
    const { bones } = this.hero;
    const { to, at, rest, parent, base } = this;
    const written = own ? this.arms : null;
    for (const i of this.body) (base[i] as THREE.Quaternion).copy((bones[i] as THREE.Bone).quaternion);
    if (written)
      for (const i of written) (base[i] as THREE.Quaternion).copy((bones[i] as THREE.Bone).quaternion);
    const root = bones[0] as THREE.Bone;
    const hips = bones[this.torso[0]?.[0] as number] as THREE.Bone;
    _root.copy(root.position);
    _hand.copy(hips.position);

    if (!own) this.clip();
    (to[0] as THREE.Quaternion).copy(rest[0] as THREE.Quaternion);
    (at[0] as THREE.Vector3).set(0, 0, 0);
    const spin = p[AT.spin] as number;
    for (const [i, f] of this.torso) {
      _e.set((p[f] as number) * RAD, ((p[f + 1] as number) + spin) * RAD, (p[f + 2] as number) * RAD);
      const q = to[i] as THREE.Quaternion;
      if (own) q.setFromEuler(_e).multiply(rest[i] as THREE.Quaternion);
      else q.premultiply(_q.setFromEuler(_e));
    }
    // The lean of the figure may not carry its feet along.
    _tilt.copy(this.hero.root.parent?.quaternion ?? _tilt.identity()).invert();
    const [sin, cos] = [Math.sin(spin * RAD), Math.cos(spin * RAD)];
    const [x, z] = [p[AT.aside] as number, p[AT.ahead] as number];
    const middle = at[1] as THREE.Vector3;
    middle.set(x * cos + z * sin, HERO_BODY.hipsY - (p[AT.sink] as number) + lift, z * cos - x * sin);
    this.reach(feet);
    for (let k = 0; k < 2; k++) this.leg(k as 0 | 1, feet, (p[AT.hipsY] as number) + spin);
    for (let n = 1; n < this.torso.length; n++) this.hang(this.torso[n]?.[0] as number);
    if (own) this.weapon(p, spin, own);

    const all = own ? 2 : 1;
    for (let list = 0; list < all; list++)
      for (const i of list ? this.arms : this.body) {
        const bone = bones[i] as THREE.Bone;
        const up = parent[i] as number;
        bone.quaternion.copy(to[i] as THREE.Quaternion);
        if (up >= 0) bone.quaternion.premultiply(_q.copy(to[up] as THREE.Quaternion).invert());
        if (share < 1)
          bone.quaternion.copy(_q.copy(base[i] as THREE.Quaternion).slerp(bone.quaternion, share));
      }
    root.position.set(0, 0, 0);
    hips.position.copy(middle).applyQuaternion(_q.copy(rest[0] as THREE.Quaternion).invert());
    if (share < 1) {
      root.position.lerpVectors(_root, root.position, share);
      hips.position.lerpVectors(_hand, hips.position, share);
    }
  }

  /** Turns of the torso as the clip has them. */
  private clip(): void {
    const { bones } = this.hero;
    _q.copy((bones[0] as THREE.Bone).quaternion);
    let up = _q;
    for (const [i] of this.torso) {
      const q = this.to[i] as THREE.Quaternion;
      q.multiplyQuaternions(up, (bones[i] as THREE.Bone).quaternion);
      up = q;
    }
  }

  /** Place of a joint that hangs on its parent. */
  private hang(i: number): void {
    const up = this.parent[i] as number;
    (this.at[i] as THREE.Vector3)
      .copy((this.hero.bones[i] as THREE.Bone).position)
      .applyQuaternion(this.to[up] as THREE.Quaternion)
      .add(this.at[up] as THREE.Vector3);
  }

  /** The ankle over a foot that is turned by `pitch` about its tip or its heel. */
  private over(out: THREE.Vector3, feet: Float64Array, k: number): THREE.Vector3 {
    const o = k * FOOT;
    const pitch = (feet[o + 3] as number) * RAD;
    const pivot = pitch > 0 ? HERO_BODY.toe * 0.69 + 0.035 : -HERO_BODY.heel;
    out.set(0, this.ankle, -pivot).applyAxisAngle(SIDE, pitch);
    out.z += pivot;
    out.applyAxisAngle(UP, feet[o + 4] as number);
    out.x += feet[o] as number;
    out.y += feet[o + 1] as number;
    out.z += feet[o + 2] as number;
    return out.applyQuaternion(_tilt);
  }

  /** Lowers the pelvis until every foot that carries is in reach. */
  private reach(feet: Float64Array): void {
    const middle = this.at[1] as THREE.Vector3;
    for (let k = 0; k < 2; k++) {
      if ((feet[k * FOOT + 1] as number) > CARRIES) continue;
      const { upper, a, b } = this.legs[k as 0 | 1];
      const goal = this.over(_goal, feet, k);
      const hip = _foot
        .copy((this.hero.bones[upper] as THREE.Bone).position)
        .applyQuaternion(this.to[1] as THREE.Quaternion);
      const flat = (middle.x + hip.x - goal.x) ** 2 + (middle.z + hip.z - goal.z) ** 2;
      const high = goal.y + Math.sqrt(Math.max(0.16, ((a + b) * REACH) ** 2 - flat)) - hip.y;
      middle.y = Math.min(middle.y, high);
    }
  }

  private leg(k: 0 | 1, feet: Float64Array, hipsYaw: number): void {
    const limb = this.legs[k];
    const o = k * FOOT;
    const yaw = feet[o + 4] as number;
    this.hang(limb.upper);
    this.over(_goal, feet, k);
    // The knee points between pelvis and foot, a little out.
    const between = yaw + Math.atan2(Math.sin(hipsYaw * RAD - yaw), Math.cos(hipsYaw * RAD - yaw)) * 0.45;
    _pole.set(k ? 0.12 : -0.12, 0, 1).applyAxisAngle(UP, between);
    this.bend(limb, _goal, _pole, 1);
    const pitch = (feet[o + 3] as number) * RAD;
    const foot = this.to[limb.end] as THREE.Quaternion;
    _r.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(SIDE, pitch)).premultiply(_tilt);
    foot.multiplyQuaternions(_r, this.rest[limb.end] as THREE.Quaternion);
    // The toes stay on the floor while the heel leaves it.
    const flat = pitch > 0 && (feet[o + 1] as number) < 0.05 ? 0.25 : 0.8;
    _r.setFromAxisAngle(UP, yaw)
      .multiply(_q.setFromAxisAngle(SIDE, pitch * flat))
      .premultiply(_tilt);
    (this.to[this.toes[k]] as THREE.Quaternion).multiplyQuaternions(
      _r,
      this.rest[this.toes[k]] as THREE.Quaternion,
    );
  }

  /** Two bones from the place of the first to `goal`, the middle joint towards `pole`. `turn` is the sign of the hinge. */
  private bend(limb: Limb, goal: THREE.Vector3, pole: THREE.Vector3, turn: 1 | -1): void {
    const { a, b } = limb;
    const from = this.at[limb.upper] as THREE.Vector3;
    _line.subVectors(goal, from);
    const reach = THREE.MathUtils.clamp(_line.length(), Math.abs(a - b) + 0.02, (a + b) * REACH);
    _line.normalize();
    pole.addScaledVector(_line, -pole.dot(_line)).normalize();
    const cos = THREE.MathUtils.clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1);
    _upper
      .copy(_line)
      .multiplyScalar(cos)
      .addScaledVector(pole, Math.sqrt(1 - cos * cos));
    _lower.copy(_line).multiplyScalar(reach).addScaledVector(_upper, -a).normalize();
    _hinge.crossVectors(pole, _line).multiplyScalar(-turn).normalize();
    basis(this.to[limb.upper] as THREE.Quaternion, _upper, _hinge).multiply(limb.seatA);
    basis(this.to[limb.lower] as THREE.Quaternion, _lower, _hinge).multiply(limb.seatB);
    (this.at[limb.lower] as THREE.Vector3).copy(from).addScaledVector(_upper, a);
    (this.at[limb.end] as THREE.Vector3)
      .copy(this.at[limb.lower] as THREE.Vector3)
      .addScaledVector(_lower, b);
  }

  private weapon(p: Pose, spin: number, { gun, apart }: Hold): void {
    const middle = this.at[1] as THREE.Vector3;
    const yaw = ((p[AT.gripY] as number) + spin) * RAD;
    const far = p[AT.gripD] as number;
    _grip.set(middle.x + Math.sin(yaw) * far, p[AT.gripH] as number, middle.z + Math.cos(yaw) * far);
    const y = ((p[AT.shaftY] as number) + spin) * RAD;
    const e = (p[AT.shaftP] as number) * RAD;
    const r = (p[AT.shaftR] as number) * RAD;
    const ce = Math.cos(e);
    _shaft.set(Math.sin(y) * ce, Math.sin(e), Math.cos(y) * ce);
    // The face of the head: to the left for a roll of 0, down for 90.
    _face.set(Math.cos(y), 0, -Math.sin(y)).multiplyScalar(Math.cos(r));
    _face.addScaledVector(_c.set(Math.sin(y) * Math.sin(e), -ce, Math.cos(y) * Math.sin(e)), Math.sin(r));
    const firm = p[AT.holds] as number;
    this.within(firm, apart);
    // A gun is held by a handle that stands on its barrel.
    if (gun)
      _up
        .set(-Math.sin(y) * Math.sin(e), ce, -Math.cos(y) * Math.sin(e))
        .multiplyScalar(Math.cos(r))
        .addScaledVector(_c.set(Math.cos(y), 0, -Math.sin(y)), Math.sin(r));
    this.hold(this.hands[0], _grip, gun ? _up : _shaft);
    // The hammer turns in the hand: its face goes ahead whatever the wrist can do.
    const slot = this.to[this.hands[0].slot] as THREE.Quaternion;
    if (gun) basis(slot, _shaft, _up);
    else basis(slot, _face, _shaft);
    const left = this.hands[1];
    _goal.copy(_grip).addScaledVector(_shaft, apart);
    if (firm < 1) {
      const free = ((p[AT.freeY] as number) + spin) * RAD;
      const out = p[AT.freeD] as number;
      _hand.set(middle.x + Math.sin(free) * out, p[AT.freeH] as number, middle.z + Math.cos(free) * out);
      _goal.lerp(_hand, 1 - firm);
      // A fist with the thumb up.
      _shaft.lerp(UP, 1 - firm).normalize();
    }
    this.hold(left, _goal, _shaft);
  }

  /** `_grip` from the place of the left hand to that of the right one, brought where both arms reach their hold. */
  private within(firm: number, apart: number): void {
    const [right, left] = this.hands;
    this.hang(right.arm.upper);
    this.hang(left.arm.upper);
    const reach = (h: Hand) => h.arm.a + h.arm.b + h.out * 0.6;
    _grip.addScaledVector(_shaft, -apart);
    for (let n = 0; n < 8; n++) {
      _goal.copy(_grip).addScaledVector(_shaft, apart);
      pull(_grip, _goal, this.at[left.arm.upper] as THREE.Vector3, reach(left), firm);
      pull(_grip, _goal.copy(_grip), this.at[right.arm.upper] as THREE.Vector3, reach(right), 1);
    }
  }

  /** A hand around a shaft at `grip`; the wrist turns about the shaft towards the forearm. */
  private hold(h: Hand, grip: THREE.Vector3, shaft: THREE.Vector3): void {
    const { side, arm } = h;
    this.hang(arm.upper);
    const from = this.at[arm.upper] as THREE.Vector3;
    _along.subVectors(grip, from);
    for (let n = 0; ; n++) {
      _along.addScaledVector(shaft, -_along.dot(shaft));
      if (_along.lengthSq() < 1e-6) _along.set(side, 0, 0.3);
      _along.normalize();
      // In the T-pose: fingers out, shaft ahead, palm down.
      _palm.crossVectors(shaft, _along).multiplyScalar(-side);
      _foot.copy(grip).addScaledVector(_along, -h.out).addScaledVector(_palm, -h.down);
      _pole
        .set(side * 0.75, -0.7, -0.25)
        .applyQuaternion(
          _q
            .copy(this.to[3] as THREE.Quaternion)
            .multiply(_r.copy(this.rest[3] as THREE.Quaternion).invert()),
        );
      this.bend(arm, _foot, _pole, -1);
      // The hand keeps the turn its place was found with, or it would let go of the shaft.
      if (n === TRIES) break;
      _line.subVectors(this.at[arm.end] as THREE.Vector3, this.at[arm.lower] as THREE.Vector3).normalize();
      _along.multiplyScalar(0.7).add(_line);
    }
    basis(_r, _along, shaft).multiply(h.seat);
    for (const [k, i] of [h.wrist, h.hand, h.slot].entries())
      (this.to[i] as THREE.Quaternion).multiplyQuaternions(_r, h.rests[k as 0 | 1 | 2]);
  }
}
