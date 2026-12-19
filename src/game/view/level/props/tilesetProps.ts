/**
 * Per-tileset Poly Haven CC0 prop mappings for all 16 regional zones (Installments I-V) and 5 Outposts.
 *
 * Keeps the 8 gameplay `PropKind` slots (`crate`, `barrel`, `barrel_red`, `dumpster`, `ac_unit`,
 * `terminal`, `floodlight_stand`, `rubble`) so simulation rules, collision, and breakable drops stay
 * invariant while visual silhouettes and materials track each regional ecosystem.
 */
import type { PropKind } from '../../../../sim/level/schema';
import type { TilesetId, TilesetSpec } from '../tilesets';

export type PropSpec = [PropKind, string, number, number];

const TILESET_PROPS: Record<TilesetId, readonly PropSpec[]> = {
  // Installment I — Surface & Sub-Deck
  projection_sanctuary: [
    ['crate', 'ph_b6_wooden_military_crate', 1.15, 0xb8c0c8],
    ['barrel', 'ph_b6_metal_jerrycan', 0.55, 0xb6c0c8],
    ['barrel_red', 'ph_b7_metal_jerrycan', 0.55, 0xc83844],
    ['dumpster', 'grit_b2_oil_drum_cluster', 1.05, 0xb2bac2],
    ['ac_unit', 'grit_b2_exhaust_manifold', 0.65, 0xbcc4cc],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25, 0xb8ccd6],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xc0c8d0],
    ['rubble', 'grit_b2_rebar_barricade', 0.95, 0xb0b6be],
  ],
  corroded_noir: [
    ['crate', 'ph_b8_plastic_crate_02', 0.62, 0xa8aeb4],
    ['barrel', 'ph_Barrel_01', 1.05, 0x9ea4ac],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc83242],
    ['dumpster', 'grit_noir_sump_pump', 1.18, 0x989ea6],
    ['ac_unit', 'grit_noir_conduit_junction', 1.08, 0xa0a6ae],
    ['terminal', 'grit_noir_callbox', 1.28, 0xb0b8c0],
    ['floodlight_stand', 'ph_b5_flood_lights', 1.25, 0xbec4cc],
    ['rubble', 'grit_b2_rebar_barricade', 0.92, 0x969aa0],
  ],
  subdeck_media: [
    ['crate', 'ph_b3_hand_truck', 1.3, 0xb8c2cc],
    ['barrel', 'ph_Barrel_02', 1.05, 0xb4bec8],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.9, 0xc83c48],
    ['dumpster', 'ph_trashbag', 0.78, 0xa4acb4],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32, 0xb4bcc4],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xc0ccd8],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc0cad4],
    ['rubble', 'ph_b5_WetFloorSign_01', 0.78, 0xc2c6c0],
  ],
  cyanotype_vault: [
    ['crate', 'ph_b3_industrial_storage_cart', 1.28, 0xb2c6de],
    ['barrel', 'ph_Barrel_01', 1.05, 0xaac0da],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84050],
    ['dumpster', 'ph_b5_drawer_cabinet', 1.08, 0xaabed6],
    ['ac_unit', 'ph_b3_power_box_01', 1.02, 0xb0c4dc],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xc0d2ea],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc4d4ec],
    ['rubble', 'ph_concrete_road_barrier', 0.92, 0xa8bed8],
  ],

  // Installment II — Foundry & Ferrofluid
  hub_foundry: [
    ['crate', 'ph_b7_bench_vice_01', 0.75, 0xc8beb0],
    ['barrel', 'grit_b2_oil_drum_cluster', 1.05, 0xc4b8a8],
    ['barrel_red', 'ph_b7_metal_jerrycan', 0.55, 0xccbfb0],
    ['dumpster', 'grit_b2_breaker_cabinet', 1.25, 0xbab0a2],
    ['ac_unit', 'grit_b2_exhaust_manifold', 0.65, 0xc2b6a6],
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
    ['floodlight_stand', 'ph_b5_flood_lights', 0.78, 0xd0c8ba],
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

  // Installment III — Gallery & Optic
  hub_gallery: [
    ['crate', 'ph_b6_wooden_military_crate', 1.15, 0xbab4c8],
    ['barrel', 'ph_b6_metal_jerrycan', 0.55, 0xb6b0c4],
    ['barrel_red', 'grit_b2_oil_drum_cluster', 1.05, 0xc4384c],
    ['dumpster', 'grit_b2_rebar_barricade', 0.95, 0xaea8ba],
    ['ac_unit', 'grit_b2_exhaust_manifold', 0.65, 0xb8b2c6],
    ['terminal', 'grit_b2_breaker_cabinet', 1.25, 0xc2bcd0],
    ['floodlight_stand', 'ph_b6_tool_cart', 1.1, 0xc4bed2],
    ['rubble', 'ph_b7_screwdriver', 0.35, 0xb0aab8],
  ],
  bloom_gallery: [
    ['crate', 'ph_b3_hand_truck', 1.3, 0xbab2cc],
    ['barrel', 'ph_Barrel_01', 1.05, 0xb4acc6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc83854],
    ['dumpster', 'ph_b5_steel_frame_shelves_02', 1.52, 0xb2aac4],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xb8b0ca],
    ['terminal', 'ph_television_02', 0.95, 0xc2bad4],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xc8c0d8],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xaea6be],
  ],
  triptych_monolith: [
    ['crate', 'ph_b3_hand_truck', 1.32, 0xbec0c8],
    ['barrel', 'ph_Barrel_02', 1.05, 0xb8bac2],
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

  // Installment IV — Blueprint & Bleached Space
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
    ['barrel', 'ph_Barrel_02', 1.05, 0xd2d0d6],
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
    ['barrel', 'ph_Barrel_01', 1.05, 0xc4ccd6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84c42],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc0c8d2],
    ['ac_unit', 'ph_b5_old_military_compressor', 1.02, 0xc6ced8],
    ['terminal', 'ph_utility_box_01', 1.18, 0xccd4de],
    ['floodlight_stand', 'ph_b5_flood_lights', 0.78, 0xd0d8e2],
    ['rubble', 'ph_b4_cement_bag', 0.35, 0xc2cad4],
  ],

  // Installment V — Signal Collapse
  hub_collapse: [
    ['crate', 'ph_b7_bench_vice_01', 0.75, 0xb6b8c0],
    ['barrel', 'ph_b6_industrial_pastic_container', 1.1, 0xb2b4bc],
    ['barrel_red', 'ph_b7_metal_jerrycan', 0.55, 0xc2c4cc],
    ['dumpster', 'grit_b2_rebar_barricade', 0.95, 0xa8aaae],
    ['ac_unit', 'grit_b2_exhaust_manifold', 0.65, 0xb4b6be],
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
    ['floodlight_stand', 'ph_security_camera_01', 0.95, 0xc2c6ce],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xaaaeb6],
  ],
  astrolabe_abyss: [
    ['crate', 'ph_b3_industrial_storage_cart', 1.28, 0xb4bed0],
    ['barrel', 'ph_propane_tank', 1.1, 0xb0bacc],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xc84044],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xa8b2c4],
    ['ac_unit', 'ph_b3_power_box_01', 1.02, 0xb2bcd0],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xc0cae0],
    ['floodlight_stand', 'ph_b5_modular_electricity_poles', 1.05, 0xc4cee2],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xaab4c6],
  ],
  synaptic_cortex: [
    ['crate', 'ph_b3_metal_tool_chest', 0.82, 0xc0b8a8],
    ['barrel', 'ph_Barrel_01', 1.05, 0xb8b0a0],
    ['barrel_red', 'ph_barrel_stove', 1.08, 0xc85434],
    ['dumpster', 'ph_b3_industrial_storage_cart', 1.28, 0xaea698],
    ['ac_unit', 'ph_b3_portable_generator', 0.78, 0xb8b0a0],
    ['terminal', 'ph_b3_power_box_01', 1.02, 0xc4bca8],
    ['floodlight_stand', 'ph_b5_industrial_caged_sconce', 0.68, 0xc8c0ae],
    ['rubble', 'ph_b4_can_rusted', 0.42, 0xb2aa9a],
  ],
  wet_room_finale: [
    ['crate', 'ph_old_military_crate', 0.85, 0xb6b8be],
    ['barrel', 'ph_Barrel_02', 1.05, 0xb0b2b8],
    ['barrel_red', 'ph_b3_fire_hydrant', 0.92, 0xc82c3e],
    ['dumpster', 'ph_trashbag', 0.78, 0xa6a8ae],
    ['ac_unit', 'ph_b5_modular_industrial_pipes_01', 1.32, 0xb4b6bc],
    ['terminal', 'ph_b3_korean_public_payphone_01', 1.1, 0xc0c4cc],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2, 0xc6cad2],
    ['rubble', 'ph_b5_WetFloorSign_01', 0.78, 0xbec0c2],
  ],
};

/** Selects matched CC0 Poly Haven PBR props for a regional tileset or Outpost hub. */
export function propSpecsFor(tileset: TilesetSpec): readonly [PropKind, string, number, number][] {
  return TILESET_PROPS[tileset.id];
}
