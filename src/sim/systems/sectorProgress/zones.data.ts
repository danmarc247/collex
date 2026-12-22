/** Outposts, Zones, gate states, floors and names of Sector I. */
import type { HubId } from '../../level/hubs/types';

export const HUB_IDS = [
  'projection_sanctuary',
  'hub_foundry',
  'hub_gallery',
  'hub_bleach',
  'hub_collapse',
] as const satisfies readonly HubId[];

export const OUTPOST_1_HUB_ID: HubId = 'projection_sanctuary';
export const OUTPOST_2_HUB_ID: HubId = 'hub_foundry';

export const SECTOR1_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneId = (typeof SECTOR1_ZONE_IDS)[number];

export const ZONE_CLEARANCE_STATUSES = ['uncleared', 'in_progress', 'cleared'] as const;
export type ZoneClearanceStatus = (typeof ZONE_CLEARANCE_STATUSES)[number];

export const OUTPOST2_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost2GateState = (typeof OUTPOST2_GATE_STATES)[number];

export const AWAITING_EXIT_LORE_PROMPT =
  'Complete Vesper Kroll transit authorization & Outpost-04 telemetry seal before departing to Outpost II.';

export const SECTOR1_ZONE_MAX_FLOORS: Readonly<Record<Sector1ZoneId, number>> = Object.freeze({
  corroded_noir: 3,
  subdeck_media: 4,
  cyanotype_vault: 5,
});

export const SECTOR1_ZONE_LABELS: Readonly<Record<Sector1ZoneId, string>> = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
});
