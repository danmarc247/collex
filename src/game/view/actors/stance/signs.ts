/** What the simulation tells the stance beyond the clip inputs. */
import type { StanceSigns } from './index';

/** Farther than this (m) it does not watch the player. */
const SEES = 16;

type PlayerSpot = { readonly x: number; readonly z: number; readonly ok: boolean };

export function playerDistance(player: PlayerSpot, x: number, z: number): number {
  return player.ok ? Math.hypot(player.x - x, player.z - z) : Infinity;
}

/** Way from `yaw` to the player as an angle, 0 when there is nobody to look at. */
export function gazeAt(player: PlayerSpot, x: number, z: number, yaw: number): number {
  const dx = player.x - x;
  const dz = player.z - z;
  const far = dx * dx + dz * dz;
  if (!player.ok || far > SEES * SEES || far < 0.04) return 0;
  const by = Math.atan2(dx, dz) - yaw;
  return by - Math.PI * 2 * Math.round(by / (Math.PI * 2));
}

/** Steps for the death clip: the body is thrown and held for a moment, then it drops faster than the clip was made. */
export const fallSteps = (steps: number): number =>
  steps < 5 ? steps * 0.4 : Math.min(2 + (steps - 5) * 1.7, 1e6);

const dead: StanceSigns & { steps: number } = {
  state: 'dead',
  steps: 0,
  awake: true,
  speed: 0,
  attack: 0,
  windup: 0,
  staggerSteps: 1,
};
export function deathSigns(steps: number): StanceSigns {
  dead.steps = steps;
  return dead;
}
