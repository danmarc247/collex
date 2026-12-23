import { getSectorManifest } from '../../engine/sectors/manifests';
import type { LoadedSectorBundle, SectorProps } from './types';

export const props = {
  // Sector I — Surface & Sub-Deck
  projection_sanctuary: [
    ['crate', 'ph_b3_metal_tool_chest', 1.15, 0xb8c0c8],
    ['barrel', 'ph_b6_metal_jerrycan', 0.55, 0xb6c0c8],
    ['barrel_red', 'ph_b6_metal_jerrycan', 0.55, 0xc83844],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05, 0xb2bac2],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xbcc4cc],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25, 0xb8ccd6],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xc0c8d0],
    ['rubble', 'grit_b2_rebar_barricade', 0.95, 0xb0b6be],
  ],
  corroded_noir: [
    ['crate', 'ph_b8_plastic_crate_02', 0.62, 0xa8aeb4],
    ['barrel', 'ph_barrel_01', 1.05, 0x9ea4ac],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc83242],
    ['dumpster', 'grit_noir_sump_pump', 1.18, 0x989ea6],
    ['ac_unit', 'grit_noir_conduit_junction', 1.08, 0xa0a6ae],
    ['terminal', 'grit_noir_callbox', 1.28, 0xb0b8c0],
    ['floodlight_stand', 'ph_flood_light_single', 1.25, 0xbec4cc],
    ['rubble', 'grit_b2_rebar_barricade', 0.92, 0x969aa0],
  ],
  subdeck_media: [
    ['crate', 'ph_b3_hand_truck', 1.3, 0xb8c2cc],
    ['barrel', 'ph_barrel_02', 1.05, 0xb4bec8],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.9, 0xc83c48],
    ['dumpster', 'ph_trashbag', 0.78, 0xa4acb4],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32, 0xb4bcc4],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xc0ccd8],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc0cad4],
    ['rubble', 'ph_b5_wet_floor_sign_01', 0.78, 0xc2c6c0],
  ],
  cyanotype_vault: [
    ['crate', 'ph_b3_industrial_storage_cart', 1.28, 0xb2c6de],
    ['barrel', 'ph_barrel_01', 1.05, 0xaac0da],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84050],
    ['dumpster', 'ph_b5_drawer_cabinet', 1.08, 0xaabed6],
    ['ac_unit', 'ph_b3_power_box_01', 1.02, 0xb0c4dc],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xc0d2ea],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc4d4ec],
    ['rubble', 'ph_concrete_road_barrier', 0.92, 0xa8bed8],
  ],
} satisfies SectorProps;

/** Attach gameplay metadata to this sector’s visual assets on activation. */
export async function loadSectorBundle(loadedAtOrder = 0): Promise<LoadedSectorBundle> {
  const rosterModule = await import('../../sim/enemies/roster');
  return {
    manifest: getSectorManifest(1),
    props,
    loadedAtOrder,
    rosterModule: rosterModule as unknown as Record<string, unknown>,
  };
}
