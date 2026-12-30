/** One minor enemy without a world: its real clips, driven as actorSync.ts does, with the stance on top. */
import * as THREE from 'three/webgpu';
import { figureScale } from '../../../src/game/view/actors/actorState';
import { animateDeath, animateEnemy, type EnemyAnimInput } from '../../../src/game/view/actors/animate';
import { LEAN_GAIT } from '../../../src/game/view/actors/gait';
import { Stance } from '../../../src/game/view/actors/stance';
import { deathSigns, fallSteps } from '../../../src/game/view/actors/stance/signs';
import type { StanceRole } from '../../../src/game/view/actors/stance/table';
import { type Tempo, tempoOf } from '../../../src/game/view/actors/stance/tempo';
import { KIND_SIZE } from '../../../src/sim/enemies/speciesBody';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import type { EnemyAnim } from '../../../src/sim/world/traits';
import { leanRig } from './leanRigs';

const DEG = 180 / Math.PI;
export const ROLES: readonly StanceRole[] = ['standin', 'runner', 'enforcer', 'heretic'];

export async function puppet(
  role: StanceRole,
  how: {
    calm?: boolean;
    seed?: number;
    heavy?: 1 | -1;
    stance?: boolean;
    tempo?: Tempo;
    /** The body it wears. */
    kit?: string;
    over?: () => void;
  } = {},
) {
  const rig = await leanRig(role);
  const seed = how.seed ?? 0.3;
  const height = 1.7 * KIND_SIZE[role];
  rig.root.scale.setScalar(figureScale(role, KIND_SIZE[role]));
  const stance = new Stance(
    rig,
    role,
    seed,
    how.heavy ?? -1,
    () => how.calm ?? false,
    how.tempo ?? (how.kit ? tempoOf(how.kit) : undefined),
    how.kit,
  );
  stance.unit = rig.root.scale.y;
  if (how.stance !== false)
    rig.afterUpdate = (dt) => {
      stance.update(dt, rig.speedNow);
      how.over?.();
      stance.seal();
    };
  const mem = { asleepClip: 'Idle_B', wasAsleep: false, wakeT0: -1 };
  const s: EnemyAnimInput = {
    kind: role,
    state: 'chase',
    steps: 0,
    awake: true,
    speed: 0,
    attack: 0,
    windup: 0,
    staggerSteps: 20,
    seed,
    figureHeight: height,
    time: 0,
    gait: LEAN_GAIT,
  };
  let facing = 0;
  let gaze = 0;
  const bone = (name: string) => {
    const b = rig.bones.find((o) => o.name.toLowerCase().replaceAll('.', '') === name);
    if (!b) throw new Error(`no bone ${name}`);
    return b;
  };
  /** In metres, the figure at the origin and looking along z. */
  const at = (name: string) => bone(name).getWorldPosition(new THREE.Vector3());
  /** Ahead, up and to the left of a bone that stood upright in the T-pose. */
  const frontOf = (name: string) => {
    const i = rig.bones.indexOf(bone(name));
    const inverse = rig.mesh.skeleton.boneInverses[i] as THREE.Matrix4;
    const turn = bone(name)
      .getWorldQuaternion(new THREE.Quaternion())
      .multiply(new THREE.Quaternion().setFromRotationMatrix(inverse));
    return new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
  };
  const angle = (a: string, b: string, c: string) =>
    at(a)
      .sub(at(b))
      .angleTo(at(c).sub(at(b))) * DEG;
  return {
    rig,
    stance,
    height,
    stats: ENEMY_STATS[role],
    at,
    bone,
    step(dt = 1 / 60) {
      s.time += dt;
      rig.speedNow = animateEnemy(rig, s, mem);
      stance.follow(s, facing, gaze);
      rig.update(dt, rig.speedNow);
      rig.root.updateMatrixWorld(true);
    },
    /** Plays `count` steps of a state from its beginning. */
    play(state: EnemyAnim, count: number, more: Partial<EnemyAnimInput> = {}, each?: (i: number) => void) {
      Object.assign(s, { speed: 0, awake: true, attack: 0 }, more, { state });
      for (let i = 0; i < count; i++) {
        s.steps = (more.steps ?? 0) + i;
        this.step();
        each?.(i);
      }
      return this;
    },
    die(count: number, each?: (i: number) => void) {
      for (let i = 0; i < count; i++) {
        animateDeath(rig, how.stance === false ? i : fallSteps(i), seed);
        stance.follow(deathSigns(i), facing, 0);
        rig.speedNow = 1;
        rig.update(1 / 60, 1);
        rig.root.updateMatrixWorld(true);
        each?.(i);
      }
      return this;
    },
    look(at: number, turned = facing) {
      gaze = at;
      facing = turned;
      return this;
    },
    /** Degrees by which the line from the hips to the neck leans ahead. */
    lean() {
      const line = at('head').sub(at('hips'));
      return Math.atan2(line.z, line.y) * DEG;
    },
    /** Degrees away from a straight leg. */
    knee: (side: 'l' | 'r') => 180 - angle(`upperleg${side}`, `lowerleg${side}`, `foot${side}`),
    elbow: (side: 'l' | 'r') => {
      const hand = at(`lowerarm${side}`).add(reach(side));
      return (
        180 -
        at(`upperarm${side}`)
          .sub(at(`lowerarm${side}`))
          .angleTo(hand.sub(at(`lowerarm${side}`))) *
          DEG
      );
    },
    hand,
    /** Degrees the face points to the left, and down. */
    face() {
      const f = frontOf('head');
      return { yaw: Math.atan2(f.x, f.z) * DEG, down: -Math.asin(f.y) * DEG };
    },
    chestYaw() {
      const f = frontOf('chest');
      return Math.atan2(f.x, f.z) * DEG;
    },
    shoulders: () => at('upperarml').y - at('upperarmr').y,
    /** All turns and the place of the hips, for exact comparison. */
    state: () => [...rig.bones.flatMap((b) => b.quaternion.toArray()), ...bone('hips').position.toArray()],
    /** Tip of a boot. */
    toe(side: 'l' | 'r') {
      const i = rig.bones.indexOf(bone(`foot${side}`));
      const m = bone(`foot${side}`)
        .matrixWorld.clone()
        .multiply(rig.mesh.skeleton.boneInverses[i] as THREE.Matrix4);
      return new THREE.Vector3(side === 'l' ? 0.115 : -0.115, 0, 0.166).applyMatrix4(m);
    },
    /** Lowest point of both boots over the floor. */
    soles() {
      return Math.min(
        ...(['l', 'r'] as const).flatMap((k) => {
          const i = rig.bones.indexOf(bone(`foot${k}`));
          const m = bone(`foot${k}`)
            .matrixWorld.clone()
            .multiply(rig.mesh.skeleton.boneInverses[i] as THREE.Matrix4);
          const x = k === 'l' ? 0.115 : -0.115;
          return [-0.089, 0.166].map((z) => new THREE.Vector3(x, 0, z).applyMatrix4(m).y);
        }),
      );
    },
  };
  /** From the elbow to the palm. */
  function reach(side: 'l' | 'r') {
    const i = rig.bones.indexOf(bone(`lowerarm${side}`));
    const m = bone(`lowerarm${side}`)
      .matrixWorld.clone()
      .multiply(rig.mesh.skeleton.boneInverses[i] as THREE.Matrix4);
    const x = side === 'l' ? 0.93 : -0.93;
    return new THREE.Vector3(x, 1.7, 0).applyMatrix4(m).sub(at(`lowerarm${side}`));
  }
  function hand(side: 'l' | 'r') {
    return at(`lowerarm${side}`).add(reach(side));
  }
}
