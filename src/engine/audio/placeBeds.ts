/**
 * The places from Sector II on and how much of the shared world bed each one keeps. Their own signature
 * layers are in placeAmbience.ts. Pure data.
 */
import type { LayerDef } from './layerTypes';
import { hearsRain } from './weatherAmbience';

/** Outpost by hub depth. Outpost-04 (depth 0) has its own spatial soundscape and no entry here. */
export const HUB_PLACES: Readonly<Record<number, string>> = Object.freeze({
  1: 'hub_foundry',
  2: 'hub_gallery',
  3: 'hub_bleach',
  4: 'hub_collapse',
});

export interface PlaceBed {
  /** Share of the shared world layers that is kept, 0..1. Layers that react to the run are never cut. */
  keep: number;
  /** Tags of shared layers that this place does not have at all. */
  without: readonly string[];
}

export const PLACE_BEDS: Readonly<Record<string, PlaceBed>> = Object.freeze({
  hub_foundry: { keep: 0.8, without: [] },
  sodium_lightbox: { keep: 0.7, without: ['fire'] },
  ferrofluid_forge: { keep: 1, without: [] },
  amber_dew: { keep: 0.55, without: ['wind'] },
  hub_gallery: { keep: 0.45, without: ['fire'] },
  bloom_gallery: { keep: 0.35, without: ['fire', 'city'] },
  triptych_monolith: { keep: 0.3, without: ['fire', 'city'] },
  polarized_prism: { keep: 0.35, without: ['fire', 'city'] },
  hub_bleach: { keep: 0.3, without: ['weather', 'water', 'fire', 'city'] },
  white_void: { keep: 0.08, without: ['weather', 'water', 'fire', 'city', 'machine'] },
  schematic_vellum: { keep: 0.2, without: ['weather', 'water', 'fire', 'city'] },
  frost_monolith: { keep: 0.35, without: ['water', 'fire', 'city'] },
  hub_collapse: { keep: 0.5, without: ['fire'] },
  splintered_web: { keep: 0.4, without: ['fire', 'city'] },
  astrolabe_abyss: { keep: 0.3, without: ['fire', 'city'] },
  synaptic_cortex: { keep: 0.35, without: ['fire', 'city'] },
  wet_room_finale: { keep: 0.15, without: ['fire', 'city', 'machine', 'wind'] },
});

/** How much of a shared layer a place keeps. 1 everywhere without an entry. */
export function placeKeep(place: string | undefined, layer: Pick<LayerDef, 'tags' | 'reactsTo'>): number {
  if (layer.tags.includes('rain') && !hearsRain(place)) return 0;
  const bed = place === undefined ? undefined : PLACE_BEDS[place];
  if (!bed || layer.reactsTo !== undefined) return 1;
  return layer.tags.some((tag) => bed.without.includes(tag)) ? 0 : bed.keep;
}
