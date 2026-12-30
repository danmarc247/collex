import * as THREE from 'three/webgpu';
import { dropDrawn } from '../../../engine/forgetDrawn';
import type { ObservedEnemy } from '../../../sim/observations';
import { isContour } from '../ink/contour';
import { mergeBossOutline } from '../wallVisibility/bossOutline';
import { type BossModelSpec, type BossModelTemplate, cloneBossModel } from './bossModels';
import { BOSS_MOTION, BossMotion, type BossSigns } from './bossMotion';
import { BossWeight } from './bossWeight';
import type { CharacterRig } from './character';

/** Height of the hip joints as a share of the figure (scripts/rig-actors.mjs). */
const LEG_SHARE = 0.47;

type OwnState = Readonly<Pick<BossSigns, 'state' | 'steps' | 'speed' | 'attack' | 'windup'>>;

/** Turns the live state of a boss into steps since its last blow and its last phase change. */
export class BossWatch {
  private struckAt = -1;
  private overAt = -1;
  private shiftAt = -1;
  private protection: number = BOSS_MOTION.shiftSteps;
  private invuln = 0;
  private readonly castBuf: { progress: number; struck: number; over?: number } = {
    progress: 0,
    struck: -1,
  };
  private readonly signs: BossSigns = {
    state: 'idle',
    steps: 0,
    speed: 0,
    attack: 0,
    windup: 0,
    shifted: -1,
    protection: BOSS_MOTION.shiftSteps,
    cast: null,
    dead: -1,
  };

  /** Once per frame; `now` is the simulation time in steps. Returned object is reused across frames. */
  read(boss: ObservedEnemy, own: OwnState, now: number): BossSigns {
    const invuln = boss.invulnerable;
    if (invuln > this.invuln) {
      this.shiftAt = now;
      this.protection = invuln;
    }
    this.invuln = invuln;
    const s = this.signs;
    s.state = own.state;
    s.steps = own.steps;
    s.speed = own.speed;
    s.attack = own.attack;
    s.windup = own.windup;
    s.shifted = this.shiftAt < 0 ? -1 : now - this.shiftAt;
    s.protection = this.protection;
    s.cast = this.cast(boss.attackProgress ?? undefined, now);
    s.dead = -1;
    return s;
  }

  private cast(progress: number | undefined, now: number): BossSigns['cast'] {
    if (progress !== undefined) {
      this.overAt = -1;
      if (progress < 1) this.struckAt = -1;
      else if (this.struckAt < 0) this.struckAt = now;
      this.castBuf.progress = progress;
      this.castBuf.struck = this.struckAt < 0 ? -1 : now - this.struckAt;
      this.castBuf.over = undefined;
      return this.castBuf;
    }
    if (this.struckAt < 0) return null;
    if (this.overAt < 0) this.overAt = now;
    const over = now - this.overAt;
    if (over <= BOSS_MOTION.castRecoverSteps) {
      this.castBuf.progress = 1;
      this.castBuf.struck = now - this.struckAt;
      this.castBuf.over = over;
      return this.castBuf;
    }
    this.struckAt = -1;
    this.overAt = -1;
    return null;
  }
}

/** Light of the hits on a boss. */
const HIT = {
  /** Seconds between two flashes: three a second are the limit for a body this large. */
  gap: 1 / 3,
  fade: 0.12,
  calm: 0.35,
} as const;

/** Turns hits, however fast they come, into flashes that nobody has to look away from. */
export class BossHits {
  private shownAt = Number.NEGATIVE_INFINITY;

  /** `struckAt`: time of the latest hit, `now`: both in seconds; `calm`: reduced flashing. */
  read(struckAt: number, now: number, calm: boolean): number {
    if (struckAt > this.shownAt && now - struckAt < HIT.fade && now - this.shownAt >= HIT.gap)
      this.shownAt = now;
    return Math.max(0, 1 - (now - this.shownAt) / HIT.fade) * (calm ? HIT.calm : 1);
  }
}

/** Radius of the wire shell that `bossCage` places. */
export const SHELL_RADIUS = 0.86;
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

/** Places the shell of an immune boss around its whole figure of `height` metres. `t` in seconds. */
export function bossCage(
  out: THREE.Matrix4,
  x: number,
  z: number,
  height: number,
  t: number,
  calm: boolean,
): void {
  const pulse = calm ? 1 : 1 + 0.05 * Math.sin(t * 12);
  _s.setScalar(((height * 0.6) / SHELL_RADIUS) * pulse);
  out.compose(_p.set(x, height * 0.5, z), _q.setFromAxisAngle(UP, t * 1.8), _s);
}

/** How bright an immune boss glows: a swing of 2.4 per second, below the three that are safe. */
export function immuneGlow(time: number, calm: boolean): number {
  return calm ? 1.5 : 1.15 + 0.65 * Math.sin(time * 15);
}

export interface BossFigure {
  readonly spec: BossModelSpec;
  readonly group: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly outline: THREE.BufferGeometry | null;
  readonly motion: BossMotion;
  readonly watch: BossWatch;
  /** Once per frame; for the arguments see `BossHits`. */
  hit(struckAt: number, now: number, calm: boolean): void;
  /** Sum of the active ailment flags. */
  setAilments(sum: number): void;
  dispose(): void;
}

/**
 * Puts a copy of the model on `rig`, whose root is drawn `rigScale` times as large at normal size;
 * the model itself is already in metres. Its motion runs with the updates of the rig.
 */
export function createBossFigure(
  template: BossModelTemplate,
  rig: CharacterRig,
  rigScale: number,
  castShadow: boolean,
  calm: () => boolean = () => false,
): BossFigure {
  const group = cloneBossModel(template);
  const meshes: THREE.Mesh[] = [];
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || isContour(mesh)) return;
    mesh.castShadow = castShadow;
    mesh.userData.flash = 0;
    mesh.userData.ailments = 0;
    meshes.push(mesh);
  });
  group.scale.setScalar(rigScale > 0 ? 1 / rigScale : 1);
  rig.lean.add(group);
  // An elite boss is drawn larger, so its steps are longer too.
  const leg = LEG_SHARE * template.spec.targetHeight * rig.root.scale.y * group.scale.y;
  const motion = new BossMotion(group, template.clips, leg);
  motion.weight = BossWeight.of(group, template.spec.id, rig.root, calm);
  const hits = new BossHits();
  const outline = mergeBossOutline(meshes);
  rig.afterUpdate = (dt) => motion.update(dt);
  return {
    spec: template.spec,
    group,
    meshes,
    outline,
    motion,
    watch: new BossWatch(),
    hit(struckAt, now, calm) {
      const flash = hits.read(struckAt, now, calm);
      for (const mesh of meshes) mesh.userData.flash = flash;
    },
    setAilments(sum) {
      for (const mesh of meshes) mesh.userData.ailments = sum;
    },
    dispose() {
      outline?.dispose();
      rig.afterUpdate = null;
      motion.dispose();
      dropDrawn(group);
    },
  };
}
