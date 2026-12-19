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
import { HERO_BODY, HERO_COAT } from './tuning';

/** KayKit deform bones mirrored by the hero, parents first. */
export const HERO_BONES = [
  'root',
  'hips',
  'spine',
  'chest',
  'head',
  'upperarml',
  'lowerarml',
  'wristl',
  'handl',
  'handslotl',
  'upperarmr',
  'lowerarmr',
  'wristr',
  'handr',
  'handslotr',
  'upperlegl',
  'lowerlegl',
  'footl',
  'toesl',
  'upperlegr',
  'lowerlegr',
  'footr',
  'toesr',
] as const;
type SourceBone = (typeof HERO_BONES)[number];
export type HeroBoneName = SourceBone | `coat${'l' | 'r'}${0 | 1 | 2}`;

/** Bones per coat-tail chain. */
export const COAT_SEGS = 3;
const SIDES = ['l', 'r'] as const;

/**
 * A point on a coat-tail panel in bind space: `u` across the panel (0 at the back seam, 1 at the
 * side), `v` down its length (0 at the waist, 1 at the hem). The panel wraps an ellipse around the
 * body that flares wider and further back toward the hem; the rope runs down its middle (u 0.5).
 */
export function coatPoint(side: 'l' | 'r', u: number, v: number, out: THREE.Vector3): THREE.Vector3 {
  const C = HERO_COAT;
  const x = side === 'l' ? 1 : -1;
  const th = C.arc[0] + (C.arc[1] - C.arc[0]) * u;
  const rx = C.radius[0] + C.flare[0] * v;
  const rz = C.radius[1] + C.flare[1] * v;
  return out.set(x * rx * Math.sin(th), C.top - C.length * v, -rz * Math.cos(th) - C.back * v * v);
}

interface Fk {
  /** Matrix of each bone relative to the figure root (metres for the hero, units for KayKit). */
  rel: THREE.Matrix4[];
  parent: number[];
}

interface Rope {
  /** Bind-space points 0..COAT_SEGS (the chain's joints and its tip). */
  bind: THREE.Vector3[];
  /** Simulated world-space points and their previous positions. */
  pts: THREE.Vector3[];
  prev: THREE.Vector3[];
  len: number[];
  first: number;
  ok: boolean;
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _pa = new THREE.Vector3();
const _pb = new THREE.Vector3();
const _seg = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const _s = new THREE.Vector3();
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

export class HeroSkeleton {
  /** Figure root: child of the rig's lean group, scaled back to metres by the caller. */
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  /** Bind-pose (T-pose) position of every bone in metres, figure-root space. */
  readonly bind: THREE.Vector3[] = [];
  readonly skeleton: THREE.Skeleton;
  readonly slotR: THREE.Bone;
  readonly slotL: THREE.Bone;
  /** Fore-grip of the held weapon: distance (m) along an axis of the right slot; null = one hand. */
  grip: { axis: THREE.Vector3; dist: number } | null = null;
  /** Stride lengthening wanted by the locomotion state (1 = the clip as authored). */
  strideTarget = 1;
  private stride = 1;

  private readonly index = new Map<string, number>();
  private readonly src: THREE.Object3D[] = [];
  private readonly srcFk: Fk;
  private readonly fk: Fk;
  private readonly srcBase = new THREE.Matrix4();
  private readonly rigQ = new THREE.Quaternion();
  private readonly identity = new THREE.Matrix4();
  /** KayKit model units to hero metres, for pelvis travel and foot lift. */
  private readonly kxz: number;
  private readonly kHipsY: number;
  /** Hero leg length over source leg length (hip joint to ankle along the bones). */
  private readonly legRatio: number;
  private readonly srcRest = { ankle: 0, toe: 0, hips: 1 };
  /** Helmet centre in the head bone's frame. */
  private readonly helmet = new THREE.Vector3();
  private readonly rest = { ankle: 0, toe: 0 };
  private readonly ropes: Rope[] = [];
  private readonly hipsBindInv = new THREE.Matrix4();
  private readonly rootWorld = new THREE.Matrix4();
  private readonly rootWorldInv = new THREE.Matrix4();
  private readonly legs: { a: number; b: number; r: number }[] = [];
  /** Sole points in their bone's frame: heel under the ankle, toe tip past the toes joint. */
  private readonly heel = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly restSole = { heel: 0, tip: 0 };

