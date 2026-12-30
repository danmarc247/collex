import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT2_ENEMY_KINDS } from '../../sim/enemies';
import { ACT2_FOUNDRY_ZONE_IDS } from '../../sim/systems';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector II — Foundry & Ferrofluid
  hub_foundry: [
    ['crate', 'ph_b7_bench_vice_01', 0.75],
    ['barrel', 'grit_b2_oil_drum_cluster', 1.05],
    ['barrel_red', 'ph_b6_metal_jerrycan', 0.55],
    ['dumpster', 'grit_b2_breaker_cabinet', 1.25],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'ph_b7_adjustable_wrench', 0.5],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1],
    ['rubble', 'ph_b6_pipe_wrench', 0.75],
  ],
  sodium_lightbox: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82],
    ['barrel', 'ph_barrel_02', 1.05],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.92],
    ['dumpster', 'ph_b3_hand_truck', 1.32],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1],
    ['terminal', 'ph_b3_power_box_01', 1.02],
    ['floodlight_stand', 'ph_flood_light_single', 1.25],
    ['rubble', 'ph_b4_cement_bag', 0.35],
  ],
  ferrofluid_forge: [
    ['crate', 'ph_b3_metal_tool_chest', 0.84],
    ['barrel', 'ph_barrel_03', 1.05],
    ['barrel_red', 'ph_barrel_stove', 1.08],
    ['dumpster', 'ph_b4_worn_metal_rack', 1.45],
    ['ac_unit', 'ph_b5_drill_press_01', 1.48],
    ['terminal', 'ph_b3_power_box_01', 1.04],
    ['floodlight_stand', 'ph_b5_hanging_industrial_lamp', 1.42],
    ['rubble', 'ph_b4_brass_blowtorch', 0.4],
  ],
  amber_dew: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82],
    ['barrel', 'ph_propane_tank', 1.1],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32],
    ['terminal', 'ph_b3_power_box_01', 1.02],
    ['floodlight_stand', 'ph_b5_hanging_industrial_lamp', 1.42],
    ['rubble', 'ph_b4_brass_blowtorch', 0.4],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(2),
    props,
    loadedAtOrder,
    rosterModule: { ACT2_ENEMY_KINDS },
    hazardsModule: { ACT2_FOUNDRY_ZONE_IDS },
  };
}
