/** Zones and wings of Sector I, as the telemetry wall counts them. */
export const SECTOR_01_TOTAL_ZONES = 3;

export const SECTOR_01_ZONE_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;

export type Sector01ZoneId = (typeof SECTOR_01_ZONE_IDS)[number];

export interface Sector01ZoneDescriptor {
  readonly id: Sector01ZoneId;
  readonly code: string;
  readonly label: string;
  readonly bossName: string;
}

export const SECTOR_01_ZONE_DIRECTORY: Readonly<Record<Sector01ZoneId, Sector01ZoneDescriptor>> =
  Object.freeze({
    corroded_noir: Object.freeze({
      id: 'corroded_noir',
      code: 'Z-01',
      label: 'CORRODED NOIR',
      bossName: 'THE RORSCHACH AUDITOR',
    }),
    subdeck_media: Object.freeze({
      id: 'subdeck_media',
      code: 'Z-02',
      label: 'SUBDECK MEDIA',
      bossName: 'DECK-05 SOVEREIGN',
    }),
    cyanotype_vault: Object.freeze({
      id: 'cyanotype_vault',
      code: 'Z-03',
      label: 'CYANOTYPE VAULT',
      bossName: 'PRUSSIAN ARCHITECT',
    }),
  });

export const SECTOR_01_TOTAL_WINGS = 5;

export const SECTOR_01_WING_IDS = [
  'wing_01_intake',
  'wing_02_conduit',
  'wing_03_sump',
  'wing_04_vault',
  'wing_05_capstone',
] as const;

export type Sector01WingId = (typeof SECTOR_01_WING_IDS)[number];

export const LEGACY_WING_TO_ZONE: Readonly<Record<Sector01WingId, Sector01ZoneId>> = Object.freeze({
  wing_01_intake: 'corroded_noir',
  wing_02_conduit: 'subdeck_media',
  wing_03_sump: 'subdeck_media',
  wing_04_vault: 'cyanotype_vault',
  wing_05_capstone: 'cyanotype_vault',
});
