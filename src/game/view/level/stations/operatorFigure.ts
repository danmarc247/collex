/** One operator on the floor: joints of its own, geometry and material shared with the others. */
import * as THREE from 'three/webgpu';
import { solveArm } from '../../actors/people/arm';
import type { PersonArm } from '../../actors/people/personFile';
import { createSway, swing } from '../../actors/people/sway';
import { lerpAngle } from '../../fx/shared';
import { addContour } from '../../ink/contour';
import { frustumOf } from './frustumOf';
import type { OperatorTemplate } from './operatorModel';
import {
  createOperatorPose,
  OPERATOR_MOTION,
  type OperatorPose,
  operatorPose,
  workShare,
} from './operatorMotion';

/** What an operator needs to know about the frame. */
export interface OperatorScene {
  readonly dt: number;
  readonly player: { readonly x: number; readonly z: number };
  readonly camera: THREE.Camera;
  readonly reducedMotion: boolean;
  /** Lights stand still: reduced motion or *Reduce flashing*. */
  readonly calm?: boolean;
}

/** The types of three leave out the method that `setInterpolation` puts on every track. */
type PlayableTrack = THREE.KeyframeTrack & { createInterpolant(): THREE.Interpolant };

/** Round the whole figure with outstretched arms. */
const BODY = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0.1), 1.2);
/** Height at which the trunk bends, in metres. */
const HIP = 0.9;
const M = OPERATOR_MOTION;

const _euler = new THREE.Euler();
const _turn = new THREE.Quaternion();
const _sphere = new THREE.Sphere();

export class OperatorFigure {
  readonly root = new THREE.Group();
  readonly mesh: THREE.SkinnedMesh;
  readonly bones: readonly THREE.Bone[];
  private readonly byName: ReadonlyMap<string, THREE.Bone>;
  private readonly skeleton: THREE.Skeleton;
  private readonly idle: { bone: THREE.Bone; of: 'position' | 'quaternion'; at: THREE.Interpolant }[] = [];
  private readonly rest: THREE.Vector3[];
  private readonly pose: OperatorPose = createOperatorPose();
  private readonly baseYaw: number;
  private readonly place = new THREE.Vector3();
  private stationYaw = 0;
  private placed = false;
  private noticed = false;
  /** 0: nobody there. 1: work stopped, turned to the player. */
  private attention = 0;
  private headYaw = 0;
  private readonly sway = createSway();
  /** Where the gear hangs, and how the trunk that carries it was turned in the frame before. */
  private readonly hook: THREE.Vector3 | null;
  private trunkYaw = 0;
  private trunkBend = 0;

