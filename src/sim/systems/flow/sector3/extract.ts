/** Leaves a Zone of Sector III for Outpost III and keeps the floor for the next visit. */
import type { Sim } from '../../../world/sim';
import {
  type ExtractSector3ZoneResult,
  ensureSector3State,
  loadLevel,
  requireSector2Ops,
  requireSector3Ops,
  resolveHubDepth,
  setSector3Progress,
} from '../../flowState';
import type { SimInternal } from '../../internal';

/**
 * Extracts from the active Sector 3 zone back to Outpost III (`hub_gallery`), saving the player's
 * current floor as their resume checkpoint for the next deployment into that zone.
 */
export function extractSector3Zone(sim: Sim): ExtractSector3ZoneResult {
  const s = sim as SimInternal;
  const s3 = ensureSector3State(s);
  const zoneId = s3.activeZoneId;
  const descent = s3.descent;

  if (!zoneId || !descent) {
    return {
      ok: false,
      reason: 'no_active_zone_run',
      zoneId: null,
      savedFloor: null,
      progress: s3.progress,
    };
  }

  const ops3 = requireSector3Ops();
  const checkpointFloor = descent.extractionGateOpen ? 1 : descent.currentFloor;
  setSector3Progress(s, s3, ops3.saveFloorCheckpoint(s3.progress, zoneId, checkpointFloor));
  s3.dirty = true;
  const savedFloor = ops3.getFloorCheckpoint(s3.progress, zoneId);

  s3.activeZoneId = null;
  s3.descent = null;
  s3.zoneLevel = null;
  s3.bossLevel = null;
  s3.bossEntity = null;
  s3.lastDescentEvents = [];

  loadLevel(s, 'hub', resolveHubDepth(requireSector2Ops().outpost3HubId, 2));

  return {
    ok: true,
    zoneId,
    savedFloor,
    progress: s3.progress,
  };
}
