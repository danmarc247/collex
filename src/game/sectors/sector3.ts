import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector III — Gallery & Optic
  hub_gallery: [
    ['crate', 'ph_b3_metal_tool_chest', 1.15, 0xbab4c8],
    ['barrel', 'ph_b6_metal_jerrycan', 0.55, 0xb6b0c4],
    ['barrel_red', 'grit_b2_oil_drum_cluster', 1.05, 0xc4384c],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xaea8ba],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xb8b2c6],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25, 0xc2bcd0],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xc4bed2],
    ['rubble', 'ph_b7_screwdriver', 0.35, 0xb0aab8],
  ],
  bloom_gallery: [
    ['crate', 'ph_b3_hand_truck', 1.3, 0xbab2cc],
    ['barrel', 'ph_barrel_01', 1.05, 0xb4acc6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc83854],
    ['dumpster', 'ph_b5_steel_frame_shelves_02', 1.52, 0xb2aac4],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xb8b0ca],
    ['terminal', 'ph_television_02', 0.95, 0xc2bad4],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc8c0d8],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xaea6be],
  ],
  triptych_monolith: [
    ['crate', 'ph_b3_hand_truck', 1.32, 0xbec0c8],
    ['barrel', 'ph_barrel_02', 1.05, 0xb8bac2],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38, 0xc2c4cc],
    ['dumpster', 'ph_b5_steel_frame_shelves_02', 1.52, 0xb0b2ba],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xbabcc4],
    ['terminal', 'ph_television_02', 0.95, 0xc6c8d0],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xc8cad2],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xb2b4bc],
  ],
  polarized_prism: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82, 0xc0b0ba],
    ['barrel', 'ph_propane_tank', 1.1, 0xb8a8b2],
    ['barrel_red', 'ph_b3_portable_welding_cart', 1.38, 0xc49ea8],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xb0a0aa],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xbaacb6],
    ['terminal', 'ph_b3_power_box_01', 1.04, 0xc4b4be],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc8b8c2],
    ['rubble', 'ph_b4_bolt_cutters_01', 0.76, 0xb4a4ae],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/act3GalleryRoster');
  return {
    manifest: getSectorManifest(3),
    props,
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
