/** Open and finished talks per operator, and the check of a stored list. */
import { z } from 'zod';
import type { HubNpcRole } from '../hubNpcs';
import { HUB_OPERATOR_IDS, type HubOperatorId } from './operators.data';

export interface OperatorDebriefEntry {
  readonly operatorId: HubOperatorId;
  readonly unreadTopics: readonly string[];
  readonly readTopics: readonly string[];
  readonly lastUnlockedRun: number;
  readonly lastClearedRun: number | null;
}

export interface DebriefTrackerState {
  readonly operators: Readonly<Record<HubOperatorId, OperatorDebriefEntry>>;
}

export interface OperatorDebriefBeaconSnapshot {
  readonly operatorId: HubOperatorId;
  readonly npcRole: HubNpcRole;
  readonly callsign: string;
  readonly displayName: string;
  readonly roleLabel: string;
  readonly bayLabel: string;
  readonly hasUnread: boolean;
  readonly unreadCount: number;
  readonly overheadMarker: '!' | null;
  readonly minimapPin: boolean;
  readonly unreadTopics: readonly string[];
  readonly readTopics: readonly string[];
  readonly lastUnlockedRun: number;
  readonly lastClearedRun: number | null;
}

export interface DebriefBeaconsSnapshot {
  readonly operators: Readonly<Record<HubOperatorId, OperatorDebriefBeaconSnapshot>>;
  readonly activeOperators: readonly HubOperatorId[];
  readonly totalUnread: number;
  readonly anyActive: boolean;
}

export const DebriefEntrySchema = z.object({
  operatorId: z.enum(HUB_OPERATOR_IDS),
  unreadTopics: z.array(z.string().min(1)),
  readTopics: z.array(z.string().min(1)),
  lastUnlockedRun: z.number().int().min(0),
  lastClearedRun: z.number().int().min(0).nullable(),
});

export const DebriefTrackerSchema = z.object({
  operators: z.object({
    pell: DebriefEntrySchema,
    solis: DebriefEntrySchema,
    kroll: DebriefEntrySchema,
  }),
});
