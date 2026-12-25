/** Leaves a Zone of Sector I for Outpost I and keeps the floor for the next visit. */
import type { Sim } from '../../../world/sim';
import {
  type ExtractSector1ZoneResult,
  ensureSector1State,
  loadLevel,
  resolveHubDepth,
  setSector1Progress,
} from '../../flowState';
import type { SimInternal } from '../../internal';
import { getFloorCheckpoint, OUTPOST_1_HUB_ID, saveFloorCheckpoint } from '../../sectorProgress';

/**
 * Extracts from the active Sector 1 zone back to Outpost I, saving the player's current floor
 * as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector1Zone(sim: Sim): ExtractSector1ZoneResult {
  const s = sim as SimInternal;
  const s1 = ensureSector1State(s);
  const zoneId = s1.activeZoneId;
  const descent = s1.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s1.progress,
    };
  }

  const checkpointFloor = descent.extractionGateOpen ? 1 : descent.currentFloor;
  setSector1Progress(s, s1, saveFloorCheckpoint(s1.progress, zoneId, checkpointFloor));
  s1.dirty = true;
  const savedFloor = getFloorCheckpoint(s1.progress, zoneId);

  s1.activeZoneId = null;
  s1.descent = null;
  s1.bossEntity = null;
  s1.lastDescentEvents = [];

  loadLevel(s, 'hub', resolveHubDepth(OUTPOST_1_HUB_ID, 0));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s1.progress,
  };
}
