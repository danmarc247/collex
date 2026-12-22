/** Keeps the move speed bonus of the adrenaline passive in the player's stats up to date. */
import type { SimInternal } from './internal';

const worldDynamicMoveSpeed = new WeakMap<object, { statsRef: object; moveSpeedPct: number }>();

export function syncAdrenalineMoveSpeed(sim: SimInternal, bonusPct: number): void {
  let entry = worldDynamicMoveSpeed.get(sim.world);
  if (!entry || entry.statsRef !== sim.p.stats) {
    entry = { statsRef: sim.p.stats, moveSpeedPct: 0 };
    worldDynamicMoveSpeed.set(sim.world, entry);
  }
  const delta = bonusPct - entry.moveSpeedPct;
  if (delta !== 0) {
    sim.p.stats.moveSpeedPct = (sim.p.stats.moveSpeedPct ?? 0) + delta;
    entry.moveSpeedPct = bonusPct;
  }
}
