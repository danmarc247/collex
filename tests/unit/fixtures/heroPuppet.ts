/** K-04 without a world: real clips, real skeleton, and the movement rules of the simulation in a few lines. */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';
import { figureScale } from '../../../src/game/view/actors/actorState';
import { animatePlayer, type PlayerAnimInput } from '../../../src/game/view/actors/animate';
import { CharacterRig } from '../../../src/game/view/actors/character';
import { type HeroBoneName, HeroSkeleton } from '../../../src/game/view/actors/hero-rig';
import { HeroLean } from '../../../src/game/view/actors/heroLean';
import { HeroMotion } from '../../../src/game/view/actors/heroMotion';
import { prepareRig, type RigTemplate } from '../../../src/game/view/actors/rig';
import { WEAPON_GRIP } from '../../../src/game/view/actors/weapons';
import type { WeaponClass } from '../../../src/sim/items';
import { dodgeStepDistance, stepVelocityRamp } from '../../../src/sim/systems/heroLocomotion';
import { attackPhaseSteps } from '../../../src/sim/systems/sheetNumbers';
import { DODGE, PLAYER, WEAPONS } from '../../../src/sim/tuning';

const STEP = 1 / 60;
const read = async (name: string) =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(new Uint8Array(await readFile(`public/assets/characters/${name}.glb`)).buffer, '');

let template: Promise<RigTemplate> | null = null;

/** What the player holds down in a step. */
export interface Hold {
  readonly x?: number;
  readonly z?: number;
  readonly attack?: boolean;
  readonly dodge?: boolean;
}

