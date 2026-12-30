import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT4_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector IV — Blueprint & Bleached Space
  hub_bleach: [
    ['crate', 'ph_b6_plastic_crate_01', 0.45],
    ['barrel', 'ph_b6_industrial_pastic_container', 1.1],
    ['barrel_red', 'ph_b7_jug_01', 0.85],
    ['dumpster', 'ph_b6_sledgehammer_01', 1.45],
    ['ac_unit', 'ph_b6_pipe_wrench', 0.75],
    ['terminal', 'ph_b7_pliers', 0.45],
    ['floodlight_stand', 'ph_b7_adjustable_wrench', 0.5],
    ['rubble', 'ph_b7_hatchet', 0.65],
  ],
  white_void: [
    ['crate', 'ph_b3_hand_truck', 1.3],
    ['barrel', 'ph_barrel_02', 1.05],
    ['barrel_red', 'ph_small_lpg_tank', 0.95],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_utility_box_01', 1.15],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1],
    ['floodlight_stand', 'ph_security_light', 1.35],
    ['rubble', 'ph_b4_cleaner_tin_01', 0.42],
  ],
  schematic_vellum: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35],
    ['barrel', 'ph_propane_tank', 1.1],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.9],
    ['dumpster', 'ph_b5_drawer_cabinet', 1.08],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'ph_b3_power_box_01', 1.02],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5],
    ['rubble', 'ph_concrete_road_barrier_02', 0.92],
  ],
  frost_monolith: [
    ['crate', 'ph_b3_metal_tool_chest', 0.84],
    ['barrel', 'ph_barrel_01', 1.05],
    ['barrel_red', 'ph_small_lpg_tank', 0.95],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_b5_old_military_compressor', 1.02],
    ['terminal', 'ph_utility_box_01', 1.18],
    ['floodlight_stand', 'ph_flood_light_single', 1.25],
    ['rubble', 'ph_b4_cement_bag', 0.35],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(4),
    props,
    loadedAtOrder,
    rosterModule: { ACT4_ENEMY_KINDS },
  };
}
