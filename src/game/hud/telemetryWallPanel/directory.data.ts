/** Names of the bosses and zones on the wall, and the old wing ids that map to zones. */

import {
  type Sector01ZoneId,
  SECTOR_01_ZONE_DIRECTORY as SIM_SECTOR_01_ZONE_DIRECTORY,
} from '../../../sim/npc/hubProgression';

export const TELEMETRY_WALL_SECTOR2_BOSS_NAMES = Object.freeze([
  'MONOLITH ARBITER',
  'COPPER-OXIDE PRIME',
  'AMBER MANIFOLD',
  'COBALT LEVIATHAN',
] as const);

export const TELEMETRY_WALL_BOSS_NAMES = Object.freeze([
  'THE RORSCHACH AUDITOR',
  'DECK-05 SOVEREIGN',
  'PRUSSIAN ARCHITECT',
] as const);

export const TELEMETRY_WALL_BOSS_NAME = TELEMETRY_WALL_BOSS_NAMES.join(' · ');

export interface TelemetryWallZoneMeta {
  readonly id: Sector01ZoneId;
  readonly code: string;
  readonly label: string;
  readonly bossName: string;
}

export const SECTOR_01_ZONE_DIRECTORY: Readonly<Record<Sector01ZoneId, TelemetryWallZoneMeta>> =
  SIM_SECTOR_01_ZONE_DIRECTORY;

export const LEGACY_WING_TO_ZONE: Readonly<Record<string, Sector01ZoneId>> = Object.freeze({
  wing_01_intake: 'corroded_noir',
  wing_02_conduit: 'subdeck_media',
  wing_03_sump: 'subdeck_media',
  wing_04_vault: 'cyanotype_vault',
  wing_05_capstone: 'cyanotype_vault',
});
