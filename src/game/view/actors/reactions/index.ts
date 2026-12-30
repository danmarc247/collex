/**
 * Everything that happens to a minor enemy, laid over its clip and its stance: hits, deaths, entrances.
 * Reads the simulation and never writes it. One object per figure on a skeleton. Reduced motion: `calm`.
 * openspec: art-direction-overhaul, minor-figure-look "Weight in reactions".
 */
import type * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../../sim/items';
import type { SkinnedEnemy } from '../anim-table';
import type { CharacterRig } from '../character';
import { blow, HEAVY, type HitSign, readBlow } from './blow';
import { type Build, buildOf } from './builds';
import { ownFall } from './deaths/bodies';
import { Dying } from './deaths/dying';
import { type Fall, pickFall, THROW } from './deaths/pick';
import { CUT, ENTRANCE, type Entrance, enter, FALLS, heightOf, SPAWNS, WAKES } from './entrance';
import { clearLay, type Lay, lay, Overlay } from './overlay';
import { AT, Recoil } from './recoil';
import { StaggerStep } from './step';

type Role = Exclude<SkinnedEnemy, 'understudy'>;
/** Free way in metres from a place along a direction, at most `far`. */
export type Room = (x: number, z: number, dx: number, dz: number, far: number) => number;

const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
/** The body lies this far beyond the place it is thrown to, in metres. */
const BODY = 0.9;
/** A cut body slides only this far, in metres. */
const SPUN = 0.35;
/** Steps in which a thrown body turns its back to the blow. */
const TURNS = 5;
/** Shared: written and used within one call. */
const _lay: Lay = lay();

export class Reactions {
  /** A hit came in since the last pose: the figure must not wait for its turn in the crowd. */
  urgent = false;
  /** How the body goes down, for tests and debugging. */
  fall: Fall | null = null;
  private readonly overlay: Overlay;
  private readonly recoil: Recoil;
  private readonly step = new StaggerStep();
  private readonly build: Build;
  private readonly hit = blow();
  private dying: Dying | null = null;
  private state = 'idle';
  private awake = true;
  private max = 0;
  private elapsed = 0;
  /** Step at which its corpse began: a corpse of an ailment starts late in its count. */
  private from = Number.NaN;
  private entrance: Entrance | null = null;
  private entered = 0;
  private share = 1;
  /** The death: way in the world, how far in metres, and the turn that puts its back to the blow. */
  private readonly way = { x: 0, z: 0, far: 0, turn: 0 };

  constructor(
    private readonly rig: Pick<CharacterRig, 'mesh' | 'bones' | 'speedNow'>,
    private readonly role: Role,
    private readonly seed: number,
    /** On two legs with the lean skeleton: such a body falls by tracks, another by its own clip. */
    private readonly upright: boolean,
    private readonly calm: () => boolean,
    /** The body it wears: some fall and flinch in their own way. */
    private readonly kit: string | null = null,
  ) {
    this.overlay = new Overlay(rig.bones, upright);
    this.build = buildOf(role, upright, kit);
    this.recoil = new Recoil(this.build, seed);
  }

  /** True while directional hit recoil or stagger step owns the upper body. */
  get reacting(): boolean {
    return this.recoil.active || this.step.active;
  }

  /** Once a frame while it lives. `max`: its full health. */
  follow(state: string, awake: boolean, max: number): void {
    if (awake && !this.awake) this.enters(WAKES[this.role]);
    this.state = state;
    this.awake = awake;
    this.max = max;
  }

  /** The simulation has put it into a running fight. */
  spawned(): void {
    this.enters(SPAWNS[this.role]);
  }

  enters(how: Entrance): void {
    if (this.calm()) return;
    this.entrance = how;
    this.entered = 0;
    this.share = 1;
  }

  /** A hit that it survives. */
  struck(sign: HitSign, yaw: number, weapon?: WeaponClass): void {
    // Frozen it is a statue.
    if (this.state === 'frozen') return;
    const calm = this.calm();
    const b = readBlow(this.hit, sign, yaw, this.max, weapon);
    this.recoil.strike(b, calm);
    if (!calm && b.weight >= HEAVY && this.upright)
      this.step.begin(b.left, b.ahead, this.build.step * b.weight);
    this.urgent = true;
  }

