import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector V — Signal Collapse
  hub_collapse: [
    ['crate', 'ph_b7_bench_vice_01', 0.75, 0xb6b8c0],
    ['barrel', 'ph_b6_industrial_pastic_container', 1.1, 0xb2b4bc],
    ['barrel_red', 'ph_b6_metal_jerrycan', 0.55, 0xc2c4cc],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05, 0xa8aaae],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xb4b6be],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25, 0xc0c2ca],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xc4c6ce],
    ['rubble', 'ph_b7_screwdriver', 0.35, 0xaaacb4],
  ],
  splintered_web: [
    ['crate', 'ph_b4_ammo_box', 0.48, 0xb2b6be],
    ['barrel', 'ph_barrel_03', 1.05, 0xb0b4bc],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc82e40],
    ['dumpster', 'ph_trashbag', 0.78, 0xa4a8b0],
    ['ac_unit', 'ph_b5_old_military_compressor', 1.02, 0xb2b6be],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xbec4cc],
    ['floodlight_stand', 'ph_flood_light_single', 1.25, 0xc2c6ce],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xaaaeb6],
  ],
  astrolabe_abyss: [
    ['crate', 'ph_b3_industrial_storage_cart', 1.28, 0xb4bed0],
    ['barrel', 'ph_propane_tank', 1.1, 0xb0bacc],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84044],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xa8b2c4],
    ['ac_unit', 'ph_b3_power_box_01', 1.02, 0xb2bcd0],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xc0cae0],
    ['floodlight_stand', 'ph_flood_light_single', 1.25, 0xc4cee2],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xaab4c6],
  ],
  synaptic_cortex: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82, 0xc0b8a8],
    ['barrel', 'ph_barrel_01', 1.05, 0xb8b0a0],
    ['barrel_red', 'ph_barrel_stove', 1.08, 0xc85434],
    ['dumpster', 'ph_b3_industrial_storage_cart', 1.28, 0xaea698],
    ['ac_unit', 'ph_b3_portable_generator', 0.78, 0xb8b0a0],
    ['terminal', 'ph_b3_power_box_01', 1.02, 0xc4bca8],
    ['floodlight_stand', 'ph_b5_industrial_caged_sconce', 0.68, 0xc8c0ae],
    ['rubble', 'ph_b4_can_rusted', 0.42, 0xb2aa9a],
  ],
  wet_room_finale: [
    ['crate', 'ph_b6_plastic_crate_01', 0.85, 0xb6b8be],
    ['barrel', 'ph_barrel_02', 1.05, 0xb0b2b8],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.92, 0xc82c3e],
    ['dumpster', 'ph_trashbag', 0.78, 0xa6a8ae],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32, 0xb4b6bc],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xc0c4cc],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2, 0xc6cad2],
    ['rubble', 'ph_b5_wet_floor_sign_01', 0.78, 0xbec0c2],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/act5CollapseRoster');
  return {
    manifest: getSectorManifest(5),
    props,
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