  constructor(source: THREE.SkinnedMesh) {
    const srcSkel = source.skeleton;
    const byName = new Map<string, number>();
    srcSkel.bones.forEach((b, i) => {
      byName.set(b.name, i);
    });
    const srcParent: number[] = [];
    const restQ: THREE.Quaternion[] = [];
    const srcRestP: THREE.Vector3[] = [];
    for (const name of HERO_BONES) {
      const bi = byName.get(name);
      const b = bi === undefined ? undefined : srcSkel.bones[bi];
      if (!b || bi === undefined) throw new Error(`hero: source rig has no bone ${name}`);
      this.src.push(b);
      srcParent.push(HERO_BONES.indexOf(b.parent?.name as SourceBone));
      // Rest pose of the source in model space, from its inverse bind matrix.
      const w = (srcSkel.boneInverses[bi] as THREE.Matrix4).clone().invert();
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      w.decompose(p, q, _s);
      restQ.push(q);
      srcRestP.push(p);
    }
    // The source root bone's parent (the glTF rig node) relative to the model root.
    const rootBone = this.src[0] as THREE.Object3D;
    const restRoot = (srcSkel.boneInverses[byName.get('root') as number] as THREE.Matrix4).clone().invert();
    _m.compose(rootBone.position, rootBone.quaternion, rootBone.scale).invert();
    this.srcBase.multiplyMatrices(restRoot, _m);
    this.srcBase.decompose(_v, this.rigQ, _s);
    this.srcFk = { rel: HERO_BONES.map(() => new THREE.Matrix4()), parent: srcParent };

    // Hero rest pose: source rest orientations, hero lengths.
    const B = HERO_BODY;
    const restP: THREE.Vector3[] = [];
    const idx = (n: string) => HERO_BONES.indexOf(n as SourceBone);
    const chainChild = (child: string, len: number) => {
      const c = idx(child);
      const p = srcParent[c] as number;
      const dir = (srcRestP[c] as THREE.Vector3)
        .clone()
        .sub(srcRestP[p] as THREE.Vector3)
        .normalize();
      restP[c] = (restP[p] as THREE.Vector3).clone().addScaledVector(dir, len);
    };
    restP[idx('root')] = new THREE.Vector3(0, 0, 0);
    restP[idx('hips')] = new THREE.Vector3(0, B.hipsY, 0);
    chainChild('spine', B.spine);
    chainChild('chest', B.chest);
    chainChild('head', B.neck);
    for (const s of SIDES) {
      const x = s === 'l' ? 1 : -1;
      const chest = restP[idx('chest')] as THREE.Vector3;
      restP[idx(`upperarm${s}`)] = chest.clone().add(new THREE.Vector3(x * B.shoulder[0], B.shoulder[1], 0));
      chainChild(`lowerarm${s}`, B.upperArm);
      chainChild(`wrist${s}`, B.foreArm);
      chainChild(`hand${s}`, B.wrist);
      const h = idx(`hand${s}`);
      const sl = idx(`handslot${s}`);
      restP[sl] = (restP[h] as THREE.Vector3).clone().add(
        (srcRestP[sl] as THREE.Vector3)
          .clone()
          .sub(srcRestP[h] as THREE.Vector3)
          .multiplyScalar(B.slotScale),
      );
      const hips = restP[idx('hips')] as THREE.Vector3;
      restP[idx(`upperleg${s}`)] = hips.clone().add(new THREE.Vector3(x * B.hip[0], B.hip[1], 0));
      chainChild(`lowerleg${s}`, B.thigh);
      chainChild(`foot${s}`, B.shin);
      chainChild(`toes${s}`, B.toe);
    }
    const addBone = (name: string, parent: number, wp: THREE.Vector3, wq: THREE.Quaternion) => {
      const bone = new THREE.Bone();
      bone.name = `k04_${name}`;
      if (parent < 0) {
        bone.position.copy(wp);
        bone.quaternion.copy(wq);
        this.root.add(bone);
      } else {
        const pq = (restQ[parent] as THREE.Quaternion).clone().invert();
        bone.position
          .copy(wp)
          .sub(this.bind[parent] as THREE.Vector3)
          .applyQuaternion(pq);
        bone.quaternion.copy(pq.multiply(wq));
        (this.bones[parent] as THREE.Bone).add(bone);
      }
      this.index.set(name, this.bones.length);
      this.bones.push(bone);
      this.bind.push(wp.clone());
      return this.bones.length - 1;
    };
    HERO_BONES.forEach((name, i) => {
      addBone(name, srcParent[i] as number, restP[i] as THREE.Vector3, restQ[i] as THREE.Quaternion);
    });
    const parents = [...srcParent];

    // Coat-tail chains: children of the hips, hanging from the back of the waist.
    const hipsI = idx('hips');
    this.hipsBindInv
      .compose(restP[hipsI] as THREE.Vector3, restQ[hipsI] as THREE.Quaternion, _s.set(1, 1, 1))
      .invert();
    const C = HERO_COAT;
    for (const s of SIDES) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= COAT_SEGS; k++) pts.push(coatPoint(s, 0.5, k / COAT_SEGS, new THREE.Vector3()));
      const first = this.bones.length;
      let parent = hipsI;
      const len: number[] = [];
      for (let k = 0; k < COAT_SEGS; k++) {
        const a = pts[k] as THREE.Vector3;
        const b = pts[k + 1] as THREE.Vector3;
        const wq = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
        restQ.push(wq);
        parents.push(parent);
        parent = addBone(`coat${s}${k}`, parent, a, wq);
        len.push(a.distanceTo(b));
      }
      this.ropes.push({
        bind: pts,
        pts: pts.map((p) => p.clone()),
        prev: pts.map((p) => p.clone()),
        len,
        first,
        ok: false,
      });
    }
    this.fk = { rel: this.bones.map(() => new THREE.Matrix4()), parent: parents };
    this.slotR = this.bones[idx('handslotr')] as THREE.Bone;
    this.slotL = this.bones[idx('handslotl')] as THREE.Bone;
    for (const s of SIDES) {
      this.legs.push({ a: idx(`upperleg${s}`), b: idx(`lowerleg${s}`), r: C.thighR });
      this.legs.push({ a: idx(`lowerleg${s}`), b: idx(`foot${s}`), r: C.shinR });
    }

