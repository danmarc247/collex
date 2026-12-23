import { SECTOR_CATALOG } from '../shared/sectorCatalog';
import { PROLOGUE_ZONE_ID } from './level/prologueCorridor';
import { enterFinale } from './systems/finaleRuntime';
import {
  deployLateZone,
  deploySector1Zone,
  deploySector2Zone,
  deploySector3Zone,
  loadLevel,
} from './systems/flow';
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
  else {
    const options = { ignoreZoneLocks: true, floorIndex: 1 };
    const matches = (id: string) => id === destination;
    const first = SECTOR_CATALOG[1].zoneTilesets.find(matches);
    if (first) return deploySector1Zone(sim, first, options).ok;
    const second = SECTOR_CATALOG[2].zoneTilesets.find(matches);
    if (second) return deploySector2Zone(sim, second, options).ok;
    const third = SECTOR_CATALOG[3].zoneTilesets.find(matches);
    if (third) return deploySector3Zone(sim, third, options).ok;
    return deployLateZone(sim, destination, options).ok;
  }
  return true;
}
