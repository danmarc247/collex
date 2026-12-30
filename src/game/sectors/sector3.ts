import { getSectorManifest } from '../../engine/sectors/manifests';
import { ACT3_ENEMY_KINDS } from '../../sim/enemies';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector III — Gallery & Optic
  hub_gallery: [
    ['crate', 'ph_b3_metal_tool_chest', 1.15],
    ['barrel', 'ph_b6_metal_jerrycan', 0.55],
    ['barrel_red', 'grit_b2_oil_drum_cluster', 1.05],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1],
    ['rubble', 'ph_b7_screwdriver', 0.35],
  ],
  bloom_gallery: [
    ['crate', 'ph_b3_hand_truck', 1.3],
    ['barrel', 'ph_barrel_01', 1.05],
    ['barrel_red', 'ph_small_lpg_tank', 0.95],
    ['dumpster', 'ph_b5_steel_frame_shelves_02', 1.52],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1],
    ['terminal', 'ph_television_02', 0.95],
    ['floodlight_stand', 'ph_security_light', 1.35],
    ['rubble', 'ph_water_manhole_cover', 0.14],
  ],
  triptych_monolith: [
    ['crate', 'ph_b3_hand_truck', 1.32],
    ['barrel', 'ph_barrel_02', 1.05],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38],
    ['dumpster', 'ph_b5_steel_frame_shelves_02', 1.52],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'ph_television_02', 0.95],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5],
    ['rubble', 'ph_concrete_road_barrier', 0.95],
  ],
  polarized_prism: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82],
    ['barrel', 'ph_propane_tank', 1.1],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38],
    ['dumpster', 'ph_metal_trash_can', 0.95],
    ['ac_unit', 'ph_utility_box_02', 1.15],
    ['terminal', 'ph_b3_power_box_01', 1.04],
    ['floodlight_stand', 'ph_security_light', 1.35],
    ['rubble', 'ph_b4_bolt_cutters_01', 0.76],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  return {
    manifest: getSectorManifest(3),
    props,
    loadedAtOrder,
    rosterModule: { ACT3_ENEMY_KINDS },
  };
}
