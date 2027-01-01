/**
 * The hero's own skeleton (Unit K-04): lean 7.5-head proportions driven by the KayKit rig.
 *
 * The player still runs the KayKit `auditor` figure and its mixer (hidden); every frame this
 * skeleton copies the joint rotations from it and places them on longer, leaner bones:
 * - joint rotations are copied 1:1 (same rest orientations), so every clip keeps its shape
 * - the pelvis height is solved so the lower foot touches the floor exactly as in the source clip
 *   (feet stay on the ground with any limb lengths; jumps and lifts keep their height, scaled)
 * - the left hand is pulled onto the fore-grip of two-handed weapons with a two-bone IK, faded by
 *   how close the source clip holds its hands together
 * - two coat-tail chains hang from the waist as verlet ropes (inertia, gravity, leg and floor
 *   collisions) and drive their bones, so the coat trails, swings and settles on its own
 *
 * Pure render-side code: reads the KayKit bones, writes only its own bones.
 */
import * as THREE from 'three/webgpu';
import { type Fk, HERO_BONES, HeroBinding, type HeroBoneName } from './heroBinding';
import { advanceCoat, COAT_SEGS, updateLegCapsules } from './heroCoat';
import { HERO_BODY, HERO_COAT } from './tuning';

export { HERO_BONES, type HeroBoneName } from './heroBinding';

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _pa = new THREE.Vector3();
const _pb = new THREE.Vector3();

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const _s = new THREE.Vector3();
// Separate from FK temporaries: joint positions and foot orientation must survive nested FK calls.
const ik = {
  root: new THREE.Vector3(),
  middle: new THREE.Vector3(),
  tip: new THREE.Vector3(),
  direction: new THREE.Vector3(),
  pole: new THREE.Vector3(),
  elbow: new THREE.Vector3(),
  upper: new THREE.Quaternion(),
  lower: new THREE.Quaternion(),
  target: new THREE.Vector3(),
  foot: new THREE.Quaternion(),
  forward: new THREE.Vector3(),
};
const UP = new THREE.Vector3(0, 1, 0);

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function fkInto(
  bones: readonly THREE.Object3D[],
  fk: Fk,
  base: THREE.Matrix4,
  from = 0,
  upTo = bones.length,
): void {
  for (let i = from; i < upTo; i++) {
    const b = bones[i] as THREE.Object3D;
    _m.compose(b.position, b.quaternion, b.scale);
    const p = fk.parent[i] as number;
    (fk.rel[i] as THREE.Matrix4).multiplyMatrices(p >= 0 ? (fk.rel[p] as THREE.Matrix4) : base, _m);
  }
}

function posOf(fk: Fk, i: number, out: THREE.Vector3): THREE.Vector3 {
  return out.setFromMatrixPosition(fk.rel[i] as THREE.Matrix4);
}

function quatOf(fk: Fk, i: number, out: THREE.Quaternion): THREE.Quaternion {
  (fk.rel[i] as THREE.Matrix4).decompose(_v3, out, _s);
  return out;
}

/** Sets bone i's local rotation so that its figure-space rotation is pre-multiplied by `delta`. */
function applyWorldDelta(bone: THREE.Object3D, fk: Fk, i: number, delta: THREE.Quaternion): void {
  const p = fk.parent[i] as number;
  quatOf(fk, i, _q);
  _q.premultiply(delta);
  if (p >= 0) {
    quatOf(fk, p, _q2);
    _q.premultiply(_q2.invert());
  }
  bone.quaternion.copy(_q);
}

export class HeroSkeleton extends HeroBinding {
  /** Figure-space position of a bone after the last update (metres). */
  position(name: HeroBoneName, out: THREE.Vector3): THREE.Vector3 {
    return posOf(this.fk, this.i(name), out);
  }

