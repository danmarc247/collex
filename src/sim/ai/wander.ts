/**
 * Seeded wandering beside the Yuka steering (`yukaAgent.ts`), whose own wander behaviour calls
 * `Math.random`. A point strolls and rests in turns around its home; whoever wanders follows it.
 * Allocation-free after `createWanderer`. Spec: seeded-wander-steering.
 */
import type { Rng } from '../core';
import { STEP } from '../world/sim';

export const WANDER = {
  /** Shortest and longest rest and stroll, in steps. */
  restSteps: [90, 300],
  walkSteps: [90, 210],
  /** The turn rate changes this often, up to this many radians per second. */
  turnEverySteps: 15,
  turnRate: 1.6,
  /** Turn towards home at the end of the leash, in radians per second. */
  homeTurnRate: 4,
  /** At the end of the leash a stroll starts within 72 degrees of the way home: 0.6 of half a turn less. */
  homeward: 0.6,
  /** How far ahead the ground has to be free, in metres, and how often a stroll looks, in steps. */
  lookAhead: 0.5,
  lookEverySteps: 5,
} as const;

export interface WanderLimits {
  /** Farthest distance from home, in metres. */
  readonly leash: number;
  /** Metres per second. */
  readonly speed: number;
}

export interface Wanderer {
  readonly rng: Rng;
  readonly homeX: number;
  readonly homeZ: number;
  x: number;
  z: number;
  heading: number;
  /** Radians per second. */
  turn: number;
  walking: boolean;
  /** Steps left of this rest or stroll. */
  steps: number;
}

function rest(w: Wanderer): void {
  w.walking = false;
  w.steps = w.rng.int(WANDER.restSteps[0], WANDER.restSteps[1]);
}

/** `rng` belongs to this wanderer alone, so its way does not depend on anybody else. */
export function createWanderer(rng: Rng, homeX: number, homeZ: number): Wanderer {
  // Any time up to the longest rest, so that a group does not set off together.
  const steps = rng.int(1, WANDER.restSteps[1]);
  return { rng, homeX, homeZ, x: homeX, z: homeZ, heading: 0, turn: 0, walking: false, steps };
}

/** Puts the point down where its follower stands and starts a new rest. */
export function holdWanderer(w: Wanderer, x: number, z: number): void {
  w.x = x;
  w.z = z;
  rest(w);
}

export function stepWanderer(
  w: Wanderer,
  limits: WanderLimits,
  isFree: (x: number, z: number) => boolean,
): void {
  const dx = w.homeX - w.x;
  const dz = w.homeZ - w.z;
  const away = Math.hypot(dx, dz);
  w.steps--;
  let looks = w.steps % WANDER.lookEverySteps === 0;
  if (w.steps <= 0) {
    if (w.walking) {
      rest(w);
      return;
    }
    w.walking = true;
    w.steps = w.rng.int(WANDER.walkSteps[0], WANDER.walkSteps[1]);
    // Any way from home itself; from the leash only inwards, or the stroll would end with its first step.
    const spread = Math.PI * (1 - WANDER.homeward * Math.min(1, away / limits.leash));
    w.heading = Math.atan2(dz, dx) + w.rng.range(-spread, spread);
    w.turn = 0;
    looks = true;
  }
  if (!w.walking) return;

  if (w.steps % WANDER.turnEverySteps === 0) w.turn = w.rng.range(-WANDER.turnRate, WANDER.turnRate);
  // Positive when home lies on the side of growing angles.
  const cross = Math.cos(w.heading) * dz - Math.sin(w.heading) * dx;
  const pull = Math.sign(cross) * Math.min(1, away / limits.leash) ** 2 * WANDER.homeTurnRate;
  w.heading += (w.turn + pull) * STEP;

  const cos = Math.cos(w.heading);
  const sin = Math.sin(w.heading);
  const x = w.x + cos * limits.speed * STEP;
  const z = w.z + sin * limits.speed * STEP;
  const next = Math.hypot(w.homeX - x, w.homeZ - z);
  const tooFar = next > limits.leash && next >= away;
  const { lookAhead } = WANDER;
  if (tooFar || (looks && !isFree(w.x + cos * lookAhead, w.z + sin * lookAhead))) {
    rest(w);
    return;
  }
  w.x = x;
  w.z = z;
}
