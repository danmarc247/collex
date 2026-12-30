import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT5_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector V — Signal Collapse
  hub_collapse: [
    ['crate', 'ph_b7_bench_vice_01', 0.75],
    ['barrel', 'ph_b6_industrial_pastic_container', 1.1],
    ['barrel_red', 'ph_b6_metal_jerrycan', 0.55],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1],
    ['rubble', 'ph_b7_screwdriver', 0.35],
  ],
  splintered_web: [
    ['crate', 'ph_b4_ammo_box', 0.48],
    ['barrel', 'ph_barrel_03', 1.05],
    ['barrel_red', 'ph_small_lpg_tank', 0.95],
    ['dumpster', 'ph_trashbag', 0.78],
    ['ac_unit', 'ph_b5_old_military_compressor', 1.02],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1],
    ['floodlight_stand', 'ph_flood_light_single', 1.25],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95],
  ],
  astrolabe_abyss: [
    ['crate', 'ph_b3_industrial_storage_cart', 1.28],
    ['barrel', 'ph_propane_tank', 1.1],
    ['barrel_red', 'ph_small_lpg_tank', 0.95],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_b3_power_box_01', 1.02],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05],
    ['floodlight_stand', 'ph_flood_light_single', 1.25],
    ['rubble', 'ph_water_manhole_cover', 0.14],
  ],
  synaptic_cortex: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82],
    ['barrel', 'ph_barrel_01', 1.05],
    ['barrel_red', 'ph_barrel_stove', 1.08],
    ['dumpster', 'ph_b3_industrial_storage_cart', 1.28],
    ['ac_unit', 'ph_b3_portable_generator', 0.78],
    ['terminal', 'ph_b3_power_box_01', 1.02],
    ['floodlight_stand', 'ph_b5_industrial_caged_sconce', 0.68],
    ['rubble', 'ph_b4_can_rusted', 0.42],
  ],
  wet_room_finale: [
    ['crate', 'ph_b6_plastic_crate_01', 0.85],
    ['barrel', 'ph_barrel_02', 1.05],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.92],
    ['dumpster', 'ph_trashbag', 0.78],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2],
    ['rubble', 'ph_b5_wet_floor_sign_01', 0.78],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(5),
    props,
    loadedAtOrder,
    rosterModule: { ACT5_ENEMY_KINDS },
  };
}
