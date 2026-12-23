export const ACT2_FOUNDRY_STEP_SECONDS = 1 / 60;
export const ACT2_FOUNDRY_TICK_HZ = 60;

export const ACT2_FOUNDRY_ZONE_IDS = [
  'hub_foundry',
  'sodium_lightbox',
  'ferrofluid_forge',
  'amber_dew',
] as const;
export type Act2FoundryZoneId = (typeof ACT2_FOUNDRY_ZONE_IDS)[number];

export function round4(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}
