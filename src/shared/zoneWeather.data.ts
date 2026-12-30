/**
 * What is in the air of each Zone and outpost (owner, 30 December 2026: steam, sparks and short circuits as
 * alternatives to rain). One table for picture and sound, so rain is heard exactly where it falls.
 * Cosmetic only: nothing here blocks, hurts or hides anything.
 */
import type { TilesetId } from './tilesets';

/** `arcs` are small discharges at broken wiring. `still` is the empty air of the white Zones. */
export type ZoneWeather = 'rain' | 'steam' | 'sparks' | 'arcs' | 'still';

export const ZONE_WEATHER: Readonly<Record<TilesetId, ZoneWeather>> = Object.freeze({
  // Outpost-04 uses the first entry too.
  projection_sanctuary: 'rain',
  corroded_noir: 'rain',
  subdeck_media: 'sparks',
  cyanotype_vault: 'steam',
  hub_foundry: 'sparks',
  sodium_lightbox: 'arcs',
  ferrofluid_forge: 'sparks',
  amber_dew: 'steam',
  hub_gallery: 'steam',
  bloom_gallery: 'steam',
  triptych_monolith: 'arcs',
  polarized_prism: 'sparks',
  hub_bleach: 'still',
  white_void: 'still',
  schematic_vellum: 'still',
  frost_monolith: 'steam',
  hub_collapse: 'arcs',
  splintered_web: 'sparks',
  astrolabe_abyss: 'arcs',
  synaptic_cortex: 'arcs',
  // The ending needs its rain: it stops there.
  wet_room_finale: 'rain',
});
