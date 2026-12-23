/** Ordered campaign identity, shared by loading and the simulation. Display copy belongs to each consumer. */
function sector<const N extends number, const H extends string, const Z extends readonly string[]>(
  id: N,
  code: string,
  hubTileset: H,
  zoneTilesets: Z,
) {
  return Object.freeze({
    id,
    sectorId: `sector${id}` as const,
    code,
    hubTileset,
    zoneTilesets: Object.freeze(zoneTilesets),
  });
}

export const SECTOR_CATALOG = Object.freeze({
  1: sector(1, 'I', 'projection_sanctuary', ['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
  2: sector(2, 'II', 'hub_foundry', ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew']),
  3: sector(3, 'III', 'hub_gallery', ['bloom_gallery', 'triptych_monolith', 'polarized_prism']),
  4: sector(4, 'IV', 'hub_bleach', ['white_void', 'schematic_vellum', 'frost_monolith']),
  5: Object.freeze({
    ...sector(5, 'V', 'hub_collapse', ['splintered_web', 'astrolabe_abyss', 'synaptic_cortex']),
    finaleTileset: 'wet_room_finale',
  }),
});

export type SectorNumber = keyof typeof SECTOR_CATALOG;
export type CampaignSector = (typeof SECTOR_CATALOG)[SectorNumber];
