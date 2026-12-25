/**
 * Headless Yuka (`yuka@0.7.8`) steering adapter (`src/sim/`).
 *
 * Live path: `YukaSteering` (used every step by `systems/tactics.ts`).
 *
 * Pure headless math (zero Three.js, zero DOM, fixed-step `dt = 1/60` deterministic):
 *  - `Vehicle` + `SeekBehavior` / `ArriveBehavior` / `FleeBehavior` / `SeparationBehavior`
 *  - Driven alongside `@yantra-core/sutra` tactical intents.
 */

import * as YUKA from 'yuka';
import { markUsed } from '../core';

/**
 * Allocation-free Yuka steering for the live enemy loop (one scratch vehicle per world).
 *
 * The vehicle runs with zero velocity and `maxSpeed = 1`, so each behaviour's force is the
 * desired velocity as a unit "want" direction; the enemy system keeps its own velocity
 * integration, collision and speed. Only deterministic behaviours are used: seek, arrive,
 * flee and separation. Yuka's wander calls `Math.random`; `wander.ts` replaces it.
 */
export class YukaSteering {
  /** Desired direction of the last call, length 0..1 (plus separation). */
  readonly out = { x: 0, z: 0 };
  private readonly vehicle = new YUKA.Vehicle();
  private readonly seekB = new YUKA.SeekBehavior();
  private readonly arriveB = new YUKA.ArriveBehavior(new YUKA.Vector3(), 0.8, 0);
  private readonly fleeB = new YUKA.FleeBehavior(new YUKA.Vector3(), 6);
  private readonly separationB = new YUKA.SeparationBehavior();
  private readonly force = new YUKA.Vector3();
  private readonly pool: YUKA.GameEntity[] = [];
  private readonly neighbors: YUKA.GameEntity[] = [];

  constructor() {
    this.vehicle.maxSpeed = 1;
    this.vehicle.neighbors = this.neighbors;
  }

  /** Starts a steering query for an agent at (x, z); clears its neighbour list. */
  begin(x: number, z: number): void {
    markUsed('yuka');
    this.vehicle.position.set(x, 0, z);
    this.vehicle.velocity.set(0, 0, 0);
    this.neighbors.length = 0;
    this.out.x = 0;
    this.out.z = 0;
  }

  /** Adds a neighbour for separation (pooled, no allocation after warm-up). */
  addNeighbor(x: number, z: number): void {
    const i = this.neighbors.length;
    let n = this.pool[i];
    if (!n) {
      n = new YUKA.GameEntity();
      this.pool.push(n);
    }
    n.position.set(x, 0, z);
    this.neighbors.push(n);
  }

  private write(b: YUKA.SteeringBehavior, scale: number): void {
    const f = this.force;
    f.set(0, 0, 0);
    b.calculate(this.vehicle, f);
    this.out.x += f.x * scale;
    this.out.z += f.z * scale;
  }

  /** Yuka SeekBehavior: full-speed direction toward the point. */
  seek(tx: number, tz: number, scale = 1): void {
    this.seekB.target.set(tx, 0, tz);
    this.write(this.seekB, scale);
  }

  /** Yuka ArriveBehavior: toward the point, slowing inside `slow` m, zero inside `tolerance` m. */
  arrive(tx: number, tz: number, tolerance: number, slow = 0.8): void {
    this.arriveB.target.set(tx, 0, tz);
    this.arriveB.tolerance = tolerance;
    this.arriveB.deceleration = slow;
    this.write(this.arriveB, 1);
  }

  /** Yuka FleeBehavior: full-speed direction away from the point while inside `panic` m. */
  flee(tx: number, tz: number, panic: number): void {
    this.fleeB.target.set(tx, 0, tz);
    this.fleeB.panicDistance = panic;
    this.write(this.fleeB, 1);
  }

  /** Yuka SeparationBehavior over the neighbours added since `begin`, then clamps to length 1. */
  separate(weight: number): void {
    if (this.neighbors.length > 0) this.write(this.separationB, weight);
    const len = Math.hypot(this.out.x, this.out.z);
    if (len > 1) {
      this.out.x /= len;
      this.out.z /= len;
    }
  }
}
