/** Zones of Sector 01: ids, states and names. */

export const SECTOR_1_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneId = (typeof SECTOR_1_ZONE_IDS)[number];
export type Sector1ZoneStatus = 'uncleared' | 'in_progress' | 'cleared';

export const SECTOR_1_ZONE_LABELS: Readonly<Record<Sector1ZoneId, string>> = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
});

export function defaultZoneLabel(zoneId: string): string {
  if (zoneId in SECTOR_1_ZONE_LABELS) {
    return SECTOR_1_ZONE_LABELS[zoneId as Sector1ZoneId];
  }
  return zoneId.replaceAll('_', ' ').toUpperCase();
}
