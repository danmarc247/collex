import * as THREE from 'three/webgpu';
import { COAT_SEGS, coatJoints, createLegCapsule, type LegCapsule, type Rope } from './heroCoat';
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
export type SourceBone = (typeof HERO_BONES)[number];
export type HeroBoneName =
  SourceBone | `coat${'l' | 'r'}${Extract<keyof typeof HERO_COAT.joints, `${number}`>}`;

export const SIDES = ['l', 'r'] as const;

export interface Fk {
  /** Matrix of each bone relative to the figure root (metres for the hero, units for KayKit). */
  rel: THREE.Matrix4[];
  parent: number[];
}

export abstract class HeroBinding {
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
  motion: ((dt: number) => void) | null = null; // lays its own pose over the clip's: heroMotion/
  protected stride = 1;

  protected readonly index = new Map<string, number>();
  protected readonly chest = HERO_BONES.indexOf('chest');
  protected readonly head = HERO_BONES.indexOf('head');
  protected readonly handslotl = HERO_BONES.indexOf('handslotl');
  protected readonly handslotr = HERO_BONES.indexOf('handslotr');
  protected readonly upperarmL = HERO_BONES.indexOf('upperarml');
  protected readonly upperarmR = HERO_BONES.indexOf('upperarmr');
  protected readonly lowerarmL = HERO_BONES.indexOf('lowerarml');
  protected readonly lowerarmR = HERO_BONES.indexOf('lowerarmr');
  protected readonly handL = HERO_BONES.indexOf('handl');
  protected readonly handR = HERO_BONES.indexOf('handr');
  protected readonly upperlegL = HERO_BONES.indexOf('upperlegl');
  protected readonly upperlegR = HERO_BONES.indexOf('upperlegr');
  protected readonly lowerlegL = HERO_BONES.indexOf('lowerlegl');
  protected readonly lowerlegR = HERO_BONES.indexOf('lowerlegr');
  protected readonly footL = HERO_BONES.indexOf('footl');
  protected readonly footR = HERO_BONES.indexOf('footr');
  protected readonly toesL = HERO_BONES.indexOf('toesl');
  protected readonly toesR = HERO_BONES.indexOf('toesr');
  protected readonly src: THREE.Object3D[] = [];
  protected readonly srcFk: Fk;
  protected readonly fk: Fk;
  protected readonly srcBase = new THREE.Matrix4();
  protected readonly rigQ = new THREE.Quaternion();
  protected readonly identity = new THREE.Matrix4();
  /** KayKit model units to hero metres, for pelvis travel and foot lift. */
  protected readonly kxz: number;
  protected readonly kHipsY: number;
  /** Hero leg length over source leg length (hip joint to ankle along the bones). */
  protected readonly legRatio: number;
  protected readonly srcRest: { ankle: number; toe: number; hips: number };
  /** Helmet centre in the head bone's frame. */
  protected readonly helmet = new THREE.Vector3();
  protected readonly rest: { ankle: number; toe: number };
  protected readonly ropes: Rope[] = [];
  protected readonly hipsBindInv = new THREE.Matrix4();
  protected readonly rootWorld = new THREE.Matrix4();
  protected readonly rootWorldInv = new THREE.Matrix4();
  protected readonly legs: LegCapsule[] = [];
  /** Sole points in their bone's frame: heel under the ankle, toe tip past the toes joint. */
  protected readonly heel = new THREE.Vector3();
  protected readonly tip = new THREE.Vector3();

