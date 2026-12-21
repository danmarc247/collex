import type { Sim } from '../sim/sim';
import { deployToSector } from '../sim/step';
import { travelToSectorHub } from '../sim/systems/flow';
import { createPrologueState } from '../sim/systems/prologueOnboarding';

/** "Skip to Sector I" for a character still in the tutorial: Skip Tutorial to the outpost, then deploy. */
export function deployPastPrologue(sim: Sim): void {
  sim.prologue = createPrologueState({ skipPrologue: true });
  travelToSectorHub(sim, 'projection_sanctuary');
  deployToSector(sim, 'tenement');
}
