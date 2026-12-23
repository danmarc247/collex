/**
 * Colour and strength of the key light per tileset (DESIGN.md, "Five-Sector Regional Color Grading").
 *
 * On a near-black floor nearly everything the player sees is reflected key light, so the warm sodium lamp turns
 * obsidian, mirror slate and ruby rock brown. Those tilesets name their own light. The others keep the sodium lamp
 * with a slight pull towards their accent.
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
  triptych_monolith: { color: 0xeef0f6, mix: 0.85, strength: 0.55 }, // ref-19: black mirror floor, ice-white light
  polarized_prism: { color: 0xff3a5c, mix: 0.45, strength: 0.75 }, // ref-38: ruby crystal
  hub_collapse: { color: 0xe4e8f0, mix: 0.75, strength: 0.7 }, // ref-23: white filaments on black
  synaptic_cortex: { color: 0xd6dcec, mix: 0.65, strength: 0.7 }, // ref-27: obsidian, the gold comes from sparks
};

export function keyTint(tileset: TilesetSpec): KeyTint {
  return OWN[tileset.id] ?? { color: tileset.primaryAccent, mix: 0.18, strength: 1 };
}
