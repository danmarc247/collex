import { observedEnemy, observeWorld } from '../../../../sim/observations';
import type { Sim } from '../../../../sim/world/sim';
import { CROWD, ENEMY_SIZE, PLAYER_HEIGHT } from '../../actors/tuning';
import { lerpAngle } from '../shared';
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
const playerPos = { x: 0, z: 0 };

/** Where the player is drawn, or null when absent. The default result object is reused. */
export function playerPosition(
  sim: Sim,
  alpha: number,
  out: { x: number; z: number } = playerPos,
): { x: number; z: number } | null {
  const p = observeWorld(sim).players[0];
  const now = p?.position;
  if (!now) return null;
  const prev = p?.previous ?? now;
  out.x = prev.x + (now.x - prev.x) * alpha;
  out.z = prev.z + (now.z - prev.z) * alpha;
  return out;
}

/** Where an enemy is drawn, or null when it is dead or too far away. The result is reused. */
export function enemyPose(frame: SectorFrame, e: number): EnemyPose | null {
  const row = observedEnemy(observeWorld(frame.sim), Number(e));
  if (!row || row.enemy.state === 'dead') return null;
  const x1 = row.position.x ?? 0;
  const z1 = row.position.z ?? 0;
  pose.x = (row.previous.x ?? x1) + (x1 - (row.previous.x ?? x1)) * frame.alpha;
  pose.z = (row.previous.z ?? z1) + (z1 - (row.previous.z ?? z1)) * frame.alpha;
  if (frame.player && Math.hypot(pose.x - frame.player.x, pose.z - frame.player.z) > CROWD.hideDistance)
    return null;
  pose.yaw = lerpAngle(row.facing?.prev ?? 0, row.facing?.angle ?? 0, frame.alpha);
  pose.radius = row.radius;
  pose.elite = !!row.enemy.elite;
  const kind = row.enemy.kind ?? 'standin';
  pose.height = (kind === 'drone' ? 0.8 : PLAYER_HEIGHT * ENEMY_SIZE[kind]) * row.size;
  pose.middle = kind === 'drone' ? DRONE_HOVER : pose.height / 2;
  return pose;
}