  /** Copies the source pose onto the hero and runs the solvers. `dt` advances the coat (0 holds it). */
  update(dt: number, plantFeet = false): void {
    this.stride += (this.strideTarget - this.stride) * (1 - Math.exp(-dt / HERO_BODY.strideBlend));
    const n = HERO_BONES.length;
    for (let i = 0; i < n; i++)
      (this.bones[i] as THREE.Bone).quaternion.copy((this.src[i] as THREE.Object3D).quaternion);
    const sh = (this.src[1] as THREE.Object3D).position;
    const hips = this.bones[1] as THREE.Bone;
    hips.position.set(sh.x * this.kxz, sh.y * this.kHipsY, sh.z * this.kxz);
    // The source root bone hangs under the glTF rig node; the hero's root bone does not.
    const root = this.bones[0] as THREE.Bone;
    root.quaternion.premultiply(this.rigQ);
    root.position
      .copy((this.src[0] as THREE.Object3D).position)
      .applyQuaternion(this.rigQ)
      .multiplyScalar(this.kxz);

    fkInto(this.src, this.srcFk, this.srcBase);
    fkInto(this.bones, this.fk, this.identity, 0, n);
    this.solveLegs();

    // Ground: the hero's lowest contact (soles; lying also pelvis, chest, helmet, knees, hands) rests on the
    // floor. While the source stands with both feet in the air, the hero lifts as well, scaled down.
    const B = HERO_BODY;
    const hipsShare = sh.y / this.srcRest.hips;
    const standing = smoothstep(B.standingHips - 0.05, B.standingHips + 0.05, hipsShare);
    // A fading run clip can still be airborne after the player has stopped.
    const want = plantFeet ? 0 : standing * Math.min(Math.max(0, this.srcLift()) * B.liftScale, B.maxLift);
    // Lying: its longer torso would leave one end in the air. Tilt it about the pelvis until both ends rest.
    const lying = 1 - smoothstep(B.lying[0], B.lying[1], hipsShare);
    if (lying > 0) this.settle(lying);
    const dy = want - this.lowestContact();
    quatOf(this.fk, 0, _q).invert();
    hips.position.add(_v2.set(0, dy, 0).applyQuaternion(_q));
    fkInto(this.bones, this.fk, this.identity, 0, n);
    this.liftArms();
    if (this.grip) this.solveGrip(this.grip.axis, this.grip.dist);
    this.motion?.(dt);
    if (this.motion) fkInto(this.bones, this.fk, this.identity, 0, n);
    this.updateCoat(dt);
  }

  /** Source: lowest foot joint lift above its rest height, in model units. */
  private srcLift(): number {
    const fk = this.srcFk;
    return Math.min(
      posOf(fk, this.footL, _v).y - this.srcRest.ankle,
      posOf(fk, this.toesL, _v).y - this.srcRest.toe,
      posOf(fk, this.footR, _v).y - this.srcRest.ankle,
      posOf(fk, this.toesR, _v).y - this.srcRest.toe,
    );
  }

  /** Lowest contact of the upper body (helmet, chest) or the lower body (pelvis, knees, soles). */
  private lowest(upper: boolean, out: THREE.Vector3): number {
    const fk = this.fk;
    const C = HERO_BODY.contact;
    let m = Number.POSITIVE_INFINITY;
    const take = (p: THREE.Vector3, r: number) => {
      if (p.y - r < m) {
        m = p.y - r;
        out.copy(p);
      }
    };
    if (upper) {
      take(_v.copy(this.helmet).applyMatrix4(fk.rel[this.head] as THREE.Matrix4), C.helmet);
      take(posOf(fk, this.chest, _v), C.chest);
    } else {
      take(posOf(fk, 1, _v), C.hips);
      for (let s = 0; s < 2; s++) {
        take(posOf(fk, s === 0 ? this.lowerlegL : this.lowerlegR, _v), C.knee);
        take(_v.copy(this.heel).applyMatrix4(fk.rel[s === 0 ? this.footL : this.footR] as THREE.Matrix4), 0);
        take(_v.copy(this.tip).applyMatrix4(fk.rel[s === 0 ? this.toesL : this.toesR] as THREE.Matrix4), 0);
      }
    }
    return m;
  }

  /** Tilts the body about the pelvis so its upper and lower contacts lie at the same height. */
  private settle(weight: number): void {
    const hu = this.lowest(true, _pa);
    const hl = this.lowest(false, _pb);
    const d = _pa.sub(_pb);
    d.y = 0;
    const run = d.length();
    if (run < 0.2) return;
    applyWorldDelta(
      this.bones[1] as THREE.Bone,
      this.fk,
      1,
      _dq.setFromAxisAngle(_v.copy(UP).cross(d).normalize(), Math.atan2(hu - hl, run) * weight),
    );
    fkInto(this.bones, this.fk, this.identity, 0, HERO_BONES.length);
  }