    // Unit conversion and rest heights for the ground solve.
    const srcLeg =
      (srcRestP[idx('upperlegl')] as THREE.Vector3).y - (srcRestP[idx('footl')] as THREE.Vector3).y;
    const leg = (restP[idx('upperlegl')] as THREE.Vector3).y - (restP[idx('footl')] as THREE.Vector3).y;
    this.kxz = leg / srcLeg;
    this.kHipsY = B.hipsY / (srcRestP[hipsI] as THREE.Vector3).y;
    const chainLen = (P: THREE.Vector3[]) =>
      (P[idx('upperlegl')] as THREE.Vector3).distanceTo(P[idx('lowerlegl')] as THREE.Vector3) +
      (P[idx('lowerlegl')] as THREE.Vector3).distanceTo(P[idx('footl')] as THREE.Vector3);
    this.legRatio = chainLen(restP) / chainLen(srcRestP);
    this.srcRest.ankle = (srcRestP[idx('footl')] as THREE.Vector3).y;
    this.srcRest.toe = (srcRestP[idx('toesl')] as THREE.Vector3).y;
    this.srcRest.hips = (srcRestP[hipsI] as THREE.Vector3).y;
    this.helmet
      .set(B.helmet[0], B.helmet[1], B.helmet[2])
      .applyQuaternion((restQ[idx('head')] as THREE.Quaternion).clone().invert());
    this.rest.ankle = (restP[idx('footl')] as THREE.Vector3).y;
    this.rest.toe = (restP[idx('toesl')] as THREE.Vector3).y;
    const ankle = restP[idx('footl')] as THREE.Vector3;
    const toes = restP[idx('toesl')] as THREE.Vector3;
    this.heel
      .set(ankle.x, B.sole, ankle.z - B.heel)
      .sub(ankle)
      .applyQuaternion((restQ[idx('footl')] as THREE.Quaternion).clone().invert());
    this.tip
      .set(toes.x, B.sole, toes.z + B.toeTip)
      .sub(toes)
      .applyQuaternion((restQ[idx('toesl')] as THREE.Quaternion).clone().invert());
    this.restSole.heel = B.sole;
    this.restSole.tip = B.sole;

