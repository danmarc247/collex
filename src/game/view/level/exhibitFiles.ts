import type { TilesetId } from './tilesets';
export const exhibits: Partial<Record<TilesetId, 'witness' | 'trace'>> = {
  projection_sanctuary: 'witness',
  hub_gallery: 'witness',
  hub_foundry: 'trace',
  hub_bleach: 'witness',
  hub_collapse: 'trace',
};
export function exhibitFile(id: TilesetId, compact: boolean) {
  const name = exhibits[id];
  return name ? `assets/field/${name}${compact ? '_mid' : ''}.glb` : null;
}