  /**
   * Arms are longer than the source's: where a clip plants a hand or elbow on the floor, the hero's
   * would go through it. Swing the upper arm up about the shoulder just enough to rest it there.
   */
  private liftArms(): void {
    const fk = this.fk;
    const C = HERO_BODY.contact;
    for (let s = 0; s < 2; s++) {
      const iA = s === 0 ? this.upperarmL : this.upperarmR;
      const sh = posOf(fk, iA, _pa);
      for (let contact = 0; contact < 2; contact++) {
        const r = contact === 0 ? C.hand : C.elbow;
        const p = posOf(
          fk,
          contact === 0 ? (s === 0 ? this.handL : this.handR) : s === 0 ? this.lowerarmL : this.lowerarmR,
          _pb,
        );
        if (p.y >= r) continue;
        const v = p.sub(sh);
        const L = v.length();
        const y = Math.max(-L, r - sh.y);
        const h = _v.set(v.x, 0, v.z);
        if (h.lengthSq() < 1e-8) h.set(1, 0, 0);
        h.setLength(Math.sqrt(Math.max(0, L * L - y * y)));
        const want = h.setY(y);
        applyWorldDelta(
          this.bones[iA] as THREE.Bone,
          fk,
          iA,
          _dq.setFromUnitVectors(v.normalize(), want.normalize()),
        );
        fkInto(this.bones, fk, this.identity, iA, HERO_BONES.length);
      }
    }
  }

  /** Hero: height of the lowest contact above the floor (soles; body joints minus their radius). */
  private lowestContact(): number {
    const fk = this.fk;
    const C = HERO_BODY.contact;
    let m = Number.POSITIVE_INFINITY;
    for (let s = 0; s < 2; s++) {
      const f = s === 0 ? this.footL : this.footR;
      const t = s === 0 ? this.toesL : this.toesR;
      m = Math.min(m, posOf(fk, f, _v).y - this.rest.ankle);
      m = Math.min(m, posOf(fk, t, _v).y - this.rest.toe);
      m = Math.min(m, _v.copy(this.heel).applyMatrix4(fk.rel[f] as THREE.Matrix4).y - HERO_BODY.sole);
      m = Math.min(m, _v.copy(this.tip).applyMatrix4(fk.rel[t] as THREE.Matrix4).y - HERO_BODY.sole);
      m = Math.min(m, posOf(fk, s === 0 ? this.lowerlegL : this.lowerlegR, _v).y - C.knee);
    }
    m = Math.min(m, posOf(fk, 1, _v).y - C.hips);
    m = Math.min(m, posOf(fk, this.chest, _v).y - C.chest);
    m = Math.min(m, _v.copy(this.helmet).applyMatrix4(fk.rel[this.head] as THREE.Matrix4).y - C.helmet);
    return m;
  }

  /** Two-bone IK of the left arm onto the weapon's fore-grip (`dist` along slot axis `gripAxis`). */
  private solveGrip(gripAxis: THREE.Vector3, dist: number): void {
    const src = this.srcFk;
    const [h0, h1] = HERO_BODY.gripHold;
    // How firmly the clip holds the weapon with both hands: left hand near the right slot's axis.
    const sSlot = posOf(src, this.handslotr, _v);
    const sAxis = _v2.copy(gripAxis).applyQuaternion(quatOf(src, this.handslotr, _q));
    const sHand = posOf(src, this.handslotl, _pa).sub(sSlot);
    const off = sHand.addScaledVector(sAxis, -sHand.dot(sAxis)).length();
    const w = 1 - Math.min(1, Math.max(0, (off - h0) / (h1 - h0)));
    if (w <= 0.001) return;
    const target = posOf(this.fk, this.handslotr, ik.target).addScaledVector(
      _v.copy(gripAxis).applyQuaternion(quatOf(this.fk, this.handslotr, _q)),
      dist,
    );
    this.twoBone(this.upperarmL, this.lowerarmL, this.handslotl, target, w, _v2.set(0, -1, 0));
  }

