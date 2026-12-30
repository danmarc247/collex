import type { LightWall } from './stations/lightWall';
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

/** Where the figure hangs beside a light wall, and its size. */
export function exhibitPlace(name: 'witness' | 'trace', wall: LightWall) {
  const lateral = wall.width * 0.283 * (name === 'witness' ? -1 : 1);
  const scale = Math.min(3.55, wall.width * 0.31);
  return {
    x: wall.x + wall.nz * lateral + wall.nx * 0.46 * scale,
    y: wall.top * 0.535,
    z: wall.z - wall.nx * lateral + wall.nz * 0.46 * scale,
    scale,
  };
}