export async function heroPuppet(
  weapon: WeaponClass = 'halberd',
  how: { calm?: boolean; clip?: boolean; attackSpeed?: number } = {},
) {
  template ??= Promise.all([read('rig_medium'), read('anim_medium')]).then(([{ scene }, { animations }]) =>
    prepareRig({ scene, clips: animations, height: 2.17 } as never, 'auditor'),
  );
  const rig = new CharacterRig(await template);
  rig.root.scale.setScalar(figureScale('auditor', 1));
  const hero = new HeroSkeleton(rig.mesh);
  hero.root.scale.setScalar(1 / rig.root.scale.x);
  rig.lean.add(hero.root);
  const grip = WEAPON_GRIP[weapon];
  hero.grip = grip ? { axis: new THREE.Vector3(...grip.axis), dist: grip.dist } : null;
  rig.afterUpdate = (dt) => {
    hero.strideTarget = rig.stride;
    hero.update(dt, rig.plantFeet);
  };
  const lean = new HeroLean();
  const motion = new HeroMotion(hero, () => how.calm ?? false);
  hero.motion = how.clip ? null : motion.write;
  const pos = { x: 0, z: 0 };
  let vel = { vx: 0, vz: 0 };
  let facing = 0;
  let attackAngle = 0;
  let dodge = { x: 0, z: 1 };
  let window = 0;
  const [windup, active, recover] = (['windup', 'active', 'recover'] as const).map((phase) =>
    WEAPONS[weapon][phase].map((n) => attackPhaseSteps(n, how.attackSpeed ?? 0)),
  ) as [number[], number[], number[]];
  const of = (steps: number[], k: number) => steps[k] as number;
  const s: PlayerAnimInput = {
    state: 'idle',
    steps: 0,
    weapon,
    unarmed: false,
    combo: 0,
    attackSteps: 0,
    speed: 0,
    facing: 0,
    moveAngle: 0,
    dodgeAngle: Number.NaN,
    seed: 0.3,
    figureHeight: 1.7,
  };
  const enter = (state: PlayerAnimInput['state']) => {
    s.state = state;
    s.steps = 0;
  };
  const self = {
    rig,
    hero,
    motion,
    signs: s,
    /** Steps of the three phases of a blow. */
    phases: (k: number) => [of(windup, k), of(active, k), of(recover, k)] as const,
    pos,
    /** One step of the simulation and one frame of the view. */
    step(hold: Hold = {}) {
      const { x = 0, z = 0 } = hold;
      s.steps++;
      window--;
      const k = s.combo as 0 | 1 | 2;
      if (s.state === 'dodge' && s.steps >= DODGE.steps) enter('idle');
      if (s.state === 'attack' && s.steps >= s.attackSteps) {
        enter('idle');
        window = PLAYER.comboWindow;
      }
      if (s.state === 'hit' && s.steps >= PLAYER.hitStateSteps) enter('idle');
      const free = s.state === 'idle' || s.state === 'move';
      const cancels = s.state === 'attack' && s.steps >= of(windup, k) + of(active, k);
      if (hold.dodge && (free || cancels)) {
        const l = Math.hypot(x, z);
        dodge = l ? { x: x / l, z: z / l } : { x: Math.sin(facing), z: Math.cos(facing) };
        facing = s.dodgeAngle = Math.atan2(dodge.x, dodge.z);
        enter('dodge');
      } else if (hold.attack && free) {
        s.combo = window > 0 ? (s.combo + 1) % 3 : 0;
        const c = s.combo as 0 | 1 | 2;
        s.attackSteps = of(windup, c) + of(active, c) + of(recover, c);
        attackAngle = facing;
        enter('attack');
      }
      if (s.state === 'dodge') {
        const d = dodgeStepDistance(s.steps, 1);
        vel = { vx: (dodge.x * d) / STEP, vz: (dodge.z * d) / STEP };
      } else {
        const c = s.combo as 0 | 1 | 2;
        const factor =
          s.state === 'attack'
            ? s.steps >= of(windup, c) + of(active, c)
              ? PLAYER.recoverMoveFactor
              : PLAYER.attackMoveFactor
            : s.state === 'hit'
              ? 0.3
              : 1;
        vel = stepVelocityRamp(vel.vx, vel.vz, x, z, PLAYER.speed * factor);
      }
      pos.x += vel.vx * STEP;
      pos.z += vel.vz * STEP;
      s.speed = Math.hypot(vel.vx, vel.vz);
      const aim = s.state === 'attack' ? attackAngle : s.speed > 0.2 ? Math.atan2(vel.vx, vel.vz) : facing;
      const off = Math.atan2(Math.sin(aim - facing), Math.cos(aim - facing));
      if (s.state !== 'dodge') {
        const most = PLAYER.turnRate * STEP;
        facing += Math.min(most, Math.max(-most, off));
      }
      if (s.state === 'idle' || s.state === 'move') {
        const next = s.speed > 0.2 ? 'move' : 'idle';
        if (next !== s.state) enter(next);
      }
      s.facing = facing;
      s.moveAngle = Math.atan2(vel.vx, vel.vz);
      rig.root.position.set(pos.x, 0, pos.z);
      rig.root.rotation.y = facing;
      animatePlayer(rig, s);
      motion.read({ ...s, ...pos, ...vel });
      if (how.calm) lean.rest();
      else lean.follow(vel.vx, vel.vz, facing, STEP, s.state === 'dodge' || s.state === 'dead');
      rig.lean.rotation.x = lean.pitch;
      rig.lean.rotation.z = lean.roll;
      rig.update(STEP);
      rig.root.updateMatrixWorld(true);
      return self;
    },
    /** Holds the same keys for `count` steps. */
    hold(keys: Hold, count: number, each?: (i: number) => void) {
      for (let i = 0; i < count; i++) {
        self.step(keys);
        each?.(i);
      }
      return self;
    },
    enter(state: PlayerAnimInput['state']) {
      enter(state);
      s.steps = -1;
      return self;
    },
    /** Way a part of the body faces, that looked ahead in the drawing pose. */
    frontOf(name: HeroBoneName) {
      const i = hero.i(name);
      const turn = new THREE.Matrix4().multiplyMatrices(
        (hero.bones[i] as THREE.Bone).matrixWorld,
        hero.skeleton.boneInverses[i] as THREE.Matrix4,
      );
      return new THREE.Vector3(0, 0, 1).transformDirection(turn);
    },
    at: (name: HeroBoneName) =>
      (hero.bones[hero.i(name)] as THREE.Bone).getWorldPosition(new THREE.Vector3()),
    /** A point of the weapon in the world: metres along its shaft from the hand. */
    weapon: (along: number) =>
      new THREE.Vector3(...(grip?.axis ?? [0, 1, 0]))
        .multiplyScalar(along)
        .applyMatrix4(hero.slotR.matrixWorld),
  };
  self.step();
  return self;
}
