/** The gate of the arena: shut until the Pale Sovereign is down, then the way back to Outpost V. */
import { Run } from '../world/traits';
import { loadLevel, resolveHubDepth } from './flowState';
import { emit, run, type SimInternal } from './internal';

/**
 * Keeps the gate as the finale wants it. The normal rule opens an exit when the last guard falls, which
 * would let the player leave before the Pale Sovereign rises.
 */
export function holdFinaleGate(sim: SimInternal, open: boolean, justOpened: boolean): void {
  const r = run(sim.world);
  sim.events = sim.events.filter((ev) => ev.type !== 'exitOpen');
  if (justOpened) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
  if (r.exitOpen === open) return;
  r.exitOpen = open;
  sim.world.set(Run, r);
}

/** Leaves through the open gate. Returns true when the player is in Outpost V now. */
export function leaveFinale(sim: SimInternal): boolean {
  const r = run(sim.world);
  if (!sim.interactPressed || !r.exitOpen || r.nearStation !== 'exit') return false;
  loadLevel(sim, 'hub', resolveHubDepth('hub_collapse', 4));
  return true;
}
