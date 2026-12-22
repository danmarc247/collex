import type { StationKind } from '../../sim/level';
import { NPC_METADATA } from '../../sim/npc/hubRoutines/schedules.data';

export const operatorNames: Partial<Record<StationKind, string>> = {
  merchant: NPC_METADATA.pell.displayName,
  gaffer: NPC_METADATA.solis.displayName,
  supervisor: NPC_METADATA.kroll.displayName,
};
