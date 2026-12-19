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
    ['crate', 'ph_plastic_container', 0.85, 0xc8d4e0],
    ['barrel', 'ph_Barrel_01', 1.05, 0xc8d4dc],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xe8e8ec],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc4ccd4],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xd0d8e0],
    ['terminal', 'ph_television_02', 0.95, 0xc8e0ec],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2, 0xd4dce4],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xc4c8ce],
  ],
  corroded_noir: [
    ['crate', 'ph_old_military_crate', 0.85, 0xc8ccd0],
    ['barrel', 'ph_barrel_03', 1.05, 0xc8ccd0],
    ['barrel_red', 'ph_barrel_03', 1.05, 0xd12c38],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xb8bcc2],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xc4c8ce],
    ['terminal', 'ph_utility_box_01', 1.15, 0xc0c8d0],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xd0d4d8],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xc0c4c8],
  ],
  subdeck_media: [
    ['crate', 'ph_plastic_container', 0.9, 0xd0dce8],
    ['barrel', 'ph_Barrel_02', 1.05, 0xc8d4e0],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xe8e8ec],
    ['dumpster', 'ph_trashbag', 0.78, 0xb8c0c8],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xc8d0d8],
    ['terminal', 'ph_television_02', 0.95, 0xd4e4f0],
    ['floodlight_stand', 'ph_security_camera_01', 0.95, 0xd0dce6],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xbcc4cc],
  ],
  cyanotype_vault: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xc4daf4],
    ['barrel', 'ph_Barrel_01', 1.05, 0xb8d0ee],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xd84458],
    ['dumpster', 'ph_plastic_container', 0.95, 0xbcd4ec],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc0d6ee],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xd4e6fa],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xd8e8fa],
    ['rubble', 'ph_concrete_road_barrier', 0.92, 0xb8cee8],
  ],

  // Installment II — Foundry & Ferrofluid
  hub_foundry: [
    ['crate', 'ph_old_military_crate', 0.85, 0xdcd2c4],
    ['barrel', 'ph_Barrel_01', 1.05, 0xd8cab8],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xd83834],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xccbfb0],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xd4c8b8],
    ['terminal', 'ph_fire_alarm', 1.0, 0xdcd0c0],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xe0d2be],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xc8bcb0],
  ],
  sodium_lightbox: [
    ['crate', 'ph_old_military_crate', 0.85, 0xdad4ca],
    ['barrel', 'ph_Barrel_02', 1.05, 0xd8d0c4],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xebe6de],
    ['dumpster', 'ph_plastic_container', 0.95, 0xd0cac0],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xd4cec4],
    ['terminal', 'ph_fire_alarm', 1.0, 0xe2dcd0],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xe8e0d2],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xcac4ba],
  ],
  ferrofluid_forge: [
    ['crate', 'ph_old_military_crate', 0.85, 0xc8b2a2],
    ['barrel', 'ph_barrel_03', 1.05, 0xc4aa98],
    ['barrel_red', 'ph_barrel_stove', 1.08, 0xdc6838],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xbaa494],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc4ae9c],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xd4baaa],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xd8bea8],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xb8a294],
  ],
  amber_dew: [
    ['crate', 'ph_old_military_crate', 0.85, 0xd8be96],
    ['barrel', 'ph_propane_tank', 1.1, 0xd8be94],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xe05434],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc8b08a],
    ['ac_unit', 'ph_utility_box_01', 1.15, 0xd0b890],
    ['terminal', 'ph_fire_alarm', 1.0, 0xe0c89c],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xe4ca9e],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xc4ac88],
  ],

  // Installment III — Gallery & Optic
  hub_gallery: [
    ['crate', 'ph_plastic_container', 0.85, 0xd2c8e4],
    ['barrel', 'ph_Barrel_02', 1.05, 0xccc2de],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xe8e4f0],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc2b8d2],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xd0c6e0],
    ['terminal', 'ph_television_02', 0.95, 0xd8d0ec],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2, 0xdad2ec],
    ['rubble', 'ph_concrete_road_barrier_02', 0.92, 0xc4bad4],
  ],
  bloom_gallery: [
    ['crate', 'ph_plastic_container', 0.85, 0xd4c8ea],
    ['barrel', 'ph_Barrel_01', 1.05, 0xcac0e2],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xdc3858],
    ['dumpster', 'ph_steel_frame_shelves_01', 1.35, 0xc8bee0],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xd0c6e6],
    ['terminal', 'ph_television_02', 0.95, 0xdcd2f2],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xe2d8f6],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xc2b8d8],
  ],
  triptych_monolith: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xd2d4dc],
    ['barrel', 'ph_Barrel_02', 1.05, 0xc8cad2],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xe6e6ec],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xbcc0c8],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xcaccd4],
    ['terminal', 'ph_television_02', 0.95, 0xd8dae2],
    ['floodlight_stand', 'ph_security_camera_02', 0.95, 0xdcdce4],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xc0c2ca],
  ],
  polarized_prism: [
    ['crate', 'ph_plastic_container', 0.88, 0xd8c6d2],
    ['barrel', 'ph_propane_tank', 1.1, 0xd0beca],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xe42c4c],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xc6b4c0],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xd2c0cc],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xdccad6],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xe2d0dc],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xc8b6c2],
  ],

  // Installment IV — Blueprint & Bleached Space
  hub_bleach: [
    ['crate', 'ph_plastic_container', 0.88, 0xeceef2],
    ['barrel', 'ph_Barrel_01', 1.05, 0xe8eaee],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xf4f4f6],
    ['dumpster', 'ph_steel_frame_shelves_01', 1.35, 0xe6e8ec],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xeaecef],
    ['terminal', 'ph_fire_alarm', 1.0, 0xf0f2f4],
    ['floodlight_stand', 'ph_street_lamp_01', 2.2, 0xecedf0],
    ['rubble', 'ph_concrete_road_barrier', 0.92, 0xe4e6ea],
  ],
  white_void: [
    ['crate', 'ph_plastic_container', 0.88, 0xebeaee],
    ['barrel', 'ph_Barrel_02', 1.05, 0xe6e4ea],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xdc3c5c],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xe2e0e6],
    ['ac_unit', 'ph_utility_box_01', 1.15, 0xe8e6ec],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xeeecf2],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xf0eef4],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xe0dee4],
  ],
  schematic_vellum: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xeaeae6],
    ['barrel', 'ph_propane_tank', 1.1, 0xe8e8e4],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xf4f2ee],
    ['dumpster', 'ph_plastic_container', 0.95, 0xe6e6e2],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xeaeae6],
    ['terminal', 'ph_fire_alarm', 1.0, 0xf0f0ec],
    ['floodlight_stand', 'ph_security_camera_01', 0.95, 0xecece8],
    ['rubble', 'ph_concrete_road_barrier_02', 0.92, 0xe2e2de],
  ],
  frost_monolith: [
    ['crate', 'ph_old_military_crate', 0.85, 0xdce4ee],
    ['barrel', 'ph_Barrel_01', 1.05, 0xd8e0ea],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xd85848],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xd2dae4],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xdce4ee],
    ['terminal', 'ph_utility_box_01', 1.18, 0xe0e8f2],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xe4ecf6],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xd4dce6],
  ],

  // Installment V — Signal Collapse
  hub_collapse: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xc6c8d0],
    ['barrel', 'ph_Barrel_02', 1.05, 0xc0c2ca],
    ['barrel_red', 'ph_korean_fire_extinguisher_01', 0.95, 0xe0e0e6],
    ['dumpster', 'ph_trashbag', 0.78, 0xb4b6be],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc2c4cc],
    ['terminal', 'ph_television_02', 0.95, 0xd0d2da],
    ['floodlight_stand', 'ph_security_camera_02', 0.95, 0xd4d6de],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xb8bac2],
  ],
  splintered_web: [
    ['crate', 'ph_old_military_crate', 0.85, 0xc2c6ce],
    ['barrel', 'ph_barrel_03', 1.05, 0xbcbfc6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xd62e42],
    ['dumpster', 'ph_trashbag', 0.78, 0xb0b4bc],
    ['ac_unit', 'ph_utility_box_01', 1.15, 0xbec2ca],
    ['terminal', 'ph_television_02', 0.95, 0xcad0d8],
    ['floodlight_stand', 'ph_security_camera_01', 0.95, 0xd2d6de],
    ['rubble', 'ph_concrete_road_barrier_02', 0.95, 0xb8bcc4],
  ],
  astrolabe_abyss: [
    ['crate', 'ph_steel_frame_shelves_01', 1.35, 0xc4cee0],
    ['barrel', 'ph_propane_tank', 1.1, 0xbec8da],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xdc4448],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xb6c0d2],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc0cadc],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xd2dcf0],
    ['floodlight_stand', 'ph_security_light', 1.35, 0xd8e2f4],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xb8c2d4],
  ],
  synaptic_cortex: [
    ['crate', 'ph_plastic_container', 0.88, 0xd2cab8],
    ['barrel', 'ph_Barrel_01', 1.05, 0xcac2b0],
    ['barrel_red', 'ph_barrel_stove', 1.08, 0xdc5834],
    ['dumpster', 'ph_metal_trash_can', 0.95, 0xbeb6a6],
    ['ac_unit', 'ph_exterior_aircon_unit', 1.1, 0xcac2b2],
    ['terminal', 'ph_vintage_spacecraft_instrument', 1.05, 0xdad2be],
    ['floodlight_stand', 'ph_industrial_pipe_lamp', 1.5, 0xdcd4c0],
    ['rubble', 'ph_water_manhole_cover', 0.14, 0xbeb6a6],
  ],
  wet_room_finale: [
    ['crate', 'ph_old_military_crate', 0.85, 0xc4c6cc],
    ['barrel', 'ph_Barrel_02', 1.05, 0xbec0c6],
    ['barrel_red', 'ph_small_lpg_tank', 0.95, 0xd8283e],
    ['dumpster', 'ph_trashbag', 0.78, 0xb2b4ba],
    ['ac_unit', 'ph_utility_box_02', 1.15, 0xc0c2c8],
    ['terminal', 'ph_television_02', 0.95, 0xd0d4dc],
    ['floodlight_stand', 'ph_security_camera_02', 0.95, 0xd8dce4],
    ['rubble', 'ph_concrete_road_barrier', 0.95, 0xb6b8be],
  ],
};

/** Selects matched CC0 Poly Haven PBR props for a regional tileset or Outpost hub. */
export function propSpecsFor(tileset: TilesetSpec): readonly [PropKind, string, number, number][] {
  return TILESET_PROPS[tileset.id];
}
