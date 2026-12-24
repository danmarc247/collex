export const ACT2_FOUNDRY_ZONE_IDS = [
  'hub_foundry',
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
] as const;
export type Act2FoundryZoneId = (typeof ACT2_FOUNDRY_ZONE_IDS)[number];

export { round4 } from '../../math/rounding';
