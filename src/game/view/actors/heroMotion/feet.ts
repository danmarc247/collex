/**
 * Where the feet of K-04 are. A foot that stands keeps its place in the world until it is lifted, whatever the body above
 * it does: starting, braking, turning and being pushed aside need no clips of their own. The way covered drives the steps,
 * not the clock. Place and speed come from the simulation and are only read.
 */
import type { Feet } from './course';

/** Per foot in `out`: x, height, z in the space of the figure, pitch of the foot in degrees (heel up), yaw in radians. */
export const FOOT = 5;
const TAU = Math.PI * 2;
/** Below this speed (m/s) it stands. */
export const STANDS = 0.2;
const fract = (x: number) => x - Math.floor(x);
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const smooth = (u: number) => u * u * (3 - 2 * u);
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export const GAIT = {
  /** Metres of one step at rest and per m/s. */
  step: [0.5, 0.17],
  /** Share of a double step a foot stands: at rest, less per m/s, and at least. */
  stands: [0.64, 0.052, 0.235],
  /** How far ahead of the body a foot lands, as a share of the way it then stands. */
  lands: 0.44,
  /** Metres between the feet and the middle. */
  wide: 0.075,
  /** Height of the heel in the swing: at rest, per m/s, at most. */
  lift: [0.07, 0.045, 0.36],
  /** Degrees the heel comes up before the foot leaves, and in the swing, per m/s. */
  roll: [5.5, 8],
  /** Rise and fall of the pelvis in metres per m/s, half of it. */
  bob: 0.0052,
} as const;
/** A standing foot that is this far (m) or turned this much (rad) from its place steps there. */
const OFF = [0.085, 0.5] as const;
/** Seconds of such a step, in a hurry and at rest; and its height. */
const CATCH = [0.085, 0.17, 0.075] as const;
/** Moved farther than this in one frame, it was set there. */
const JUMP = 1.6;
/** Outward turn of the feet. */
const OUT = 0.2;

export interface Ground {
  x: number;
  z: number;
  facing: number;
  vx: number;
  vz: number;
}
interface Foot {
  x: number;
  z: number;
  yaw: number;
  /** In the air: where it left, and how far it is, 0 to 1. */
  swings: boolean;
  fromX: number;
  fromZ: number;
  fromYaw: number;
  fromUp: number;
  fromTurn: number;
  way: number;
  up: number;
  turn: number;
  /** Share of the swing that was over when it began. */
  late: number;
}
const foot = (): Foot => ({
  x: 0,
  z: 0,
  yaw: 0,
  swings: false,
  fromX: 0,
  fromZ: 0,
  fromYaw: 0,
  fromUp: 0,
  fromTurn: 0,
  way: 0,
  up: 0,
  turn: 0,
  late: 0,
});

export class Footing {
  readonly out = new Float64Array(2 * FOOT);
  /** Share of a double step; the right foot lands at 0, the left one at a half. */
  phase = 0;
  /** 1 while it moves, 0 while it stands. */
  going = 0;
  /** Set for the frame in which a foot comes down. */
  landed = false;
  /** Told in that frame, right foot first: which, where, and how far it stepped (m). */
  onLand: ((foot: 'r' | 'l', x: number, z: number, far: number) => void) | null = null;
  private readonly feet = [foot(), foot()] as const;
  private fresh = true;
  private moves = false;
  private lastX = 0;
  private lastZ = 0;

  reset(): void {
    this.fresh = true;
  }
  /** Whether a foot carries, right before left. */
  carries(i: 0 | 1): boolean {
    return !this.feet[i].swings;
  }
  /** Its place in the world. */
  place(i: 0 | 1): Readonly<{ x: number; z: number }> {
    return this.feet[i];
  }
  get bob(): number {
    return this.lifts;
  }
  private lifts = 0;

