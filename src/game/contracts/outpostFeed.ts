/** The parts of the HUD state that only the outposts fill: the gate of Outposts II to V, and the services of Outposts III to V. */
import type { Sim } from '../../sim/world/sim';
import type { Narrator } from './narrator';
import { createOutpostGateFeed, type OutpostGateState } from './outpostGate';
import { createOutpostServicesFeed, type OutpostServices } from './outpostServices';

export interface OutpostFeed {
  readonly outpostGate: OutpostGateState | null;
  readonly outpostServices: OutpostServices | null;
}

export function createOutpostFeed(narrator: () => Narrator | null | undefined): (sim: Sim) => OutpostFeed {
  const gate = createOutpostGateFeed(narrator);
  const services = createOutpostServicesFeed();
  const out: { outpostGate: OutpostGateState | null; outpostServices: OutpostServices | null } = {
    outpostGate: null,
    outpostServices: null,
  };
  return (sim) => {
    out.outpostGate = gate(sim);
    out.outpostServices = services(sim);
    return out;
  };
}
