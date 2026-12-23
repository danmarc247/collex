import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector IV — Blueprint & Bleached Space
  hub_bleach: [
    ['crate', 'ph_b6_plastic_crate_01', 0.45, 0xd8dade],
    ['barrel', 'ph_b6_industrial_pastic_container', 1.1, 0xd4d6da],
    ['barrel_red', 'ph_b7_jug_01', 0.85, 0xcc3848],
    ['dumpster', 'ph_b6_sledgehammer_01', 1.45, 0xd2d4d8],
    ['ac_unit', 'ph_b6_pipe_wrench', 0.75, 0xd6d8dc],
    ['terminal', 'ph_b7_pliers', 0.45, 0xdadcde],
    ['floodlight_stand', 'ph_b7_adjustable_wrench', 0.5, 0xd8dade],
    ['rubble', 'ph_b7_hatchet', 0.65, 0xd0d2d6],
  ],
  white_void: [
    ['crate', 'ph_b3_hand_truck', 1.3, 0xd6d4da],
    ['barrel', 'ph_barrel_02', 1.05, 0xd2d0d6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc83850],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xceccd2],
    ['ac_unit', 'ph_utility_box_01', 1.15, 0xd4d2d8],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xd8d6dc],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xdad8de],
    ['rubble', 'ph_b4_cleaner_tin_01', 0.42, 0xd0ced4],
  ],
  schematic_vellum: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xd8d8d4],
    ['barrel', 'ph_propane_tank', 1.1, 0xd6d6d2],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.9, 0xc63442],
    ['dumpster', 'ph_b5_drawer_cabinet', 1.08, 0xd4d4d0],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xd8d8d4],
    ['terminal', 'ph_b3_power_box_01', 1.02, 0xdcdcd8],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xdadad0],
    ['rubble', 'ph_concrete_road_barrier_02', 0.92, 0xd0d0cc],
  ],
  frost_monolith: [
    ['crate', 'ph_b3_metal_tool_chest', 0.84, 0xc8d0da],
    ['barrel', 'ph_barrel_01', 1.05, 0xc4ccd6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84c42],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc0c8d2],
    ['ac_unit', 'ph_b5_old_military_compressor', 1.02, 0xc6ced8],
    ['terminal', 'ph_utility_box_01', 1.18, 0xccd4de],
    ['floodlight_stand', 'ph_flood_light_single', 1.25, 0xd0d8e2],
    ['rubble', 'ph_b4_cement_bag', 0.35, 0xc2cad4],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/act4BleachRoster');
  return {
    manifest: getSectorManifest(4),
    props,
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
