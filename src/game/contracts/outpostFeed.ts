/** The parts of the HUD state that only the outposts fill: the gate of Outposts II to V, and the services of Outpost IV. */
import type { Sim } from '../../sim/sim';
import type { Narrator } from './narrator';
import { createOutpost4Feed, type Outpost4Services } from './outpost4';
import { createOutpostGateFeed, type OutpostGateState } from './outpostGate';

export interface OutpostFeed {
  readonly outpostGate: OutpostGateState | null;
  readonly outpost4: Outpost4Services | null;
}

export function createOutpostFeed(narrator: () => Narrator | null | undefined): (sim: Sim) => OutpostFeed {
  const gate = createOutpostGateFeed(narrator);
  const services = createOutpost4Feed();
  return (sim) => ({ outpostGate: gate(sim), outpost4: services(sim) });
}
