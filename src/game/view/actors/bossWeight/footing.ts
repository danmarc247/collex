/**
 * The feet of a boss in the world, in metres. A foot that carries does not move until it is lifted, whatever the body does:
 * turning, stopping and striking are steps, never slides. Left foot first.
 */
import type { Homes } from './blows';

interface Foot {
  x: number;
  z: number;
  yaw: number;
  /** Height over the floor. */
  up: number;
  swings: boolean;
  fromX: number;
  fromZ: number;
  fromYaw: number;
  /** How far the step is, 0 to 1, and the share of the walk's swing that was over when it began. */
  way: number;
  late: number;
}
export interface Stand {
  x: number;
  z: number;
  yaw: number;
}
const foot = (): Foot => ({
  x: 0,
  z: 0,
  yaw: 0,
  up: 0,
  swings: false,
  fromX: 0,
  fromZ: 0,
  fromYaw: 0,
  way: 0,
  late: 0,
});

/** A foot this far (leg lengths) or turned this much (rad) from its place steps there. */
const OFF = [0.13, 0.42] as const;
/** Height of a step on the spot and of a stride, in leg lengths. */
const LIFT = [0.1, 0.13] as const;
/** Farther than this in a frame (m) it was set there. */
const JUMP = 1.5;
const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const smooth = (u: number) => u * u * (3 - 2 * u);
const fract = (x: number) => x - Math.floor(x);

export class BossFooting {
  readonly feet: readonly [Foot, Foot] = [foot(), foot()];
  /** Set in the frame in which a foot comes down. */
  landed = false;
  /** How far the floor has run back under a figure that walks on the spot, along its way and as a place. */
  runs = 0;
  runsX = 0;
  runsZ = 0;
  private fresh = true;
  private lastX = 0;
  private lastZ = 0;
  private lastPhase = 0;
  private pace = 1;

  reset(): void {
    this.fresh = true;
  }

  /** Puts both feet to their places at once. */
  private set(at: Readonly<Stand>, leg: number, homes: Homes): void {
    for (const [i, f] of this.feet.entries()) {
      this.home(f, at, leg, homes, i);
      f.x = _x;
      f.z = _z;
      f.yaw = at.yaw;
      f.up = 0;
      f.swings = false;
    }
    this.fresh = false;
  }

  private home(_f: Foot, at: Readonly<Stand>, leg: number, homes: Homes, i: number): void {
    const [x, z] = [(homes[i * 2] as number) * leg, (homes[i * 2 + 1] as number) * leg];
    const [sin, cos] = [Math.sin(at.yaw), Math.cos(at.yaw)];
    _x = at.x + x * cos + z * sin;
    _z = at.z + z * cos - x * sin;
  }

  private lift(f: Foot): void {
    f.swings = true;
    f.fromX = f.x;
    f.fromZ = f.z;
    f.fromYaw = f.yaw;
    f.way = 0;
  }

  private carry(f: Foot, yaw: number, u: number, high: number): void {
    const k = smooth(u);
    f.x = f.fromX + (_x - f.fromX) * k;
    f.z = f.fromZ + (_z - f.fromZ) * k;
    f.yaw = f.fromYaw + wrap(yaw - f.fromYaw) * k;
    f.up = high * Math.sin(Math.PI * u) ** 0.8;
  }

  private land(f: Foot): void {
    f.swings = false;
    f.up = 0;
    this.landed = true;
  }

  /** Standing: the feet go to `homes` one after the other, each step in `seconds`. */
  stand(dt: number, at: Readonly<Stand>, leg: number, homes: Homes, seconds: number): void {
    this.begin(at, leg, homes);
    const [left, right] = this.feet;
    for (const [i, f] of this.feet.entries()) {
      if (!f.swings) continue;
      this.home(f, at, leg, homes, i);
      f.way = Math.min(1, f.way + dt / seconds);
      this.carry(f, at.yaw, f.way, LIFT[0] * leg);
      if (f.way >= 1) this.land(f);
    }
    if (left.swings || right.swings) return;
    let worst = 1;
    let next: Foot | null = null;
    for (const [i, f] of this.feet.entries()) {
      this.home(f, at, leg, homes, i);
      const off = Math.max(
        Math.hypot(f.x - _x, f.z - _z) / (OFF[0] * leg),
        Math.abs(wrap(at.yaw - f.yaw)) / OFF[1],
      );
      if (off > worst) [worst, next] = [off, f];
    }
    if (next) this.lift(next);
  }

  /** Walking: `phase` of a double step, in which a foot carries for the share `duty` and the left one lands at 0. */
  walk(dt: number, at: Readonly<Stand>, leg: number, homes: Homes, phase: number, duty: number): void {
    const [vx, vz] = dt > 0 ? [(at.x - this.lastX) / dt, (at.z - this.lastZ) / dt] : [0, 0];
    this.begin(at, leg, homes);
    if (dt > 0) this.pace = Math.max(0.2, fract(phase - this.lastPhase + 1) / dt);
    this.lastPhase = phase;
    if (Math.hypot(vx, vz) * dt > JUMP) return;
    for (const [i, f] of this.feet.entries()) {
      const p = fract(phase + i * 0.5);
      if (p < duty) {
        if (f.swings) this.land(f);
        continue;
      }
      const u = (p - duty) / (1 - duty);
      if (!f.swings) {
        this.lift(f);
        f.late = Math.min(0.9, u);
      } else if (f.way > u) f.late = 0;
      f.way = u;
      // It lands so far ahead that the body is over it in the middle of its stand.
      const until = ((1 - u) * (1 - duty) + duty / 2) / this.pace;
      const side = (homes[i * 2] as number) * leg * 0.62;
      _x = at.x + vx * until + side * Math.cos(at.yaw);
      _z = at.z + vz * until - side * Math.sin(at.yaw);
      this.carry(f, at.yaw, (u - f.late) / (1 - f.late), LIFT[1] * leg);
    }
  }

  private begin(at: Readonly<Stand>, leg: number, homes: Homes): void {
    if (this.fresh || Math.hypot(at.x - this.lastX, at.z - this.lastZ) > JUMP) this.set(at, leg, homes);
    this.lastX = at.x;
    this.lastZ = at.z;
    this.landed = false;
  }
}
let _x = 0;
let _z = 0;
