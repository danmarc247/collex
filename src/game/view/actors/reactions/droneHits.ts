/** Hits, arrivals and crashes of the drones. They have no figure, so what a blow does to them is kept here. */

import { DroneLag } from '../secondary/figures';
import type { HitSign } from './blow';
import type { Crash } from './deaths/wreck';
import { feelOf } from './feel';
import { Floating, type Hang } from './floating';
import { Arrivals } from './wiring';

interface Record {
  readonly floating: Floating;
  readonly lag: DroneLag;
  /** The last blow, still to be shown. */
  hit: HitSign | null;
  /** Its way in the world. */
  x: number;
  z: number;
  /** Size it was last drawn with; its wreck keeps it. */
  scale: number;
  /** Step at which its corpse began, -1 while it lives. */
  from: number;
}

export class DroneHits {
  /** Metres that the last drone of `live` is pushed aside. */
  x = 0;
  z = 0;
  private calm = false;
  private dt = 0;
  private time = Number.NaN;
  private frameNo = 0;
  private readonly arrivals = new Arrivals();
  private readonly drones = new Map<number, Record>();
  private readonly crash: Crash = { left: 0, ahead: 0, seed: 0, calm: false };
  private readonly isCalm = () => this.calm;

  frame(level: unknown, time: number, calm: boolean): void {
    this.dt = Number.isNaN(this.time) ? 0 : Math.min(0.1, Math.max(0, time - this.time));
    this.time = time;
    this.calm = calm;
    this.arrivals.frame(level, ++this.frameNo);
  }

  /** A hit on any enemy; those that are no drones are passed over. */
  struck(target: number, sign: HitSign): void {
    const drone = this.drones.get(target);
    if (!drone) return;
    drone.hit = sign;
    drone.x = sign.dirX ?? 0;
    drone.z = sign.dirZ ?? 0;
  }

  /** Adds hits and arrival to how a living drone hangs. */
  live(
    ent: number,
    hang: Hang,
    yaw: number,
    scale: number,
    max: number,
    awake: boolean,
    dist2: number,
    frozen: boolean,
    kit: string | null = null,
  ): void {
    let drone = this.drones.get(ent);
    if (!drone) {
      drone = {
        floating: new Floating(this.isCalm),
        lag: new DroneLag(this.isCalm),
        hit: null,
        x: 0,
        z: 0,
        scale,
        from: -1,
      };
      drone.floating.feel = feelOf(kit);
      this.drones.set(ent, drone);
      if (this.arrivals.spawned(this.frameNo, awake, dist2)) drone.floating.spawned();
    }
    const { floating } = drone;
    drone.scale = scale;
    floating.max = max;
    if (drone.hit && !frozen) floating.struck(drone.hit, yaw);
    drone.hit = null;
    floating.add(hang, frozen ? 0 : this.dt, yaw);
    this.x = floating.x;
    this.z = floating.z;
  }

  lagOf(ent: number): DroneLag | undefined {
    return this.drones.get(ent)?.lag;
  }

  scaleOf(ent: number): number {
    return this.drones.get(ent)?.scale ?? 1;
  }

  /** Steps since its death. A corpse that an ailment leaves starts late in its count. */
  deadFor(ent: number, steps: number): number {
    const drone = this.drones.get(ent);
    if (!drone) return steps;
    if (drone.from < 0) drone.from = Math.max(0, Math.floor(steps));
    return steps - drone.from;
  }

  /** How a dead drone goes down. Valid until the next call. */
  crashOf(ent: number, yaw: number, seed: number): Readonly<Crash> {
    const drone = this.drones.get(ent);
    return crashFrom(this.crash, drone?.x ?? 0, drone?.z ?? 0, yaw, seed, this.calm);
  }

  forget(alive: (ent: number) => boolean): void {
    for (const ent of this.drones.keys()) if (!alive(ent)) this.drones.delete(ent);
  }
}

/** Turns the way of a blow in the world into the frame of the body it kills. */
export function crashFrom(out: Crash, x: number, z: number, yaw: number, seed: number, calm: boolean): Crash {
  const length = Math.hypot(x, z) || 1;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.left = (x * c - z * s) / length;
  out.ahead = (x * s + z * c) / length;
  out.seed = seed;
  out.calm = calm;
  return out;
}
