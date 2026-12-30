/**
 * One material palette per Zone. Furniture, fixtures, rubble and landmarks take their surfaces from it, and
 * lamps take their hue: `light` for lamps that light a room, `accent` for signs, screens and beacons.
 * The two hues stay below the saturation of attack warnings and loot (tests/unit/level/surfaceHarmony.test.ts).
 */
import type { TilesetId } from '../tilesets';

export interface ZonePalette {
  /** The body of most things. */
  readonly base: number;
  /** Panels, covers and feet. */
  readonly second: number;
  /** Bare metal. */
  readonly metal: number;
  /** Small painted parts, and the hue of signs and screens. */
  readonly accent: number;
  /** The hue of lamps. */
  readonly light: number;
  /** Rubber, joints, lamp housings and dirt. */
  readonly ink: number;
  /** A white Zone: wear shows as grey scuffs and ink instead of bare, dark metal. */
  readonly pale: boolean;
}

const dark = (
  base: number,
  second: number,
  metal: number,
  accent: number,
  light: number,
  ink: number,
): ZonePalette => ({ base, second, metal, accent, light, ink, pale: false });

const pale = (
  base: number,
  second: number,
  metal: number,
  accent: number,
  light: number,
  ink: number,
): ZonePalette => ({ base, second, metal, accent, light, ink, pale: true });

export const ZONE_PALETTES: Readonly<Record<TilesetId, ZonePalette>> = {
  // Sector I: wet concrete, aged steel, cobalt. ref-05, 31, 33.
  projection_sanctuary: dark(0x4a5157, 0x2b3036, 0x9aa3ab, 0xa9506c, 0x2fcabd, 0x101215),
  corroded_noir: dark(0x50555b, 0x3b4046, 0x8b9096, 0xa84656, 0xe6e8ec, 0x111214),
  subdeck_media: dark(0x44525e, 0x57564e, 0x8fa0ac, 0xb88a46, 0x68afd4, 0x10141a),
  cyanotype_vault: dark(0x2c4a70, 0xa9b6c2, 0x8ea2b8, 0x4f7ab2, 0xdce8f5, 0x0a1426),
  // Sector II: cracked slab, verdigris, copper rust, resin. ref-04, 07, 36, 29.
  hub_foundry: dark(0x5e4e3e, 0x3a322b, 0xa08c70, 0x2f8e84, 0xd99a50, 0x15110d),
  sodium_lightbox: dark(0x6a665e, 0x40504d, 0xa39d90, 0xd69a50, 0xe4e8ec, 0x141311),
  ferrofluid_forge: dark(0x6e4632, 0x332c2a, 0x9aa2aa, 0x9aa2aa, 0xb8683e, 0x130f0d),
  amber_dew: dark(0x58452f, 0x30271d, 0xa5884f, 0xd0ab6c, 0xc08a40, 0x140e07),
  // Sector III: black mirrors and one coloured light. ref-17, 19, 38.
  hub_gallery: dark(0x423c50, 0x25212d, 0x9c95ab, 0x3fa39a, 0xa58fdc, 0x100e14),
  bloom_gallery: dark(0x3c3850, 0x211f2d, 0x9a94b0, 0x5a7ac4, 0xaa94e0, 0x0d0c13),
  triptych_monolith: dark(0x414247, 0x222227, 0xb4b6bc, 0x7f62ab, 0xf2f2f5, 0x0c0c0e),
  polarized_prism: dark(0x54303a, 0x2a1d21, 0x9c8a90, 0xa94a5e, 0x42bdb3, 0x12090c),
  // Sector IV: chalk, vellum, pale stone, nickel, ink. ref-20, 28, 40, 07.
  hub_bleach: pale(0xdcdddf, 0xaeb1b7, 0xc4c9d0, 0x3b83a6, 0xeaf0f6, 0x2b2c31),
  white_void: pale(0xdad9de, 0xaaa8b1, 0xc0c2ca, 0x8c5476, 0xece9f2, 0x2f2b35),
  schematic_vellum: pale(0xdfded6, 0xb4b3ab, 0xc2c4c5, 0x3b83a6, 0xf2f4f2, 0x222326),
  frost_monolith: pale(0xccd3dc, 0x9ca7b6, 0xb6bfcb, 0xbf9c55, 0xe2ebf8, 0x2c323c),
  // Sector V: black, tensile white, amber and cerulean. ref-23, 25, 27, 71.
  hub_collapse: dark(0x4b4c51, 0x28282c, 0xa6a8b0, 0xa84a58, 0xe6eaf0, 0x0e0e10),
  splintered_web: dark(0x4c5055, 0x2a2d31, 0xaeb6bf, 0x7e8896, 0xf0f2f5, 0x0d0e10),
  astrolabe_abyss: dark(0x40506a, 0x252d3c, 0x9fb0c6, 0xb98d50, 0xe6ecf4, 0x0b0f17),
  synaptic_cortex: dark(0x4e4744, 0x2b2624, 0xb09a74, 0x4aaab2, 0xdcc49a, 0x100e0f),
  wet_room_finale: dark(0x505257, 0x2b2c31, 0xa9adb5, 0xa84a58, 0xf0f1f4, 0x0d0e10),
};

/**
 * The main palette of the game: the palettes of all Sectors and Zones taken together (owner, 30 December 2026).
 * It has no colours of its own. What stands in one Zone keeps to that Zone; what is met everywhere keeps to this.
 */
export const MAIN_PALETTE: readonly number[] = [
  ...new Set(
    Object.values(ZONE_PALETTES).flatMap((z) => [z.base, z.second, z.metal, z.accent, z.light, z.ink]),
  ),
];
