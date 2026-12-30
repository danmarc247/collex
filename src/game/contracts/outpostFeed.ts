/** The parts of the HUD state that only the outposts fill: the gate of Outposts II to V, the services of Outposts III to V, and the replay board. */
import type { Sim } from '../../sim/world/sim';
import type { Narrator } from './narrator';
import { createOutpostGateFeed, type OutpostGateState } from './outpostGate';
import { createOutpostServicesFeed, type OutpostServices } from './outpostServices';
import { createReplayBoardFeed, type ReplayBoardState } from './replayBoard';

export interface OutpostFeed {
  readonly outpostGate: OutpostGateState | null;
  readonly outpostServices: OutpostServices | null;
  readonly replayBoard: ReplayBoardState | null;
}

export function createOutpostFeed(narrator: () => Narrator | null | undefined): (sim: Sim) => OutpostFeed {
  const gate = createOutpostGateFeed(narrator);
  const services = createOutpostServicesFeed();
  const board = createReplayBoardFeed();
  const out: { -readonly [K in keyof OutpostFeed]: OutpostFeed[K] } = {
    outpostGate: null,
    outpostServices: null,
    replayBoard: null,
  };
  return (sim) => {
    out.outpostGate = gate(sim);
    out.outpostServices = services(sim);
    out.replayBoard = board(sim);
    return out;
  };
}
