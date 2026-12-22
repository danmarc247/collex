/** Outpost II (`hub_foundry`): zones of the diorama and targets of the floor conduits. */

export type Sector02DioramaZoneId = 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew';

export interface Sector02DioramaZoneSpec {
  readonly id: Sector02DioramaZoneId;
  readonly label: string;
  readonly bossName: string;
  readonly accentColor: number;
}

export const SECTOR_02_ZONE_COUNT = 3;

export const SECTOR_02_DIORAMA_ZONES: readonly Sector02DioramaZoneSpec[] = Object.freeze([
  Object.freeze({
    id: 'sodium_lightbox',
    label: 'Sodium Lightbox',
    bossName: 'MONOLITH ARBITER',
    accentColor: 0xffb347,
  }),
  Object.freeze({
    id: 'ferrofluid_forge',
    label: 'Ferrofluid Forge',
    bossName: 'COPPER-OXIDE PRIME',
    accentColor: 0x18e0d0,
  }),
  Object.freeze({
    id: 'amber_dew',
    label: 'Amber Dew',
    bossName: 'AMBER MANIFOLD',
    accentColor: 0xff5a1f,
  }),
]);

export const FOUNDRY_CONDUIT_TARGETS: ReadonlyArray<{ cellX: number; cellZ: number; color: number }> = [
  { cellX: 8.5, cellZ: 3.5, color: 0xffb347 }, // merchant
  { cellX: 24.5, cellZ: 3.5, color: 0x18e0d0 }, // vending / stash
  { cellX: 40.5, cellZ: 3.5, color: 0x18e0d0 }, // supervisor
  { cellX: 8.5, cellZ: 28.5, color: 0xff6a1f }, // gaffer / furnace calibrator
  { cellX: 24.5, cellZ: 28.5, color: 0xc8922a }, // proptable / armor smith
  { cellX: 40.5, cellZ: 28.5, color: 0xd1123f }, // dubbing / proving console
  { cellX: 50.5, cellZ: 15.5, color: 0x18e0d0 }, // gate
];
