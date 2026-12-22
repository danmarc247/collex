import type { HudState } from './state';

/** Metres within which an awake enemy counts as fighting the player: about what the camera shows. */
export const FIGHT_RANGE = 18;

/** True while an enemy that is awake can reach the player. Reads only what the interface already has. */
export function fightNear(
  s: Pick<HudState, 'flow' | 'scene' | 'conversation' | 'boss' | 'dots' | 'me'>,
): boolean {
  if (s.flow !== 'playing' || s.scene === 'hub' || s.conversation) return false;
  // The last blow leaves the Pale Sovereign one point: its core is open and nobody attacks.
  if (s.boss) return !('hp' in s.boss) || s.boss.hp > 1;
  return s.dots.some(
    (d) =>
      (d.kind === 'enemy' || d.kind === 'elite') && Math.hypot(d.x - s.me.x, d.z - s.me.z) <= FIGHT_RANGE,
  );
}
