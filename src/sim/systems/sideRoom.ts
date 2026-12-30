/**
 * What the side room of a replay asks for (`level/placement/sideRoom.ts` places it).
 * Breach: its guards die. Defence: start it, then hold the ground. Salvage: start it, then stay beside it.
 * The noise wakes packs that are on the floor anyway: no enemy, no item and no XP is added, and leaving
 * costs nothing. It pays materials once per run of the Zone.
 */
import type { PointOfInterest } from '../level';
import { Enemy, Health, Position } from '../world/traits';
import { payCampaignContainer } from './campaignXp';
import { wakePack } from './combat';
import type { SimInternal } from './internal';
import { spawnDrops } from './loot';

export const SIDE_ROOM = {
  defence: { holdSteps: 600, radius: 5, wakeAt: [0, 300] },
  salvage: { holdSteps: 240, radius: 2.2, wakeAt: [0] },
  /** A pack farther away than this does not hear it, in metres. */
  heard: 40,
  pay: { tape: 4, stim: 1 },
} as const;

type SideRoomKind = 'breach' | 'defence' | 'salvage';
/** Kinds the player starts with the interact key and then has to stay at. */
type HeldKind = Exclude<SideRoomKind, 'breach'>;

export const isSideRoom = (kind: PointOfInterest['kind']): kind is SideRoomKind =>
  kind === 'breach' || kind === 'defence' || kind === 'salvage';
export const isHeld = (kind: PointOfInterest['kind']): kind is HeldKind =>
  kind === 'defence' || kind === 'salvage';

export interface SideRoomState {
  readonly spec: PointOfInterest;
  used: boolean;
  /** Steps held so far; null until the player starts it. */
  held: number | null;
}

/** Share of the work that is done, 0 to 1 in steps of 5 %, so that the HUD does not redraw every step. */
export const sideRoomProgress = ({ spec, held, used }: SideRoomState): number =>
  used
    ? 1
    : held === null || !isHeld(spec.kind)
      ? 0
      : Math.floor((held / SIDE_ROOM[spec.kind].holdSteps) * 20) / 20;

/** From how far the player reads it: from anywhere in the ring once the work runs. */
export const sideRoomReach = ({ spec, held }: SideRoomState, reach: number): number =>
  held !== null && isHeld(spec.kind) ? SIDE_ROOM[spec.kind].radius : reach;

/** Wakes the nearest sleeping pack in earshot, alone. */
function wakeNearest(sim: SimInternal, { x, z }: PointOfInterest): void {
  let pack: number | null = null;
  let nearest: number = SIDE_ROOM.heard;
  for (const e of sim.world.query(Enemy, Position, Health)) {
    const [enemy, at, health] = [e.get(Enemy), e.get(Position), e.get(Health)];
    if (!enemy || !at || !health || enemy.awake || health.hp <= 0) continue;
    const d = Math.hypot(at.x - x, at.z - z);
    if (d >= nearest) continue;
    nearest = d;
    pack = enemy.pack;
  }
  if (pack !== null) wakePack(sim, pack, 1);
}

function pay(sim: SimInternal, state: SideRoomState): void {
  const { spec } = state;
  state.used = true;
  if (!payCampaignContainer(sim, spec.prop)) return;
  spawnDrops(sim, spec.x, spec.z, [
    { what: 'tape', amount: SIDE_ROOM.pay.tape, tier: 0, item: null },
    { what: 'stim', amount: SIDE_ROOM.pay.stim, tier: 0, item: null },
  ]);
}

/**
 * Once per step while the side room is unused and the game is played. `distance` is the player's, `start`
 * is true when the interact key was meant for it. Stepping away only pauses the work.
 */
export function sideRoomStep(
  sim: SimInternal,
  state: SideRoomState,
  input: { readonly distance: number; readonly start: boolean; readonly guarded: boolean },
): void {
  const { kind } = state.spec;
  if (!isHeld(kind)) {
    if (!input.guarded) pay(sim, state);
    return;
  }
  const rule = SIDE_ROOM[kind];
  if (state.held === null) {
    if (!input.start) return;
    state.held = 0;
  } else if (input.distance > rule.radius) return;
  if (rule.wakeAt.some((step) => step === state.held)) wakeNearest(sim, state.spec);
  state.held++;
  if (state.held >= rule.holdSteps) pay(sim, state);
}
