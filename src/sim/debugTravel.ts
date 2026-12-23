import { SECTOR_CATALOG } from '../shared/sectorCatalog';
import { PROLOGUE_ZONE_ID } from './level/prologueCorridor';
import { enterFinale } from './systems/finaleRuntime';
import { deployRegisteredZone, loadLevel } from './systems/flow';
import { resumePrologue } from './systems/flow/prologue';
import type { SimInternal } from './systems/internal';
import { createPrologueState } from './systems/prologueOnboarding';

export function debugTravel(sim: SimInternal, destination: string) {
  sim.prologue = createPrologueState({ skipPrologue: destination !== PROLOGUE_ZONE_ID });
  const hub = Object.values(SECTOR_CATALOG).find((s) => s.hubTileset === destination);
  if (hub) loadLevel(sim, 'hub', hub.id - 1);
  else if (destination === PROLOGUE_ZONE_ID) resumePrologue(sim);
  else if (destination === SECTOR_CATALOG[5].finaleTileset)
    enterFinale(sim, { freeRoam: false, chapterTold: false, sovereignRisen: false });
  else return deployRegisteredZone(sim, destination, { ignoreZoneLocks: true, floorIndex: 1 });
  return true;
}
