/** Writes the weight of a boss on its bones: turns on top of the clip, and legs solved between pelvis and floor. */
import * as THREE from 'three/webgpu';
import type { BossFooting } from './footing';
import { AT, type Field, type Pose } from './pose';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const RAD = Math.PI / 180;
/** A knee never locks. */
const REACH = 0.994;
/** The foot is one piece with the shin: length from the ankle to the tip and to the heel, as shares of the leg. */
const SOLE = { toe: 0.15, heel: 0.05 } as const;

const TURNS: readonly (readonly [string, Field, 1 | -1])[] = [
  ['Hips', 'hipsP', 1],
  ['Spine', 'spineP', 1],
  ['Chest', 'chestP', 1],
  ['Head', 'headP', 1],
];
const ARMS = [
  ['Arm_R', 'rightP', 'rightRise', -1],
  ['Arm_L', 'leftP', 'leftRise', 1],
] as const;
const ELBOWS = [
  ['ForeArm_R', 'rightElbow'],
  ['ForeArm_L', 'leftElbow'],
] as const;

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = Q();
const _thigh = Q();
const _shin = Q();
const _m = new THREE.Matrix4();
const _in = new THREE.Matrix4();
const _hip = V();
const _goal = V();
const _line = V();
const _pole = V();
const _x = V();
const _y = V();
const _z = V();
const _knee = V();
const _sole = V();
const _scale = V();

interface Leg {
  readonly upper: THREE.Object3D;
  readonly lower: THREE.Object3D;
  readonly thigh: number;
  readonly shin: number;
}

export class BossSkeleton {
  /** Length of a leg in the units of the bones. */
  readonly leg: number;
  private readonly bones = new Map<string, THREE.Object3D>();
  private readonly hips: THREE.Object3D;
  private readonly space: THREE.Object3D;
  private readonly legs: readonly [Leg, Leg];
  /** What the clip wrote. The mixer leaves a bone alone while its clip stands still, so it gets it back. */
  private readonly clip: { readonly bone: THREE.Object3D; readonly q: THREE.Quaternion }[] = [];
  private readonly clipHips = V();
  private written = false;

  static of(model: THREE.Object3D): BossSkeleton | null {
    const all = ['Hips', 'Spine', 'Chest', 'Head', 'UpLeg_L', 'Leg_L', 'UpLeg_R', 'Leg_R'];
    return all.every((n) => model.getObjectByName(n)) ? new BossSkeleton(model) : null;
  }

  private constructor(model: THREE.Object3D) {
    const bone = (name: string) => {
      const b = model.getObjectByName(name);
      if (b && !this.bones.has(name)) {
        this.bones.set(name, b);
        this.clip.push({ bone: b, q: b.quaternion.clone() });
      }
      return b as THREE.Object3D;
    };
    for (const [name] of [...TURNS, ...ARMS, ...ELBOWS]) bone(name);
    this.hips = bone('Hips');
    this.space = this.hips.parent as THREE.Object3D;
    const leg = (side: 'L' | 'R'): Leg => {
      const [upper, lower] = [bone(`UpLeg_${side}`), bone(`Leg_${side}`)];
      const thigh = lower.position.length();
      return { upper, lower, thigh, shin: this.hips.position.y + upper.position.y - thigh };
    };
    this.legs = [leg('L'), leg('R')];
    this.leg = this.legs[0].thigh + this.legs[0].shin;
  }

  /** Metres per unit of the bones. */
  unit(): number {
    this.space.updateWorldMatrix(true, false);
    return _scale.setFromMatrixScale(this.space.matrixWorld).y;
  }

  /** Gives the bones back to the clips. Before each update of the mixer. */
  restore(): void {
    if (!this.written) return;
    for (const { bone, q } of this.clip) bone.quaternion.copy(q);
    this.hips.position.copy(this.clipHips);
    this.written = false;
  }

  /** `share`: weight against the clip, 0 to 1. */
  write(p: Pose, footing: BossFooting, share: number): void {
    for (const { bone, q } of this.clip) q.copy(bone.quaternion);
    this.clipHips.copy(this.hips.position);
    this.written = true;
    const { hips, leg } = this;
    hips.position.x += (p[AT.aside] as number) * leg;
    hips.position.y -= (p[AT.sink] as number) * leg;
    hips.position.z += (p[AT.ahead] as number) * leg;
    for (const [name, field] of TURNS) {
      const at = AT[field];
      this.turn(name, p[at] as number, p[at + 1] as number, p[at + 2] as number);
    }
    for (const [name, pitch, rise, side] of ARMS)
      this.turn(name, p[AT[pitch]] as number, 0, (p[AT[rise]] as number) * side);
    for (const [name, field] of ELBOWS) this.turn(name, p[AT[field]] as number, 0, 0);

    _in.copy(this.space.matrixWorld).invert();
    this.reach(footing);
    for (const i of [0, 1] as const) this.bend(i, footing);
    if (share >= 1) return;
    for (const { bone, q } of this.clip) bone.quaternion.copy(_q.copy(q).slerp(bone.quaternion, share));
    hips.position.lerpVectors(this.clipHips, _goal.copy(hips.position), share);
  }

