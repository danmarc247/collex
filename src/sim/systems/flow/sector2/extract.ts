/** Leaves a Zone of Sector II for Outpost II and keeps the floor for the next visit. */
import type { Sim } from '../../../world/sim';
import {
  type ExtractSector2ZoneResult,
  ensureSector2State,
  loadLevel,
  requireSector2Ops,
  resolveHubDepth,
  setSector2Progress,
} from '../../flowState';
import type { SimInternal } from '../../internal';
import { OUTPOST_2_HUB_ID } from '../../sectorProgress';

/**
 * Extracts from the active Sector 2 zone back to Outpost II (`hub_foundry`), saving the player's
 * current floor as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector2Zone(sim: Sim): ExtractSector2ZoneResult {
  const s = sim as SimInternal;
  const s2 = ensureSector2State(s);
  const zoneId = s2.activeZoneId;
  const descent = s2.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s2.progress,
    };
  }

  const ops2 = requireSector2Ops();
  const checkpointFloor = descent.extractionGateOpen ? 1 : descent.currentFloor;
  setSector2Progress(s, s2, ops2.saveFloorCheckpoint(s2.progress, zoneId, checkpointFloor));
  s2.dirty = true;
  const savedFloor = ops2.getFloorCheckpoint(s2.progress, zoneId);

  s2.activeZoneId = null;
  s2.descent = null;
  s2.zoneLevel = null;
  s2.bossLevel = null;
  s2.bossEntity = null;
  s2.lastDescentEvents = [];

  if (s.act2Hazards) {
    requireSector2Ops().resetAct2HazardExposure(s);
  }
  loadLevel(s, 'hub', resolveHubDepth(OUTPOST_2_HUB_ID, 1));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s2.progress,
  };
}
