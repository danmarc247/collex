import type { Sim } from '../sim/sim';
import { deployToSector } from '../sim/step';
import { deploySector1Zone, travelToSectorHub } from '../sim/systems/flow';
import { createPrologueState } from '../sim/systems/prologueOnboarding';
import { buildSector1GateState } from './contracts/sector1Gate';

/** "Skip to Sector I" for a character still in the tutorial: Skip Tutorial to the outpost, then its gate. */
export function deployPastPrologue(sim: Sim): void {
  sim.prologue = createPrologueState({ skipPrologue: true });
  travelToSectorHub(sim, 'projection_sanctuary');
  if (!deploySector1Zone(sim, buildSector1GateState(sim).suggestedZoneId).ok) deployToSector(sim, 'tenement');
}
