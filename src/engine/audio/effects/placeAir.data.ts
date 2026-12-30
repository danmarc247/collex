/** How the air of each place carries a sound, on top of the room type. Pure data. */
import type { TilesetId } from '../../../shared/tilesets';

export interface PlaceAir {
  /** Share of the reverb that the room type asks for. */
  wet: number;
  /** Hz: above this the reverb is dull. High is cold and hard, low is soft and full of things. */
  damp: number;
  /** Seconds on top of the pre-delay: how far away the next wall is. */
  late: number;
  /** Level of the short broken echo that every sound of the world leaves: only where the signal fails. */
  signal: number;
}

const air = (wet: number, damp: number, late = 0, signal = 0): PlaceAir => ({ wet, damp, late, signal });

/** Used where no place is known. */
export const PLAIN_AIR: PlaceAir = air(1, 5200);

export const PLACE_AIR: Readonly<Record<TilesetId, PlaceAir>> = {
  // I. Wet stone and tunnels.
  projection_sanctuary: air(0.9, 4300),
  corroded_noir: air(1, 4600, 0.008),
  subdeck_media: air(0.85, 3600),
  cyanotype_vault: air(1.1, 5200, 0.012),
  // II. Halls full of iron: early and dull.
  hub_foundry: air(0.8, 3300),
  sodium_lightbox: air(0.9, 4100),
  ferrofluid_forge: air(0.95, 2900, 0.006),
  amber_dew: air(0.8, 2600),
  // III. Polished halls: long and bright.
  hub_gallery: air(1.05, 7200, 0.01),
  bloom_gallery: air(1.1, 6800, 0.012),
  triptych_monolith: air(1.25, 7600, 0.02),
  polarized_prism: air(1.1, 9000, 0.008),
  // IV. White Zones: almost nothing answers, and what does is cold.
  hub_bleach: air(0.3, 9500),
  white_void: air(0.18, 11000, 0.03),
  schematic_vellum: air(0.25, 9000),
  frost_monolith: air(0.6, 10000, 0.02),
  // V. The place repeats what it cannot hold.
  hub_collapse: air(0.8, 4200, 0, 0.12),
  splintered_web: air(0.8, 5000, 0.004, 0.2),
  astrolabe_abyss: air(1.3, 3800, 0.03, 0.14),
  synaptic_cortex: air(0.75, 5600, 0, 0.24),
  // The last hall is wide, and only that.
  wet_room_finale: air(1.35, 6000, 0.035),
};