  constructor(
    private readonly template: OperatorTemplate,
    private readonly phase: number,
    yaw: number,
    material: THREE.Material,
  ) {
    this.baseYaw = yaw;
    this.root.rotation.y = yaw;
    this.root.userData.dynamicMatrix = true;
    const { joints, geometry, idle } = template;
    this.bones = joints.map(({ name }) => {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.userData.dynamicMatrix = true;
      return bone;
    });
    this.rest = joints.map(({ at, parent }, i) => {
      const from = joints[parent]?.at;
      const bone = this.bones[i] as THREE.Bone;
      bone.position.copy(at);
      if (from) bone.position.sub(from);
      (this.bones[parent] ?? this.root).add(bone);
      return bone.position.clone();
    });
    this.byName = new Map(this.bones.map((b) => [b.name, b]));
    this.hook = joints.find((j) => j.name === 'Gear')?.at ?? null;
    const offsets = joints.map(({ at }) => new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    this.skeleton = new THREE.Skeleton([...this.bones], offsets);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(this.skeleton, new THREE.Matrix4());
    mesh.boundingSphere = BODY.clone();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.mesh = mesh;
    addContour(mesh);
    this.root.add(mesh);
    for (const track of idle.tracks) {
      const [name = '', of] = track.name.split('.');
      const bone = this.byName.get(name);
      if (bone && (of === 'position' || of === 'quaternion'))
        this.idle.push({ bone, of, at: (track as PlayableTrack).createInterpolant() });
    }
  }

  /** Stands still when nobody can see it, and picks up at the right moment when it is seen again. */
  update(time: number, scene: OperatorScene, sharedFrustum?: THREE.Frustum): void {
    if (!this.placed) {
      this.placed = true;
      this.root.getWorldPosition(this.place);
      _euler.setFromQuaternion(this.root.parent?.getWorldQuaternion(_turn) ?? _turn.identity(), 'YXZ');
      this.stationYaw = _euler.y;
    }
    const { camera, player, dt, reducedMotion } = scene;
    _sphere.center.set(this.place.x, 0.9, this.place.z);
    _sphere.radius = BODY.radius;
    const frustum = sharedFrustum ?? frustumOf(camera);
    if (!frustum.intersectsSphere(_sphere)) {
      this.mesh.castShadow = false;
      return;
    }
    this.mesh.castShadow = true;

    const dx = player.x - this.place.x;
    const dz = player.z - this.place.z;
    this.noticed = Math.hypot(dx, dz) < (this.noticed ? M.forget : M.notice);
    const soon = Math.min(1, dt * M.turnRate);
    const change = dt / M.change;
    this.attention = Math.min(1, Math.max(0, this.attention + (this.noticed ? change : -change)));
    const calm = this.attention * this.attention * (3 - 2 * this.attention);
    const work = reducedMotion ? 0 : workShare(time, this.phase) * (1 - calm);

    const toPlayer = Math.atan2(dx, dz) - this.stationYaw;
    const body = reducedMotion ? this.baseYaw : this.noticed ? toPlayer : M.workYaw;
    this.root.rotation.y = lerpAngle(this.root.rotation.y, body, soon);
    const side = this.noticed ? lerpAngle(0, toPlayer - this.root.rotation.y, 1) : 0;
    this.headYaw += (Math.max(-M.headTurn, Math.min(M.headTurn, side)) - this.headYaw) * soon;

    if (reducedMotion) this.stand();
    else this.play(time + this.phase, work);
    const head = this.byName.get('Head');
    head?.quaternion.premultiply(_turn.setFromEuler(_euler.set(0, this.headYaw, 0)));
    if (!reducedMotion) this.trail(dt, work);
  }

  /** Hoses and straps follow the trunk a little late. */
  private trail(dt: number, work: number): void {
    const { hook, sway } = this;
    if (!hook || dt <= 0) return;
    const yaw = this.root.rotation.y + this.pose.twist * work;
    const bend = this.pose.bend * work;
    const turning = lerpAngle(0, yaw - this.trunkYaw, 1) / dt;
    const bending = (bend - this.trunkBend) / dt;
    this.trunkYaw = yaw;
    this.trunkBend = bend;
    swing(sway, turning * hook.z, bending * (hook.y - HIP) - turning * hook.x, dt);
    this.byName.get('Gear')?.quaternion.setFromEuler(_euler.set(sway.back, 0, sway.side));
  }

  /** The idle loop with `work` (0 to 1) of the work on top. */
  play(time: number, work: number): void {
    this.stand();
    this.playIdle(time);
    this.playWork(time, work);
  }

  /** The still pose of the model. */
  stand(): void {
    for (let i = 0; i < this.bones.length; i++) {
      this.bones[i]?.position.copy(this.rest[i] as THREE.Vector3);
      this.bones[i]?.quaternion.identity();
    }
  }

  private playIdle(time: number): void {
    const t = time % this.template.idle.duration;
    for (const { bone, of, at } of this.idle) bone[of].fromArray(at.evaluate(t) as unknown as number[]);
  }

  private playWork(time: number, share: number): void {
    if (share <= 0) return;
    const { left, right } = this.template.arms;
    const p = operatorPose(this.template.task, time, this.pose);
    this.lean('Spine', p.bend * 0.6, p.twist * 0.5, share);
    this.lean('Chest', p.bend * 0.4, p.twist * 0.5, share);
    this.lean('Head', p.nod, p.look, share);
    this.reach('Arm_L', 'ForeArm_L', left, p.left, share);
    this.reach('Arm_R', 'ForeArm_R', right, p.right, share);
  }

  private lean(name: string, x: number, y: number, share: number): void {
    this.byName.get(name)?.quaternion.multiply(_turn.setFromEuler(_euler.set(x * share, y * share, 0)));
  }

  private reach(
    upper: string,
    lower: string,
    arm: PersonArm,
    shift: Readonly<{ x: number; y: number; z: number }>,
    share: number,
  ): void {
    const [a, b] = [this.byName.get(upper), this.byName.get(lower)];
    if (!a || !b) return;
    solveArm(arm, shift, _armUpper, _armLower);
    a.quaternion.slerp(_armUpper, share);
    b.quaternion.slerp(_armLower, share);
  }

  /** The geometry belongs to the template, the material to the caller. */
  dispose(): void {
    this.root.removeFromParent();
    this.skeleton.dispose();
  }
}

const _armUpper = new THREE.Quaternion();
const _armLower = new THREE.Quaternion();