    this.root.name = 'k04_figure';
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
  }

  /** Index of a hero bone by its source name (or coat bone name). */
  i(name: HeroBoneName): number {
    const v = this.index.get(name);
    if (v === undefined) throw new Error(`hero: no bone ${name}`);
    return v;
  }

  /** Figure-space position of a bone after the last update (metres). */
  position(name: HeroBoneName, out: THREE.Vector3): THREE.Vector3 {
    return posOf(this.fk, this.i(name), out);
  }

  /** Copies the source pose onto the hero and runs the solvers. `dt` advances the coat (0 holds it). */
  update(dt: number): void {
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

    // Ground: the hero's lowest contact (soles, or pelvis, chest, helmet, knees and hands when
    // lying) rests on the floor. While the source stands and both its feet leave the floor, the
    // hero lifts by the same amount, scaled down (the source clips bounce like a cartoon).
    const B = HERO_BODY;
    const hipsShare = sh.y / this.srcRest.hips;
    const standing = smoothstep(B.standingHips - 0.05, B.standingHips + 0.05, hipsShare);
    const want = standing * Math.min(Math.max(0, this.srcLift()) * B.liftScale, B.maxLift);
    // Lying: the hero's torso is longer than the source's, so the same joint angles leave one end
    // in the air. Tilt the whole body about the pelvis until upper and lower body both rest.
    const lying = 1 - smoothstep(B.lying[0], B.lying[1], hipsShare);
    if (lying > 0) this.settle(lying);
    const dy = want - this.lowestContact();
    quatOf(this.fk, 0, _q).invert();
    hips.position.add(_v2.set(0, dy, 0).applyQuaternion(_q));
    fkInto(this.bones, this.fk, this.identity, 0, n);
    this.liftArms();

    if (this.grip) this.solveGrip(this.grip.axis, this.grip.dist);
    this.updateCoat(dt);
  }

  /** Source: lowest foot joint lift above its rest height, in model units. */
  private srcLift(): number {
    let m = Number.POSITIVE_INFINITY;
    for (const s of SIDES) {
      m = Math.min(m, posOf(this.srcFk, this.i(`foot${s}`), _v).y - this.srcRest.ankle);
      m = Math.min(m, posOf(this.srcFk, this.i(`toes${s}`), _v).y - this.srcRest.toe);
    }
    return m;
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
      take(_v.copy(this.helmet).applyMatrix4(fk.rel[this.i('head')] as THREE.Matrix4), C.helmet);
      take(posOf(fk, this.i('chest'), _v), C.chest);
    } else {
      take(posOf(fk, 1, _v), C.hips);
      for (const s of SIDES) {
        take(posOf(fk, this.i(`lowerleg${s}`), _v), C.knee);
        take(_v.copy(this.heel).applyMatrix4(fk.rel[this.i(`foot${s}`)] as THREE.Matrix4), 0);
        take(_v.copy(this.tip).applyMatrix4(fk.rel[this.i(`toes${s}`)] as THREE.Matrix4), 0);
      }
    }
    return m;
  }

  /** Tilts the body about the pelvis so its upper and lower contacts lie at the same height. */
  private settle(weight: number): void {
    const up = new THREE.Vector3();
    const lo = new THREE.Vector3();
    const hu = this.lowest(true, up);
    const hl = this.lowest(false, lo);
    const d = up.clone().sub(lo);
    d.y = 0;
    const run = d.length();
    if (run < 0.2) return;
    const angle = Math.atan2(hu - hl, run) * weight;
    const axis = new THREE.Vector3(0, 1, 0).cross(d).normalize();
    const delta = _dq.setFromAxisAngle(axis, angle);
    // Rotate the hips bone about the pelvis: orientation and position (relative to the pivot).
    applyWorldDelta(this.bones[1] as THREE.Bone, this.fk, 1, delta);
    fkInto(this.bones, this.fk, this.identity, 0, HERO_BONES.length);
  }

  /**
   * Arms are longer than the source's: where a clip plants a hand or elbow on the floor, the hero's
   * would go through it. Swing the upper arm up about the shoulder just enough to rest it there.
   */
  private liftArms(): void {
    const fk = this.fk;
    const C = HERO_BODY.contact;
    for (const s of SIDES) {
      const iA = this.i(`upperarm${s}`);
      const sh = posOf(fk, iA, new THREE.Vector3());
      for (const [joint, r] of [
        [`hand${s}`, C.hand],
        [`lowerarm${s}`, C.elbow],
      ] as const) {
        const p = posOf(fk, this.i(joint), new THREE.Vector3());
        if (p.y >= r) continue;
        const v = p.sub(sh);
        const L = v.length();
        const y = Math.max(-L, r - sh.y);
        const h = new THREE.Vector3(v.x, 0, v.z);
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
    for (const s of SIDES) {
      const f = this.i(`foot${s}`);
      const t = this.i(`toes${s}`);
      m = Math.min(m, posOf(fk, f, _v).y - this.rest.ankle);
      m = Math.min(m, posOf(fk, t, _v).y - this.rest.toe);
      m = Math.min(m, _v.copy(this.heel).applyMatrix4(fk.rel[f] as THREE.Matrix4).y - this.restSole.heel);
      m = Math.min(m, _v.copy(this.tip).applyMatrix4(fk.rel[t] as THREE.Matrix4).y - this.restSole.tip);
      m = Math.min(m, posOf(fk, this.i(`lowerleg${s}`), _v).y - C.knee);
    }
    m = Math.min(m, posOf(fk, 1, _v).y - C.hips);
    m = Math.min(m, posOf(fk, this.i('chest'), _v).y - C.chest);
    m = Math.min(m, _v.copy(this.helmet).applyMatrix4(fk.rel[this.i('head')] as THREE.Matrix4).y - C.helmet);
    return m;
  }

  /** Two-bone IK of the left arm onto the weapon's fore-grip (`dist` along slot axis `gripAxis`). */
  private solveGrip(gripAxis: THREE.Vector3, dist: number): void {
    const src = this.srcFk;
    const B = HERO_BODY;
    // How firmly the clip holds the weapon with both hands: left hand near the right slot's axis.
    const sSlot = posOf(src, this.i('handslotr'), _v);
    const sAxis = _v2.copy(gripAxis).applyQuaternion(quatOf(src, this.i('handslotr'), _q));
    const sHand = posOf(src, this.i('handslotl'), _pa).sub(sSlot);
    const along = sHand.dot(sAxis);
    const off = sHand.addScaledVector(sAxis, -along).length();
    const w = 1 - Math.min(1, Math.max(0, (off - B.gripHold[0]) / (B.gripHold[1] - B.gripHold[0])));
    if (w <= 0.001) return;
    // The palm (left slot) is rigid in the forearm's frame, so it is the chain's end effector.
    const target = posOf(this.fk, this.i('handslotr'), new THREE.Vector3()).addScaledVector(
      _v.copy(gripAxis).applyQuaternion(quatOf(this.fk, this.i('handslotr'), _q)),
      dist,
    );
    this.twoBone(this.i('upperarml'), this.i('lowerarml'), this.i('handslotl'), target, w, _v2.set(0, -1, 0));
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
    const A = posOf(fk, iA, new THREE.Vector3());
    const B0 = posOf(fk, iB, new THREE.Vector3());
    const C0 = posOf(fk, iC, new THREE.Vector3());
    const l1 = A.distanceTo(B0);
    const l2 = B0.distanceTo(C0);
    const toT = target.clone().sub(A);
    const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, toT.length()));
    const dir = toT.normalize();
    const pole = B0.clone().sub(A);
    pole.addScaledVector(dir, -pole.dot(dir));
    if (pole.lengthSq() < 1e-6) pole.copy(fallback).addScaledVector(dir, -fallback.dot(dir));
    pole.normalize();
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const elbow = A.clone()
      .addScaledVector(dir, l1 * cosA)
      .addScaledVector(pole, l1 * Math.sqrt(1 - cosA * cosA));
    const bA = this.bones[iA] as THREE.Bone;
    const bB = this.bones[iB] as THREE.Bone;
    const qA0 = bA.quaternion.clone();
    const qB0 = bB.quaternion.clone();
    _q2.setFromUnitVectors(B0.sub(A).normalize(), elbow.clone().sub(A).normalize());
    applyWorldDelta(bA, fk, iA, _q2);
    fkInto(this.bones, fk, this.identity, iA, n);
    const B1 = posOf(fk, iB, new THREE.Vector3());
    const C1 = posOf(fk, iC, new THREE.Vector3());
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
    const fwd = _v3
      .set(0, 0, 1)
      .applyQuaternion(quatOf(fk, 1, _q))
      .clone();
    for (const s of SIDES) {
      const iH = this.i(`upperleg${s}`);
      const iK = this.i(`lowerleg${s}`);
      const iF = this.i(`foot${s}`);
      const off = posOf(src, iF, new THREE.Vector3())
        .sub(posOf(src, iH, _v))
        .multiplyScalar(this.legRatio);
      off.x *= this.stride;
      off.z *= this.stride;
      const target = posOf(fk, iH, new THREE.Vector3()).add(off);
      const footQ = quatOf(fk, iF, new THREE.Quaternion());
      this.twoBone(iH, iK, iF, target, 1, fwd);
      // Foot keeps its world orientation from the clip.
      quatOf(fk, iK, _q2);
      (this.bones[iF] as THREE.Bone).quaternion.copy(_q2.invert().multiply(footQ));
      fkInto(this.bones, fk, this.identity, iF, n);
    }
  }

  private updateCoat(dt: number): void {
    const C = HERO_COAT;
    const fk = this.fk;
    this.root.updateWorldMatrix(true, false);
    this.rootWorld.copy(this.root.matrixWorld);
    this.rootWorldInv.copy(this.rootWorld).invert();
    // Figure space to world for the hips' current frame applied to bind-space points.
    const toWorld = _m
      .multiplyMatrices(this.rootWorld, fk.rel[1] as THREE.Matrix4)
      .multiply(this.hipsBindInv);
    const step = Math.min(dt, 1 / 30);
    const floor = this.rootWorld.elements[13] + C.floor;
    for (const rope of this.ropes) {
      const targets = rope.bind.map((b) => b.clone().applyMatrix4(toWorld));
      const anchor = targets[0] as THREE.Vector3;
      if (!rope.ok || (rope.pts[0] as THREE.Vector3).distanceToSquared(anchor) > 1) {
        rope.pts.forEach((p, k) => {
          p.copy(targets[k] as THREE.Vector3);
          (rope.prev[k] as THREE.Vector3).copy(p);
        });
        rope.ok = true;
      }
      if (step > 0) {
        const keep = C.damping ** (step * 60);
        for (let k = 1; k <= COAT_SEGS; k++) {
          const p = rope.pts[k] as THREE.Vector3;
          const q = rope.prev[k] as THREE.Vector3;
          _v.subVectors(p, q).multiplyScalar(keep);
          q.copy(p);
          p.add(_v);
          p.y -= C.gravity * step * step;
          const stiff = 1 - (1 - (C.stiffness[k - 1] as number)) ** (step * 60);
          p.lerp(targets[k] as THREE.Vector3, stiff);
        }
      }
      (rope.pts[0] as THREE.Vector3).copy(anchor);
      for (let it = 0; it < C.iterations; it++) {
        for (let k = 1; k <= COAT_SEGS; k++) {
          const p = rope.pts[k] as THREE.Vector3;
          const prev = rope.pts[k - 1] as THREE.Vector3;
          _v.subVectors(p, prev);
          p.copy(prev).addScaledVector(_v, (rope.len[k - 1] as number) / (_v.length() || 1e-6));
          for (const cap of this.legs) {
            _pa.setFromMatrixPosition(fk.rel[cap.a] as THREE.Matrix4).applyMatrix4(this.rootWorld);
            _pb.setFromMatrixPosition(fk.rel[cap.b] as THREE.Matrix4).applyMatrix4(this.rootWorld);
            _seg.subVectors(_pb, _pa);
            const t = Math.min(
              1,
              Math.max(0, _v2.subVectors(p, _pa).dot(_seg) / Math.max(1e-9, _seg.lengthSq())),
            );
            _v3.copy(_pa).addScaledVector(_seg, t);
            _v2.subVectors(p, _v3);
            const dist = _v2.length();
            if (dist < cap.r && dist > 1e-6) p.copy(_v3).addScaledVector(_v2, cap.r / dist);
          }
          if (p.y < floor) p.y = floor;
          // Tether: the cloth never strays further than this from where the hips would hold it.
          const tgt = targets[k] as THREE.Vector3;
          const lim = C.tether[k - 1] as number;
          const off = _v.subVectors(p, tgt).length();
          if (off > lim) p.copy(tgt).addScaledVector(_v, lim / off);
        }
      }
      // Bones follow the rope.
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
        _q2.setFromUnitVectors(has, want);
        applyWorldDelta(this.bones[bi] as THREE.Bone, fk, bi, _q2);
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
