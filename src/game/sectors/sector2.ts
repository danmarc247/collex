import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector II — Foundry & Ferrofluid
  hub_foundry: [
    ['crate', 'ph_b7_bench_vice_01', 0.75, 0xc8beb0],
    ['barrel', 'grit_b2_oil_drum_cluster', 1.05, 0xc4b8a8],
    ['barrel_red', 'ph_b6_metal_jerrycan', 0.55, 0xccbfb0],
    ['dumpster', 'grit_b2_breaker_cabinet', 1.25, 0xbab0a2],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc2b6a6],
    ['terminal', 'ph_b7_adjustable_wrench', 0.5, 0xc4b8a8],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xcac0ae],
    ['rubble', 'ph_b6_pipe_wrench', 0.75, 0xb8aea0],
  ],
  sodium_lightbox: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82, 0xc6c0b6],
    ['barrel', 'ph_Barrel_02', 1.05, 0xc2bab0],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.92, 0xc84038],
    ['dumpster', 'ph_b3_hand_truck', 1.32, 0xbcb6ac],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xc0bab0],
    ['terminal', 'ph_b3_power_box_01', 1.02, 0xcac4b8],
    ['floodlight_stand', 'ph_flood_light_single', 1.25, 0xd0c8ba],
    ['rubble', 'ph_b4_cement_bag', 0.35, 0xbab4aa],
  ],
  ferrofluid_forge: [
    ['crate', 'ph_b3_metal_tool_chest', 0.84, 0xb8a292],
    ['barrel', 'ph_barrel_03', 1.05, 0xb49c8c],
    ['barrel_red', 'ph_barrel_stove', 1.08, 0xc86034],
    ['dumpster', 'ph_b4_worn_metal_rack', 1.45, 0xac988a],
    ['ac_unit', 'ph_b5_drill_press_01', 1.48, 0xb6a090],
    ['terminal', 'ph_b3_power_box_01', 1.04, 0xc0aa9a],
    ['floodlight_stand', 'ph_b5_hanging_industrial_lamp', 1.42, 0xc4ae9c],
    ['rubble', 'ph_b4_brass_blowtorch', 0.4, 0xb8a290],
  ],
  amber_dew: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82, 0xc4ac88],
    ['barrel', 'ph_propane_tank', 1.1, 0xc4aa86],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38, 0xc8986c],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xb69e7c],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32, 0xbea682],
    ['terminal', 'ph_b3_power_box_01', 1.02, 0xc8b28c],
    ['floodlight_stand', 'ph_b5_hanging_industrial_lamp', 1.42, 0xccb48e],
    ['rubble', 'ph_b4_brass_blowtorch', 0.4, 0xb8a07e],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const [rosterModule, hazardsModule] = await Promise.all([
    import('../../sim/enemies/act2FoundryRoster'),
    import('../../sim/systems/act2FoundryHazards'),
  ]);
  return {
    manifest: getSectorManifest(2),
    props,
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
    hazardsModule: hazardsModule as unknown as Record<string, unknown>,
  };
}
