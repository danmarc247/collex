import { observedEnemy, observeWorld } from '../../../sim/observations';
import { ENEMY_STATS, PLAYER } from '../../../sim/tuning';
import type { Sim } from '../../../sim/world/sim';

export const CLOAK = {
  /** Share of the figure that is gone while cloaked; the rest is a trace that can still be found. */
  hidden: 0.72,
  /** Weapon and ornament are drawn only while less than this is gone. */
  gearAbove: 0.35,
  /** Steps an enemy is fully visible before its hit. */
  fairSteps: 30,
  revealSteps: 6,
  hideSteps: 24,
  /** Enemies move at up to this multiple of their normal speed. */
  sprint: 1.4,
} as const;

/** Whether the plate at `index` of a figure is still drawn: they switch off one after another. */
export function plateShows(index: number, hidden: number, seed: number): boolean {
  return hidden <= 0 || (index * 0.618034 + seed) % 1 >= hidden;
}

type Kind = keyof typeof ENEMY_STATS;

/** Closer than this a cloak never hides: reach of the attack plus the way both can run meanwhile. */
export function revealDistance(kind: Kind): number {
  const s = ENEMY_STATS[kind];
  const reach = s.engage + PLAYER.radius + s.radius;
  const early = Math.max(0, CLOAK.fairSteps + CLOAK.revealSteps - s.windup);
  return reach + (early / 60) * (s.speed * CLOAK.sprint + PLAYER.speed);
}

export class CloakView {
  private readonly amount = new Map<number, number>();

  /** Once per frame. */
  update(sim: Sim, dt: number): void {
    const snapshot = observeWorld(sim);
    for (const e of this.amount.keys()) if (!observedEnemy(snapshot, e)) this.amount.delete(e);
    const enemies = snapshot.effects.gallery?.enemies ?? snapshot.effects.bleach?.enemies;
    if (!enemies) {
      this.amount.clear();
      return;
    }
    const player = snapshot.players[0]?.position;
    for (const [e, st] of enemies) {
      const now = this.amount.get(e) ?? 0;
      const far =
        st.cloaked && !!player && Math.hypot(player.x - st.x, player.z - st.z) > revealDistance(st.kind);
      const state = far ? observedEnemy(snapshot, Number(e))?.enemy.state : undefined;
      const hides = far && state !== 'windup' && state !== 'strike' && state !== 'dead';
      if (!hides && now === 0) continue;
      const rate = (CLOAK.hidden * dt * 60) / (hides ? CLOAK.hideSteps : CLOAK.revealSteps);
      const next = hides ? Math.min(CLOAK.hidden, now + rate) : Math.max(0, now - rate);
      if (next > 1e-6) this.amount.set(e, next);
      else this.amount.delete(e);
    }
  }

  /** Share of the figure that is gone, 0 to `CLOAK.hidden`. */
  hidden(e: number): number {
    return this.amount.get(e) ?? 0;
  }
}