  /** `homes`: places of the standing feet. `quick`: 0 takes its time, 1 is in a hurry. */
  update(dt: number, at: Readonly<Ground>, homes: Feet, quick: number): void {
    const speed = Math.hypot(at.vx, at.vz);
    if (this.fresh || Math.hypot(at.x - this.lastX, at.z - this.lastZ) > JUMP) this.stand(at, homes);
    this.lastX = at.x;
    this.lastZ = at.z;
    this.landed = false;
    const moves = speed > STANDS;
    this.going += ((moves ? 1 : 0) - this.going) * (1 - Math.exp(-dt / 0.06));
    const share = clamp(GAIT.stands[0] - GAIT.stands[1] * speed, GAIT.stands[2], 1);
    const double = 2 * (GAIT.step[0] + GAIT.step[1] * speed);
    if (moves && !this.moves) this.sets(at, share);
    this.moves = moves;
    if (moves) {
      this.phase = fract(this.phase + (speed * dt) / double);
      this.walk(at, speed, share, double);
      this.lifts = -GAIT.bob * speed * Math.cos(2 * TAU * (this.phase - share / 2)) * this.going;
    } else {
      this.settle(dt, at, homes, quick);
      this.lifts *= Math.exp(-dt / 0.05);
    }
    this.tell(at);
  }

  /** Both feet held in the space of the figure, `turned` by the spin: over the floor in a dash or a whirl. */
  hang(dt: number, at: Readonly<Ground>, spec: readonly number[], turned: number, firm: number): void {
    this.fresh = false;
    this.landed = false;
    this.moves = false;
    this.lastX = at.x;
    this.lastZ = at.z;
    this.going *= Math.exp(-dt / 0.05);
    this.lifts *= Math.exp(-dt / 0.05);
    const k = 1 - Math.exp((-dt * firm) / 0.02);
    const { out } = this;
    for (let i = 0; i < 2; i++) {
      const o = i * FOOT;
      const s = i * 4;
      const [x, z] = [spec[s] as number, spec[s + 2] as number];
      const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
      const goal = [
        x * cos + z * sin,
        spec[s + 1] as number,
        z * cos - x * sin,
        spec[s + 3] as number,
        turned,
      ];
      for (let n = 0; n < FOOT; n++) {
        const now = out[o + n] as number;
        // A spin goes on over whole turns, so the place is taken at once while it turns.
        out[o + n] =
          turned && n !== 1 && n !== 3 ? (goal[n] as number) : now + ((goal[n] as number) - now) * k;
      }
      const f = this.feet[i] as Foot;
      const [fs, fc] = [Math.sin(at.facing), Math.cos(at.facing)];
      f.x = at.x + (out[o] as number) * fc + (out[o + 2] as number) * fs;
      f.z = at.z + (out[o + 2] as number) * fc - (out[o] as number) * fs;
      f.yaw = at.facing + (out[o + 4] as number);
      f.up = out[o + 1] as number;
      f.turn = out[o + 3] as number;
      this.leave(f, 0);
    }
  }