  private turn(name: string, pitch: number, yaw: number, roll: number): void {
    this.bones.get(name)?.quaternion.premultiply(_q.setFromEuler(_e.set(pitch * RAD, yaw * RAD, roll * RAD)));
  }

  /** Middle of the sole in the space of the bones. */
  private sole(i: 0 | 1, footing: BossFooting): THREE.Vector3 {
    const f = footing.feet[i];
    return _goal.set(f.x - footing.runsX, f.up, f.z - footing.runsZ).applyMatrix4(_in);
  }

  private joint(i: 0 | 1): THREE.Vector3 {
    return _hip
      .copy(this.legs[i].upper.position)
      .applyQuaternion(this.hips.quaternion)
      .add(this.hips.position);
  }

  /** Lowers the pelvis until every foot that carries is in reach. */
  private reach(footing: BossFooting): void {
    for (const i of [0, 1] as const) {
      if (footing.feet[i].swings) continue;
      const { thigh, shin } = this.legs[i];
      const goal = this.sole(i, footing);
      const hip = this.joint(i);
      const far = Math.min((hip.x - goal.x) ** 2 + (hip.z - goal.z) ** 2, ((thigh + shin) * 0.8) ** 2);
      const most = goal.y + Math.sqrt(((thigh + shin) * REACH) ** 2 - far);
      if (hip.y > most) this.hips.position.y -= hip.y - most;
    }
  }

  private bend(i: 0 | 1, footing: BossFooting): void {
    const { upper, lower, thigh, shin } = this.legs[i];
    const hip = this.joint(i);
    const goal = this.sole(i, footing);
    _sole.copy(goal);
    // The knee points where the foot does.
    const f = footing.feet[i];
    _pole.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)).transformDirection(_in);
    for (let n = 0; n < 4; n++) {
      _line.subVectors(goal, hip);
      const reach = THREE.MathUtils.clamp(
        _line.length(),
        Math.abs(thigh - shin) + 0.05,
        (thigh + shin) * REACH,
      );
      _line.normalize();
      _z.copy(_pole).addScaledVector(_line, -_pole.dot(_line)).normalize();
      const cos = THREE.MathUtils.clamp(
        (thigh * thigh + reach * reach - shin * shin) / (2 * thigh * reach),
        -1,
        1,
      );
      _x.crossVectors(_z, _line).normalize();
      _y.copy(_line)
        .multiplyScalar(cos)
        .addScaledVector(_z, Math.sqrt(1 - cos * cos));
      _knee.copy(hip).addScaledVector(_y, thigh);
      this.aim(_thigh, _y);
      _y.copy(_line).multiplyScalar(reach).add(hip).sub(_knee).normalize();
      this.aim(_shin, _y);
      // Foot and shin are one piece: tipped, it stands on its tip or its heel, and the ankle is higher.
      const tips = -_y.dot(_pole);
      // What touches the floor stays, so the ankle goes a little ahead over the tip and back over the heel.
      const [arm, ahead] = tips > 0 ? [SOLE.toe, 1] : [SOLE.heel, -1];
      const over = 1 - Math.sqrt(Math.max(0, 1 - tips * tips));
      goal.copy(_sole).addScaledVector(_pole, (thigh + shin) * arm * ahead * over);
      goal.y += (thigh + shin) * arm * Math.abs(tips);
    }
    upper.quaternion.copy(this.hips.quaternion).invert().multiply(_thigh);
    lower.quaternion.copy(_thigh).invert().multiply(_shin);
  }

  /** The turn of a bone that hangs along `down` and bends about `_x`. */
  private aim(out: THREE.Quaternion, down: THREE.Vector3): void {
    _knee2.copy(down).negate();
    out.setFromRotationMatrix(_m.makeBasis(_x, _knee2, _front.crossVectors(_x, _knee2)));
  }
}
const _knee2 = V();
const _front = V();