  constructor(source: THREE.SkinnedMesh) {
    const _m = new THREE.Matrix4();
    const _v = new THREE.Vector3();
    const _s = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    const srcSkel = source.skeleton;
    const byName = new Map<string, number>();
    for (let i = 0; i < srcSkel.bones.length; i++) byName.set((srcSkel.bones[i] as THREE.Bone).name, i);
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
      const p = new THREE.Vector3(),
        q = new THREE.Quaternion();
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
    const at = (a: THREE.Vector3[], i: number) => a[i] as THREE.Vector3;
    const chainChild = (child: string, len: number) => {
      const c = idx(child),
        p = srcParent[c] as number;
      const dir = at(srcRestP, c).clone().sub(at(srcRestP, p)).normalize();
      restP[c] = at(restP, p).clone().addScaledVector(dir, len);
    };
    restP[0] = new THREE.Vector3(0, 0, 0);
    restP[1] = new THREE.Vector3(0, B.hipsY, 0);
    chainChild('spine', B.spine);
    chainChild('chest', B.chest);
    chainChild('head', B.neck);
    for (const s of SIDES) {
      const x = s === 'l' ? 1 : -1;
      restP[idx(`upperarm${s}`)] = at(restP, this.chest)
        .clone()
        .add(new THREE.Vector3(x * B.shoulder[0], B.shoulder[1], 0));
      chainChild(`lowerarm${s}`, B.upperArm);
      chainChild(`wrist${s}`, B.foreArm);
      chainChild(`hand${s}`, B.wrist);
      const h = idx(`hand${s}`),
        sl = idx(`handslot${s}`);
      restP[sl] = at(restP, h)
        .clone()
        .add(at(srcRestP, sl).clone().sub(at(srcRestP, h)).multiplyScalar(B.slotScale));
      restP[idx(`upperleg${s}`)] = at(restP, 1)
        .clone()
        .add(new THREE.Vector3(x * B.hip[0], B.hip[1], 0));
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
        bone.position.copy(wp).sub(at(this.bind, parent)).applyQuaternion(pq);
        bone.quaternion.copy(pq.multiply(wq));
        (this.bones[parent] as THREE.Bone).add(bone);
      }
      this.index.set(name, this.bones.length);
      this.bones.push(bone);
      this.bind.push(wp.clone());
      return this.bones.length - 1;
    };
    for (let i = 0; i < HERO_BONES.length; i++)
      addBone(HERO_BONES[i] as string, srcParent[i] as number, at(restP, i), restQ[i] as THREE.Quaternion);
    const parents = [...srcParent];

    // Coat-tail chains: children of the hips, hanging from the back of the waist.
    const hipsI = 1;
    this.hipsBindInv.compose(at(restP, hipsI), restQ[hipsI] as THREE.Quaternion, _s.set(1, 1, 1)).invert();
    const C = HERO_COAT;
    for (const s of SIDES) {
      const pts = coatJoints(s),
        first = this.bones.length,
        len: number[] = [];
      let parent = hipsI;
      for (let k = 0; k < COAT_SEGS; k++) {
        const a = at(pts, k),
          b = at(pts, k + 1);
        const wq = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
        restQ.push(wq);
        parents.push(parent);
        parent = addBone(`coat${s}${k}`, parent, a, wq);
        len.push(a.distanceTo(b));
      }
      this.ropes.push({
        bind: pts,
        targets: pts.map(() => new THREE.Vector3()),
        pts: pts.map((p) => p.clone()),
        prev: pts.map((p) => p.clone()),
        len,
        first,
        ok: false,
      });
    }
    this.fk = { rel: this.bones.map(() => new THREE.Matrix4()), parent: parents };
    this.slotR = this.bones[this.handslotr] as THREE.Bone;
    this.slotL = this.bones[this.handslotl] as THREE.Bone;
    this.legs.push(
      createLegCapsule(this.upperlegL, this.lowerlegL, C.thighR),
      createLegCapsule(this.lowerlegL, this.footL, C.shinR),
      createLegCapsule(this.upperlegR, this.lowerlegR, C.thighR),
      createLegCapsule(this.lowerlegR, this.footR, C.shinR),
    );

    // Unit conversion and rest heights for the ground solve.
    this.kxz =
      (at(restP, this.upperlegL).y - at(restP, this.footL).y) /
      (at(srcRestP, this.upperlegL).y - at(srcRestP, this.footL).y);
    this.kHipsY = B.hipsY / at(srcRestP, hipsI).y;
    const chainLen = (P: THREE.Vector3[]) =>
      at(P, this.upperlegL).distanceTo(at(P, this.lowerlegL)) +
      at(P, this.lowerlegL).distanceTo(at(P, this.footL));
    this.legRatio = chainLen(restP) / chainLen(srcRestP);
    this.srcRest = {
      ankle: at(srcRestP, this.footL).y,
      toe: at(srcRestP, this.toesL).y,
      hips: at(srcRestP, hipsI).y,
    };
    const invQ = (i: number) => (restQ[i] as THREE.Quaternion).clone().invert();
    this.helmet.set(B.helmet[0], B.helmet[1], B.helmet[2]).applyQuaternion(invQ(this.head));
    const ankle = at(restP, this.footL);
    const toes = at(restP, this.toesL);
    this.rest = { ankle: ankle.y, toe: toes.y };
    this.heel
      .set(ankle.x, B.sole, ankle.z - B.heel)
      .sub(ankle)
      .applyQuaternion(invQ(this.footL));
    this.tip
      .set(toes.x, B.sole, toes.z + B.toeTip)
      .sub(toes)
      .applyQuaternion(invQ(this.toesL));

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
}