  /** The hit that kills it. `room` keeps the body out of walls. */
  killed(
    sign: HitSign,
    x: number,
    z: number,
    yaw: number,
    weapon: WeaponClass | undefined,
    room: Room,
  ): void {
    const calm = this.calm();
    const b = readBlow(this.hit, sign, yaw, this.max, weapon);
    this.entrance = null;
    this.step.stop();
    this.urgent = true;
    const { way } = this;
    way.far = way.turn = 0;
    const length = Math.hypot(sign.dirX ?? 0, sign.dirZ ?? 0);
    way.x = length ? (sign.dirX as number) / length : 0;
    way.z = length ? (sign.dirZ as number) / length : 0;
    if (!this.upright) {
      this.recoil.strike(b, calm);
      return;
    }
    const most = THROW[this.role] * (0.55 + 0.45 * b.weight);
    const free = length && most > 0 ? room(x, z, way.x, way.z, most + BODY) - BODY : 0;
    this.fall = ownFall(this.kit) ? 'cut' : pickFall(this.role, b, free, this.seed, calm);
    this.recoil.rest();
    if (this.fall === 'thrown' || this.fall === 'pitched') {
      way.far = Math.min(most, free);
      way.turn = wrap(Math.atan2(way.x, way.z) + (this.fall === 'thrown' ? Math.PI : 0) - yaw);
    } else if (this.fall === 'cut') way.far = Math.min(SPUN, Math.max(0, free + BODY - 0.5));
    const side = Math.abs(b.left) > 0.2 ? (b.left < 0 ? 1 : -1) : this.seed < 0.5 ? 1 : -1;
    this.dying ??= new Dying(this.rig.mesh.skeleton);
    this.dying.begin(this.fall, side, this.seed, calm, this.role, this.kit);
  }

  /** Once a frame while it is a corpse. A body whose death nobody saw folds. Returns true when it lies still. */
  dead(steps: number): boolean {
    // Seen dying, it falls from the start; an old corpse that comes into view lies already.
    if (Number.isNaN(this.from)) this.from = this.dying ? Math.max(0, Math.floor(steps)) : 0;
    const elapsed = steps - this.from;
    const before = this.elapsed;
    this.elapsed = elapsed;
    if (!this.upright) return false;
    if (!this.dying) {
      this.fall = 'fold';
      this.dying = new Dying(this.rig.mesh.skeleton);
      this.dying.begin('fold', this.seed < 0.5 ? 1 : -1, this.seed, this.calm(), this.role, this.kit);
    }
    if (this.dying.landed(before, elapsed)) this.recoil.jolt(1, 0, 0.4);
    return elapsed > this.dying.over && before > this.dying.over;
  }

  /** Moves the root of the figure for this frame, after the simulation's place and turn are set. */
  place(root: THREE.Object3D): void {
    if (this.entrance) root.position.y += heightOf(this.entrance, this.entered);
    const { dying, way } = this;
    if (!dying) return;
    dying.read(this.elapsed);
    this.shift(root);
    root.rotation.y += dying.turn + way.turn * Math.min(1, this.elapsed / TURNS);
  }

  /** The part of `place` that moves a dying body, for whoever sets its place anew. */
  shift(root: THREE.Object3D): void {
    const { dying, way } = this;
    if (!dying) return;
    root.position.x += way.x * way.far * dying.way;
    root.position.z += way.z * way.far * dying.way;
    root.position.y += dying.lift * root.scale.y;
  }

  /** After clip and stance have written the pose, before the stance is sealed. `frame`: seconds. */
  update(frame: number): void {
    this.urgent = false;
    this.overlay.undo();
    // Frozen, it stays in the very pose it was caught in.
    const dt = this.rig.speedNow === 0 ? 0 : frame;
    const calm = this.calm();
    this.recoil.advance(dt, calm);
    this.step.advance(dt * 60);
    this.dying?.write(this.elapsed);
    const l = clearLay(_lay);
    let any = this.recoil.active;
    if (any) this.hurt(l);
    if (this.step.active) {
      any = true;
      const { foot, hips } = this.step;
      l.leg = this.step.leg;
      l.footLeft = foot.left;
      l.footUp = foot.up;
      l.footAhead = foot.ahead;
      l.hipsLeft = hips.left;
      l.hipsAhead = hips.ahead;
    }
    if (this.entrance) {
      any = true;
      this.enter(l, dt);
    }
    if (any) this.overlay.apply(l);
  }

  /** Gives the bones back, before the rig returns to its pool. */
  release(): void {
    this.overlay.undo();
  }

  private hurt(l: Lay): void {
    const s = this.recoil.state;
    l.pitch = s[AT.pitch] as number;
    l.roll = s[AT.roll] as number;
    l.twist = s[AT.twist] as number;
    l.nod = s[AT.nod] as number;
    l.tip = s[AT.tip] as number;
    l.armR = s[AT.armR] as number;
    l.armL = s[AT.armL] as number;
    // Four legs have no knees to sink into here.
    l.sink = this.upright ? Math.max(0, s[AT.sink] as number) : 0;
    const jolt = s[AT.jolt] as number;
    l.joltLeft = this.recoil.way.left * jolt;
    l.joltAhead = this.recoil.way.ahead * jolt;
    l.joltUp = Math.abs(jolt) * 0.6;
  }

  private enter(l: Lay, dt: number): void {
    const how = this.entrance as Entrance;
    const before = this.entered;
    this.entered += dt;
    // An attack or a hit does not wait for it.
    if (this.state === 'windup' || this.state === 'strike' || this.state === 'stagger')
      this.share = Math.max(0, this.share - dt / CUT);
    if (this.share === 0 || this.entered >= ENTRANCE[how]) {
      this.entrance = null;
      return;
    }
    if (how === 'drop' && before < FALLS && this.entered >= FALLS) this.recoil.jolt(1, 0, 0);
    enter(l, how, this.entered, this.share);
  }
}
