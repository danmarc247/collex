/**
 * Colour and strength of the key light per tileset (DESIGN.md, "Five-Sector Regional Color Grading").
 *
 * On a near-black floor nearly everything the player sees is reflected key light, so the warm sodium lamp turns
 * grey concrete, obsidian and slate brown. Material is grey and colour comes from light (MOOD.md section 12):
 * only Sector II keeps the sodium lamp, with a slight pull towards its accent. All others name their own light,
 * with a strength that leaves the floor as bright as the lamp did.
 */
import type { TilesetId, TilesetSpec } from '../tilesets';

export interface KeyTint {
  readonly color: number;
  /** Share of `color` in the light, from 0 (sodium lamp) to 1. */
  readonly mix: number;
  /** Factor on the strength of the key light. */
  readonly strength: number;
}

const OWN: Partial<Record<TilesetId, KeyTint>> = {
  projection_sanctuary: { color: 0xdce4ec, mix: 0.75, strength: 0.88 },
  corroded_noir: { color: 0xe6e8ec, mix: 0.85, strength: 0.89 }, // cold wet concrete
  subdeck_media: { color: 0xc4dcec, mix: 0.75, strength: 0.9 }, // cyan of the screens, much paler
  cyanotype_vault: { color: 0xdce8f5, mix: 0.8, strength: 0.9 }, // ref-33: blueprint, chalk light
  hub_gallery: { color: 0xd6cef0, mix: 0.7, strength: 0.91 }, // ultraviolet, much paler
  splintered_web: { color: 0xf0f2f5, mix: 0.8, strength: 0.84 }, // ref-23: white filaments
  astrolabe_abyss: { color: 0xe6ecf4, mix: 0.75, strength: 0.89 }, // ref-25: the amber comes from its rings
  wet_room_finale: { color: 0xf0f1f4, mix: 0.75, strength: 0.85 }, // ref-71: daylight
  triptych_monolith: { color: 0xeef0f6, mix: 0.85, strength: 0.55 }, // ref-19: black mirror floor, ice-white light
  polarized_prism: { color: 0xff3a5c, mix: 0.45, strength: 0.75 }, // ref-38: ruby crystal
  hub_collapse: { color: 0xe4e8f0, mix: 0.75, strength: 0.7 }, // ref-23: white filaments on black
  synaptic_cortex: { color: 0xd6dcec, mix: 0.65, strength: 0.7 }, // ref-27: obsidian, the gold comes from sparks
};

export function keyTint(tileset: TilesetSpec): KeyTint {
  return OWN[tileset.id] ?? { color: tileset.primaryAccent, mix: 0.18, strength: 1 };
}
