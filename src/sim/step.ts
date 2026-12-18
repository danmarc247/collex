import { createWorld, type World } from 'koota';
import type { Actions } from './actions';
import { Clock, IsCube, Position, PrevPosition, Spin, Yaw } from './traits';

/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

const CUBE_SPEED = 2; // metres per second
const ARENA_HALF = 4; // metres

export interface SimOptions {
  seed: number;
}

/** Builds the scaffold world: one cube that spins and can be pushed around. */
export function createSim({ seed }: SimOptions): World {
  const world = createWorld();
  world.add(Clock({ seed, tick: 0 }));
  world.spawn(
    IsCube,
    Position({ x: 0, y: 0.5, z: 0 }),
    PrevPosition({ x: 0, y: 0.5, z: 0 }),
    Yaw({ angle: 0, prev: 0 }),
    Spin({ rate: Math.PI / 4 }),
  );
  return world;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Advances the world by exactly one fixed step. Deterministic for a seed and an action list. */
export function step(world: World, actions: Readonly<Actions>, dt: number = STEP): void {
  world.query(Position, PrevPosition).updateEach(([pos, prev]) => {
    prev.x = pos.x;
    prev.y = pos.y;
    prev.z = pos.z;
  });

  const mx = clamp(actions.moveX, -1, 1);
  const mz = clamp(actions.moveZ, -1, 1);
  world.query(IsCube, Position).updateEach(([pos]) => {
    pos.x = clamp(pos.x + mx * CUBE_SPEED * dt, -ARENA_HALF, ARENA_HALF);
    pos.z = clamp(pos.z + mz * CUBE_SPEED * dt, -ARENA_HALF, ARENA_HALF);
  });

  world.query(Yaw, Spin).updateEach(([yaw, spin]) => {
    yaw.prev = yaw.angle;
    yaw.angle += spin.rate * dt;
  });

  world.set(Clock, (c) => ({ ...c, tick: c.tick + 1 }));
}

export interface SimSummary {
  seed: number;
  tick: number;
  entities: number;
  cube: { x: number; y: number; z: number; yaw: number } | null;
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** Plain JSON view of the world for snapshots and tests. Holds no timings. */
export function summarize(world: World): SimSummary {
  const clock = world.get(Clock) ?? { seed: 0, tick: 0 };
  const cube = world.queryFirst(IsCube, Position, Yaw);
  const pos = cube?.get(Position);
  const yaw = cube?.get(Yaw);
  return {
    seed: clock.seed,
    tick: clock.tick,
    entities: world.query(Position).length,
    cube: pos && yaw ? { x: round(pos.x), y: round(pos.y), z: round(pos.z), yaw: round(yaw.angle) } : null,
  };
}
