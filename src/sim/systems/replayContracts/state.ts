/**
 * What a character keeps about replays: how many were finished and which contracts were cleared.
 * The chosen contract of an open run lives with the run itself (`zoneRuns.ts`).
 */
import { z } from 'zod';
import type { Sim } from '../../world/sim';
import { isContractId, offerOf, type ReplayFinish } from './types';

export interface ReplayContractsSave {
  /** Replays finished after the campaign was cleared, with or without a contract. */
  finished: number;
  /** Clears by offer id, for example `blackout` or `blackout+recursion`. */
  cleared: Record<string, number>;
}

const isOfferId = (id: string): boolean => {
  const parts = id.split('+');
  return parts.length <= 2 && parts.every(isContractId) && offerOf(parts.filter(isContractId)).id === id;
};

/** Damaged state is dropped as a whole: the board starts fresh and the character is untouched. */
export const ReplayContractsSchema = z.object({
  finished: z.number().int().min(0),
  cleared: z.record(z.string().refine(isOfferId, { error: 'unknown contract' }), z.number().int().min(1)),
});

type SimWithReplays = Sim & { replayContracts?: ReplayContractsSave };

/** Replays this character finished. Rivals, partners and repairs count their rotation with it. */
export const finishedReplays = (sim: Sim): number => (sim as SimWithReplays).replayContracts?.finished ?? 0;

/** How often exactly this offer was cleared; a pair does not count for its two halves. */
export const clearsOf = (sim: Sim, offerId: string): number =>
  (sim as SimWithReplays).replayContracts?.cleared[offerId] ?? 0;

type Listener = (sim: Sim, finish: ReplayFinish) => void;
const listeners = new Set<Listener>();

/**
 * Calls `listener` exactly once for every finished replay, when the Zone boss dies and after its rewards
 * were rolled. Register once at module load, like combat hooks. Returns the way to unregister.
 */
export function onReplayFinished(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Only `payCampaignKill` calls this: it pays a Zone boss once per run. */
export function finishReplay(sim: Sim, replay: Omit<ReplayFinish, 'finished'>): void {
  const s = sim as SimWithReplays;
  s.replayContracts ??= { finished: 0, cleared: {} };
  const state = s.replayContracts;
  state.finished++;
  if (replay.contracts.length > 0) {
    const { id } = offerOf(replay.contracts);
    state.cleared[id] = (state.cleared[id] ?? 0) + 1;
  }
  const finish = { zoneId: replay.zoneId, contracts: replay.contracts, finished: state.finished };
  for (const listener of listeners) listener(sim, finish);
}

export function replayContractsToSave(sim: Sim): ReplayContractsSave | undefined {
  const state = (sim as SimWithReplays).replayContracts;
  return state && state.finished > 0 ? structuredClone(state) : undefined;
}

export function applyReplayContracts(sim: Sim, save: ReplayContractsSave | undefined): void {
  (sim as SimWithReplays).replayContracts = save ? structuredClone(save) : undefined;
}
