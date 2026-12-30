/** The replay of the loaded floor. It stays readable after the boss died, until the level changes. */
import type { Level } from '../../level';
import type { Sim } from '../../world/sim';
import type { ActiveReplay, ContractId } from './types';

type SimWithReplay = Sim & { replayFloor?: { readonly level: Level; readonly replay: ActiveReplay } };

/** `level` is the floor about to be entered, so the encounter changes can already ask. */
export function setReplayFloor(sim: Sim, level: Level, replay: ActiveReplay | null): void {
  (sim as SimWithReplay).replayFloor = replay ? { level, replay } : undefined;
}

/** The scaled replay being played, with or without a contract; null in first clears and outposts. */
export function activeReplay(sim: Sim): ActiveReplay | null {
  const floor = (sim as SimWithReplay).replayFloor;
  return floor && floor.level === sim.level ? floor.replay : null;
}

/** True in any Zone replay after the campaign was cleared, with or without a contract. */
export const isScaledReplay = (sim: Sim): boolean => activeReplay(sim) !== null;

/** The replay with its contracts, or null when none was chosen. */
export function activeContract(sim: Sim): ActiveReplay | null {
  const replay = activeReplay(sim);
  return replay && replay.contracts.length > 0 ? replay : null;
}

export const hasContract = (sim: Sim, id: ContractId): boolean =>
  activeReplay(sim)?.contracts.includes(id) ?? false;
