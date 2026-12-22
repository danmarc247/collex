/** What one frame of the Sector effects reads: the simulation, the clock and where everybody stands. */
import type { Entity } from 'koota';
import type { Sim } from '../../../../sim/sim';
import { Body, Enemy, Facing, Player, Position, PrevPosition } from '../../../../sim/traits';
import { CROWD, ENEMY_SIZE, PLAYER_HEIGHT } from '../../actors/tuning';
import { eid, lerpAngle, storeOf } from '../shared';
import type { Marks } from './marks';

export interface SectorFrame {
  readonly sim: Sim;
  readonly tick: number;
  /** Seconds of the view clock. */
  readonly time: number;
  /** Render position between the last two steps, 0..1. */
  readonly alpha: number;
  /** Reduced motion or reduced flashing: no spinning, no pulsing. */
  readonly calm: boolean;
  readonly marks: Marks;
  readonly player: { readonly x: number; readonly z: number } | null;
}

/** One family of effects. `update` runs once per frame, also in Sectors it has nothing to do with. */
export interface SectorEffects {
  update(frame: SectorFrame): void;
  dispose(): void;
}

export interface EnemyPose {
  x: number;
  z: number;
  yaw: number;
  radius: number;
  /** Height of the figure, in metres. */
  height: number;
  /** Height of the middle of the body. */
  middle: number;
  elite: boolean;
}

/** Height a drone hovers at (see `actors/drones.ts`). */
const DRONE_HOVER = 1.65;

const pose: EnemyPose = { x: 0, z: 0, yaw: 0, radius: 0.4, height: 1.7, middle: 0.9, elite: false };

export function playerPosition(sim: Sim, alpha: number): { x: number; z: number } | null {
  const p = sim.world.queryFirst(Player, Position);
  const now = p?.get(Position);
  if (!now) return null;
  const prev = p?.get(PrevPosition) ?? now;
  return { x: prev.x + (now.x - prev.x) * alpha, z: prev.z + (now.z - prev.z) * alpha };
}

/** Where an enemy is drawn, or null when it is dead or too far away. The result is reused. */
export function enemyPose(frame: SectorFrame, e: Entity): EnemyPose | null {
  const w = frame.sim.world;
  if (!w.has(e) || !e.has(Enemy)) return null;
  const id = eid(e as unknown as number);
  const en = storeOf(w, Enemy);
  if (en.state[id] === 'dead') return null;
  const pos = storeOf(w, Position);
  const prev = storeOf(w, PrevPosition);
  const fac = storeOf(w, Facing);
  const x1 = pos.x[id] ?? 0;
  const z1 = pos.z[id] ?? 0;
  pose.x = (prev.x[id] ?? x1) + (x1 - (prev.x[id] ?? x1)) * frame.alpha;
  pose.z = (prev.z[id] ?? z1) + (z1 - (prev.z[id] ?? z1)) * frame.alpha;
  if (frame.player && Math.hypot(pose.x - frame.player.x, pose.z - frame.player.z) > CROWD.hideDistance)
    return null;
  pose.yaw = lerpAngle(fac.prev[id] ?? 0, fac.angle[id] ?? 0, frame.alpha);
  pose.radius = storeOf(w, Body).radius[id] ?? 0.45;
  pose.elite = !!en.elite[id];
  const kind = en.kind[id] ?? 'standin';
  pose.height = kind === 'drone' ? 0.8 : PLAYER_HEIGHT * ENEMY_SIZE[kind];
  pose.middle = kind === 'drone' ? DRONE_HOVER : pose.height / 2;
  return pose;
}