  /**
   * Analytic two-bone IK: rotates bones A and B (A's child) so that point C (rigid in B's frame)
   * reaches `target`, bending in the plane of the current middle joint (or toward `fallback`
   * when the chain is straight). `w` blends from the current pose.
   */
  private twoBone(
    iA: number,
    iB: number,
    iC: number,
    target: THREE.Vector3,
    w: number,
    fallback: THREE.Vector3,
  ): void {
    const fk = this.fk;
    const n = HERO_BONES.length;
    const A = posOf(fk, iA, ik.root);
    const B0 = posOf(fk, iB, ik.middle);
    const C0 = posOf(fk, iC, ik.tip);
    const l1 = A.distanceTo(B0);
    const l2 = B0.distanceTo(C0);
    const toT = ik.direction.subVectors(target, A);
    const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, toT.length()));
    const dir = toT.normalize();
    const pole = ik.pole.subVectors(B0, A);
    pole.addScaledVector(dir, -pole.dot(dir));
    if (pole.lengthSq() < 1e-6) pole.copy(fallback).addScaledVector(dir, -fallback.dot(dir));
    pole.normalize();
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const elbow = ik.elbow
      .copy(A)
      .addScaledVector(dir, l1 * cosA)
      .addScaledVector(pole, l1 * Math.sqrt(1 - cosA * cosA));
    const bA = this.bones[iA] as THREE.Bone;
    const bB = this.bones[iB] as THREE.Bone;
    const qA0 = ik.upper.copy(bA.quaternion);
    const qB0 = ik.lower.copy(bB.quaternion);
    _q2.setFromUnitVectors(B0.sub(A).normalize(), elbow.sub(A).normalize());
    applyWorldDelta(bA, fk, iA, _q2);
    fkInto(this.bones, fk, this.identity, iA, n);
    const B1 = posOf(fk, iB, ik.middle);
    const C1 = posOf(fk, iC, ik.tip);
    const reach = A.addScaledVector(dir, d);
    _q2.setFromUnitVectors(C1.sub(B1).normalize(), reach.sub(B1).normalize());
    applyWorldDelta(bB, fk, iB, _q2);
    if (w < 1) {
      bA.quaternion.copy(qA0.slerp(bA.quaternion, w));
      bB.quaternion.copy(qB0.slerp(bB.quaternion, w));
    }
    fkInto(this.bones, fk, this.identity, iA, n);
  }

  /**
   * Legs: each ankle goes where the source's ankle is relative to its hip joint, scaled to the
   * hero's leg length (horizontal reach also by the stride warp), with the knee bending in the
   * clip's own plane and the foot keeping the clip's orientation. Copying joint angles alone
   * would not do: the source's shin is much shorter than its thigh, the hero's is not.
   */
  private solveLegs(): void {
    const fk = this.fk;
    const src = this.srcFk;
    const n = HERO_BONES.length;
    // Preserve the straight-knee pole used by the original rig. Its quaternion decomposition
    // wrote the hip translation into the same vector before rotating it.
    const kneePole = posOf(fk, 1, ik.forward).applyQuaternion(quatOf(fk, 1, _q));
    for (let s = 0; s < 2; s++) {
      const iH = s === 0 ? this.upperlegL : this.upperlegR;
      const iK = s === 0 ? this.lowerlegL : this.lowerlegR;
      const iF = s === 0 ? this.footL : this.footR;
      const off = posOf(src, iF, _pb)
        .sub(posOf(src, iH, _v))
        .multiplyScalar(this.legRatio);
      off.x *= this.stride;
      off.z *= this.stride;
      const footQ = quatOf(fk, iF, ik.foot);
      this.twoBone(iH, iK, iF, posOf(fk, iH, ik.target).add(off), 1, kneePole);
      (this.bones[iF] as THREE.Bone).quaternion.copy(quatOf(fk, iK, _q2).invert().multiply(footQ));
      fkInto(this.bones, fk, this.identity, iF, n);
    }
  }

  private updateCoat(dt: number): void {
    const fk = this.fk;
    this.root.updateWorldMatrix(true, false);
    this.rootWorld.copy(this.root.matrixWorld);
    this.rootWorldInv.copy(this.rootWorld).invert();
    const toWorld = _m
      .multiplyMatrices(this.rootWorld, fk.rel[1] as THREE.Matrix4)
      .multiply(this.hipsBindInv);
    const step = Math.min(dt, 1 / 30);
    const floor = this.rootWorld.elements[13] + HERO_COAT.floor;
    updateLegCapsules(this.legs, fk.rel, this.rootWorld);
    for (const rope of this.ropes) advanceCoat(rope, this.legs, toWorld, step, floor);
    for (const rope of this.ropes) {
      for (let k = 0; k < COAT_SEGS; k++) {
        const bi = rope.first + k;
        fkInto(this.bones, fk, this.identity, bi, bi + 1);
        const p0 = _pa.copy(rope.pts[k] as THREE.Vector3).applyMatrix4(this.rootWorldInv);
        const want = _pb
          .copy(rope.pts[k + 1] as THREE.Vector3)
          .applyMatrix4(this.rootWorldInv)
          .sub(p0)
          .normalize();
        const has = _v
          .set(0, 1, 0)
          .applyQuaternion(quatOf(fk, bi, _q))
          .normalize();
        applyWorldDelta(this.bones[bi] as THREE.Bone, fk, bi, _q2.setFromUnitVectors(has, want));
        fkInto(this.bones, fk, this.identity, bi, bi + 1);
      }
    }
  }

  /** Forgets the coat's motion (teleports, respawns). */
  resetCoat(): void {
    for (const r of this.ropes) r.ok = false;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.skeleton.dispose();
  }
}
