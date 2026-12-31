import { SECTORS } from '../../../../shared/tilesets';
import { hexWorldBounds, worldToHex } from '../../../../sim/core';
import { cellIndex, type Level, Tile } from '../../../../sim/level';

/** A separate footprint for baking only. Dirt collects under barrels and cupboards too. */
export function routeWearPlan(level: Level): Level | undefined {
  if (level.theme !== 'tenement' && level.theme !== 'foundry') return;
  const id = level.zoneId ?? level.tilesetId;
  if (!SECTORS.some((s) => s.zones.some((zone) => zone === id))) return;
  const tiles = level.tiles.slice();
  for (const prop of level.props) {
    if (!prop.solid) continue;
    const { col, row } = worldToHex(prop.x, prop.z);
    tiles[cellIndex(level, col, row)] = Tile.WALL;
  }
  return { ...level, tiles };
}

/**
 * Reshape the existing blurred traffic print before packing. It already follows the
 * walkable floor round bends. A trolley leaves two polished edges on the media deck,
 * wet boots spread on the street and chalk wears in a thin strip in the archive.
 */
export function routeWear(level: Level, path: Float32Array, foot: Float32Array, width: number): void {
  const id = level.zoneId ?? level.tilesetId;

  const sector = SECTORS.find((s) => s.zones.some((zone) => zone === id))?.sector;
  for (let i = 0; i < path.length; i++) {
    const traffic = path[i] ?? 0;
    if (!traffic) continue;
    const dirt = foot[i] ?? 0;
    // Leave the edges dark. In a narrow passage, feet sweep away the dirt from both walls.
    const swept = Math.min(1, traffic * 2);
    foot[i] = dirt * (1 - 0.72 * swept);
    if (id === 'corroded_noir') path[i] = traffic * (2 - traffic);
    else if (sector === 2) {
      // Furnace carts leave a dark centre and wider wheel tracks. Resin fills the grooves.
      const rail = Math.min(1, traffic * 3) * Math.max(0.22, 1 - Math.abs(traffic - 0.35) * 1.6);
      path[i] = id === 'amber_dew' ? traffic * (1 - 0.45 * dirt) : rail;
    } else if (sector === 3) {
      // The clear middle of the gallery reflects a broad, polished band.
      path[i] = Math.min(1, traffic * (id === 'bloom_gallery' ? 1.85 : 1.42)) * (1 - 0.25 * dirt);
    } else if (sector === 4) {
      // Fine graphite on the white surfaces, rubbed almost away in ice.
      path[i] = traffic * traffic * (id === 'frost_monolith' ? 0.52 : 0.87);
    } else if (sector === 5) {
      // A split return line survives in the low traffic on the sides.
      path[i] = Math.max(traffic, Math.max(0, 0.39 - Math.abs(traffic - 0.21) * 2.1));
    } else if (id === 'subdeck_media') {
      // Only a broad aisle can take the cart. Fade to ordinary footprints in a doorway.
      const track = Math.min(traffic * 2, Math.max(0.31, 0.86 - traffic * 1.15));
      path[i] = track + (traffic - track) * dirt;
    }
  }

  // The blur reaches past a narrow stand even though the path walked around it.
  // Keep the four samples under the base free of polish, including after destruction.
  const { worldW, worldH } = hexWorldBounds(level.w, level.h);
  const height = path.length / width;
  for (const prop of level.props) {
    if (!prop.solid) continue;
    const x = Math.floor((prop.x / worldW) * width - 0.5);
    const y = Math.floor((prop.z / worldH) * height - 0.5);
    for (let j = y; j <= y + 1; j++)
      for (let i = x; i <= x + 1; i++) {
        if (i < 0 || j < 0 || i >= width || j >= height) continue;
        path[j * width + i] = 0;
        foot[j * width + i] = 1;
      }
  }
}