  private stand(at: Readonly<Ground>, homes: Feet): void {
    this.fresh = false;
    this.moves = false;
    this.lifts = 0;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i] as Foot;
      Object.assign(f, foot(), this.home(at, homes, i));
    }
  }

  private home(at: Readonly<Ground>, homes: Feet, i: number): { x: number; z: number; yaw: number } {
    const [x, z] = [homes[i * 2] as number, homes[i * 2 + 1] as number];
    const [sin, cos] = [Math.sin(at.facing), Math.cos(at.facing)];
    return {
      x: at.x + x * cos + z * sin,
      z: at.z + z * cos - x * sin,
      yaw: at.facing + (i ? OUT : -OUT * 1.8),
    };
  }

  /** The first step: the foot that is behind pushes off, the other one goes ahead at once. */
  private sets(at: Readonly<Ground>, share: number): void {
    const along = (f: Foot) => f.x * at.vx + f.z * at.vz;
    const [r, l] = this.feet;
    const right = r.swings !== l.swings ? !r.swings : along(r) < along(l);
    // Of the foot that pushes most of its time on the floor is over.
    this.phase = fract(share * 0.55 + (right ? 0 : 0.5));
  }

  private leave(f: Foot, late: number): void {
    f.swings = true;
    f.way = 0;
    f.late = late;
    f.fromX = f.x;
    f.fromZ = f.z;
    f.fromYaw = f.yaw;
    f.fromUp = f.up;
    f.fromTurn = f.turn;
  }

  private walk(at: Readonly<Ground>, speed: number, share: number, double: number): void {
    const [dx, dz] = [at.vx / speed, at.vz / speed];
    const stance = share * double;
    // Less wide when it runs ahead, and the legs do not cross when it goes to a side.
    const ahead = Math.abs(dx * Math.sin(at.facing) + dz * Math.cos(at.facing));
    const wide = GAIT.wide + 0.05 * (1 - ahead);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i] as Foot;
      const p = fract(this.phase + (i ? 0.5 : 0));
      if (p < share) {
        if (f.swings) {
          // Down: it stays where it is.
          f.swings = false;
          f.up = 0;
          this.lands(f, i);
        }
        const u = p / share;
        f.turn =
          GAIT.roll[0] * speed * clamp((u - 0.35) / 0.65, 0, 1) ** 1.6 -
          1.6 * speed * (1 - clamp(u / 0.18, 0, 1));
        continue;
      }
      const u = (p - share) / (1 - share);
      if (!f.swings) this.leave(f, u);
      const way = clamp((u - f.late) / Math.max(0.05, 1 - f.late), 0, 1);
      const rest = ((1 - p) * double) / speed;
      const side = i ? wide : -wide;
      const [sin, cos] = [Math.sin(at.facing), Math.cos(at.facing)];
      const toX = at.x + at.vx * rest + dx * stance * GAIT.lands + side * cos;
      const toZ = at.z + at.vz * rest + dz * stance * GAIT.lands - side * sin;
      const k = smooth(way);
      f.x = f.fromX + (toX - f.fromX) * k;
      f.z = f.fromZ + (toZ - f.fromZ) * k;
      f.yaw = f.fromYaw + wrap(at.facing + (i ? 0.08 : -0.08) - f.fromYaw) * k;
      const high = Math.min(GAIT.lift[2], GAIT.lift[0] + GAIT.lift[1] * speed);
      // The heel is thrown up behind and early, then the shin swings through low.
      f.up = f.fromUp * (1 - way) ** 2 + high * Math.sin(Math.PI * way ** 0.72) ** 1.25;
      const thrown = GAIT.roll[1] * speed * Math.sin(Math.PI * Math.min(1, way ** 0.8 * 1.15)) ** 1.2;
      f.turn = f.fromTurn * (1 - way) ** 3 + thrown - 1.6 * speed * way ** 4;
      f.way = way;
    }
  }

  private settle(dt: number, at: Readonly<Ground>, homes: Feet, quick: number): void {
    const [r, l] = this.feet;
    const off = (f: Foot, i: number) => {
      const h = this.home(at, homes, i);
      return Math.max(Math.hypot(h.x - f.x, h.z - f.z) / OFF[0], Math.abs(wrap(h.yaw - f.yaw)) / OFF[1]);
    };
    if (!r.swings && !l.swings) {
      const [a, b] = [off(r, 0), off(l, 1)];
      if (Math.max(a, b) > 1) this.leave(a > b ? r : l, 0);
    }
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i] as Foot;
      f.turn *= Math.exp(-dt / 0.05);
      if (!f.swings) {
        f.up *= Math.exp(-dt / 0.02);
        continue;
      }
      // Two feet in the air come down in a hurry.
      const hurry = Math.max(quick, r.swings && l.swings ? 1 : 0);
      f.way = Math.min(1, f.way + dt / (CATCH[1] + (CATCH[0] - CATCH[1]) * hurry));
      const h = this.home(at, homes, i);
      const k = smooth(f.way);
      const far = Math.min(1, Math.hypot(h.x - f.fromX, h.z - f.fromZ) / 0.3);
      f.x = f.fromX + (h.x - f.fromX) * k;
      f.z = f.fromZ + (h.z - f.fromZ) * k;
      f.yaw = f.fromYaw + wrap(h.yaw - f.fromYaw) * k;
      f.up = f.fromUp * (1 - f.way) ** 2 + CATCH[2] * (0.45 + 0.55 * far) * Math.sin(Math.PI * f.way);
      if (f.way >= 1) {
        f.swings = false;
        f.up = 0;
        this.lands(f, i);
      }
    }
  }

  private lands(f: Foot, i: number): void {
    this.landed = true;
    this.onLand?.(i ? 'l' : 'r', f.x, f.z, Math.hypot(f.x - f.fromX, f.z - f.fromZ));
  }

  private tell(at: Readonly<Ground>): void {
    const [sin, cos] = [Math.sin(at.facing), Math.cos(at.facing)];
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i] as Foot;
      const o = i * FOOT;
      const [dx, dz] = [f.x - at.x, f.z - at.z];
      this.out[o] = dx * cos - dz * sin;
      this.out[o + 1] = f.up;
      this.out[o + 2] = dx * sin + dz * cos;
      this.out[o + 3] = f.turn;
      this.out[o + 4] = wrap(f.yaw - at.facing);
    }
  }
}
