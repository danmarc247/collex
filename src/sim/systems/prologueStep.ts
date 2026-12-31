/**
 * Live prologue rules, run by `step()`: counts hostiles, spawns the guaranteed drop, checks that the
 * player holds and wears it, and keeps the exit shut until then. Everything is read from the world,
 * not from events, so no order of actions can skip the drop.
 */

import type { Item } from '../items';
import { PROLOGUE_ZONE_ID, prologuePlacesReached } from '../level';
import { Drop, Enemy, Player, Position, PrevPosition, Run } from '../world/traits';
import { emit, inventory, run, type SimInternal } from './internal';
import {
  advancePrologue,
  createPrologueState,
  isOnPrologueRoute,
  PROLOGUE_TARGET_HOSTILES,
  type PrologueEvent,
  type PrologueState,
} from './prologueOnboarding';

/** True while the player is in the prologue corridor and has not finished the prologue. */
export function inActivePrologue(sim: SimInternal): boolean {
  return (
    sim.prologue !== undefined && !sim.prologue.prologueCompleted && sim.level.zoneId === PROLOGUE_ZONE_ID
  );
}

/** Whether the player holds the guaranteed drop, in the bag or worn. */
export function prologueDropHeld(sim: SimInternal, state: PrologueState): 'none' | 'bag' | 'worn' {
  const id = state.guaranteedItemId;
  if (id === null) return 'none';
  const inv = inventory(sim.world);
  if (Object.values(inv.equipped).some((item) => item?.id === id)) return 'worn';
  return inv.items.some((item) => item?.id === id) ? 'bag' : 'none';
}

/** Spawns the guaranteed drop exactly at `(x, z)`, without scatter, and remembers its item id. */
export function spawnPrologueDrop(sim: SimInternal, item: Item, x: number, z: number): void {
  const e = sim.world.spawn(
    Drop({ what: 'item', amount: 1, tier: item.tier, item, age: 0 }),
    Position({ x, z }),
    PrevPosition({ x, z }),
  );
  emit(sim, {
    type: 'drop',
    entity: e as number,
    x,
    z,
    tier: item.tier,
    what: 'item',
    gear: item.kind === 'weapon' ? 'weapon' : 'armor',
  });
}

/**
 * Prologue state after death or a reload: finished steps stay finished. Without the drop in hand the
 * encounter starts again; with it, only wearing it is left to do.
 */
export function resumedPrologueState(sim: SimInternal, state: PrologueState): PrologueState {
  if (prologueDropHeld(sim, state) !== 'none') return { ...state, placesReached: 0 };
  const fresh = createPrologueState();
  return {
    ...fresh,
    step: state.step === 'move' || state.step === 'dash' ? state.step : 'combat',
    distanceMovedMeters: state.distanceMovedMeters,
    dashesTriggered: state.dashesTriggered,
  };
}

export function prologueStep(sim: SimInternal, spawnDrop: () => number): void {
  if (sim.traveled || !inActivePrologue(sim)) return;
  let state = sim.prologue as PrologueState;
  const advance = (event: PrologueEvent) => {
    state = advancePrologue(state, event);
  };

  const now = sim.player?.get(Position);
  const placesReached = Math.max(state.placesReached, now ? prologuePlacesReached(now) : 0);
  if (placesReached > state.placesReached) state = { ...state, placesReached };
  if (state.step === 'move') {
    const before = sim.player?.get(PrevPosition);
    if (now && before && sim.player?.has(Player)) {
      const moved = Math.hypot(now.x - before.x, now.z - before.z);
      if (moved > 0) advance({ type: 'move', distanceMeters: state.distanceMovedMeters + moved });
    }
  }
  // A dodge before the seam does not use the step up.
  if (!isOnPrologueRoute(state) && sim.events.some((e) => e.type === 'dodge')) advance({ type: 'dash' });

  if (!state.sampleItemSpawned) {
    const dead = PROLOGUE_TARGET_HOSTILES - sim.world.query(Enemy).length;
    if (dead > state.hostilesDefeated) {
      advance({ type: 'defeat_hostile', count: dead - state.hostilesDefeated });
    }
    if (state.sampleItemSpawned) state = { ...state, guaranteedItemId: spawnDrop() };
  }
  const held = prologueDropHeld(sim, state);
  if (held !== 'none') advance({ type: 'pickup_item' });
  if (held === 'worn') advance({ type: 'equip_item' });
  sim.prologue = state;

  const r = run(sim.world);
  if (r.exitOpen !== state.outpostGateOpen) {
    r.exitOpen = state.outpostGateOpen;
    sim.world.set(Run, r);
    if (r.exitOpen) emit(sim, { type: 'exitOpen', x: sim.level.exit.x, z: sim.level.exit.z });
  }
}
