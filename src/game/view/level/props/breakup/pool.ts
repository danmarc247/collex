/** The pieces that fly and lie about in a Zone: a fixed number of places, the oldest one is given away first. */
import * as THREE from 'three/webgpu';
import { seedOf, viewRng } from '../../rng';
import { type Blow, type BlowKind, launch } from './blow';
import { Body, FLIGHT, stepBody } from './body';
import type { Piece } from './piece';
import type { Room } from './room';

export interface Limits {
  readonly flying: number;
  readonly resting: number;
}
export const LIMITS = {
  full: { flying: 150, resting: 250 },
  few: { flying: 60, resting: 100 },
} as const satisfies Record<string, Limits>;

/** Seconds a piece takes to dissolve. */
export const LEAVES_FOR = 0.6;
/** Share of the resting places from which the oldest pieces start to go, so there is always room. */
const CROWDED = 0.8;
/** Fewest pieces an object breaks into, however many break with it. */
const LEAST = 2;

export interface Broken {
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly pieces: readonly Piece[];
  readonly blow: Blow;
}

/** The vessel that burst is burnt: its red may not look like a warning on the floor. */
const SOOT: Partial<Record<BlowKind, number>> = { burst: 0.2, blast: 0.8 };

const Y = new THREE.Vector3(0, 1, 0);
const yaw = new THREE.Quaternion();
const airborne = (b: Body): boolean => b.phase === 'flying' || b.phase === 'settling';
const lying = (b: Body): boolean => b.phase === 'resting' || b.phase === 'leaving';

export class Pool {
  readonly bodies: readonly Body[];
  flying = 0;
  resting = 0;
  private clock = 0;
  /** Order in which pieces came to rest or started: the lowest is the oldest. */
  private count = 0;
  private readonly order: Float64Array;

  constructor(
    readonly limits: Limits,
    private readonly room: Room,
    private readonly seed: number,
  ) {
    this.bodies = Array.from({ length: limits.flying + limits.resting }, () => new Body());
    this.order = new Float64Array(this.bodies.length);
  }

  private oldest(which: (b: Body) => boolean): number {
    let found = -1;
    this.bodies.forEach((b, i) => {
      if (which(b) && (found < 0 || (this.order[i] as number) < (this.order[found] as number))) found = i;
    });
    return found;
  }

  private free(i: number): void {
    const b = this.bodies[i];
    if (!b) return;
    if (airborne(b)) this.flying--;
    else if (lying(b)) this.resting--;
    b.phase = 'gone';
    b.piece = null;
  }

  /** Breaks one object. `together`: how many break in the same picture and share the places. */
  add(broken: Broken, together: number, calm: boolean): Body[] {
    const { index, x, z, scale, pieces, blow } = broken;
    this.room.remove(index);
    const share = Math.max(LEAST, Math.floor(this.limits.flying / Math.max(1, together)));
    const wanted = Math.min(pieces.length, share);
    while (this.limits.flying - this.flying < Math.min(wanted, LEAST)) this.free(this.oldest(airborne));
    // The first pieces are the largest.
    const most = Math.min(wanted, this.limits.flying - this.flying);
    const draw = viewRng(seedOf(this.seed, index, 5));
    yaw.setFromAxisAngle(Y, broken.yaw);
    const out: Body[] = [];
    let high = 0;
    for (let i = 0; i < this.bodies.length && out.length < most; i++) {
      const b = this.bodies[i] as Body;
      if (b.phase !== 'gone') continue;
      const piece = pieces[out.length] as Piece;
      b.phase = 'flying';
      b.piece = piece;
      b.scale = scale;
      b.half.copy(piece.half).multiplyScalar(scale);
      b.at.copy(piece.home).multiplyScalar(scale);
      if (piece.chip) b.at.set((draw() - 0.5) * 0.5, 0.25 + draw() * 0.7, (draw() - 0.5) * 0.5);
      b.at.applyQuaternion(yaw);
      b.at.x += x;
      b.at.z += z;
      b.turn.copy(yaw).multiply(piece.turn);
      b.age = b.since = b.quiet = b.hit = 0;
      b.calm = calm;
      b.soot = SOOT[blow.kind] ?? 1;
      b.stuck = false;
      b.lift = 0.001 + (i % 13) * 0.0007;
      high = Math.max(high, b.at.y + piece.half.y);
      this.order[i] = this.count++;
      this.flying++;
      out.push(b);
    }
    launch(out, blow, x, z, high, draw);
    return out;
  }

  /** Starts to dissolve a piece that lies. */
  leave(b: Body): void {
    if (b.phase !== 'resting') return;
    b.phase = 'leaving';
    b.since = 0;
  }

  private land(b: Body, i: number): void {
    this.flying--;
    while (this.resting >= this.limits.resting) this.free(this.oldest(lying));
    this.resting++;
    this.order[i] = this.count++;
    if (b.stuck) this.leave(b);
  }

  /** Moves everything by `dt` seconds in fixed steps. Returns the seconds left over. */
  step(dt: number): number {
    this.clock += dt;
    while (this.clock >= FLIGHT.step - 1e-7) {
      this.clock -= FLIGHT.step;
      if (this.flying + this.resting === 0) continue;
      this.bodies.forEach((b, i) => {
        if (airborne(b)) {
          stepBody(b, this.room);
          if (lying(b)) this.land(b, i);
        } else if (lying(b)) {
          b.since += FLIGHT.step;
          if (b.phase === 'leaving' && b.since >= LEAVES_FOR) this.free(i);
        }
      });
    }
    if (this.resting > this.limits.resting * CROWDED) {
      const next = this.oldest((b) => b.phase === 'resting');
      const going = this.bodies.reduce((n, b) => n + (b.phase === 'leaving' ? 1 : 0), 0);
      if (next >= 0 && this.resting - going > this.limits.resting * CROWDED)
        this.leave(this.bodies[next] as Body);
    }
    return Math.max(0, this.clock);
  }
}
