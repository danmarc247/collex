/**
 * The colours that wear and dirt take on a figure: the bare metal and the ink of the palette of the Zone. The
 * textures themselves hold no hue. All figures share these, because their materials outlive a level.
 */
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ZONE_PALETTES } from '../../level/harmony/zonePalettes';
import type { TilesetId } from '../../level/tilesets';

const start = ZONE_PALETTES.corroded_noir;
export const bareMetal = uniform(new THREE.Color(start.metal));
export const inkDirt = uniform(new THREE.Color(start.ink));

export function setFigureTones(zone: TilesetId): void {
  const palette = ZONE_PALETTES[zone];
  bareMetal.value.setHex(palette.metal);
  inkDirt.value.setHex(palette.ink);
}
