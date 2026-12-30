/**
 * The light on what enemies carry has the colour of the seams on their bodies, one per Sector. The maps hold
 * only its brightness. All enemy weapons share this, because their material outlives a level.
 */
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ZONE_PALETTES } from '../../level/harmony/zonePalettes';
import { SECTORS, type TilesetId } from '../../level/tilesets';

/** The Zone of every Sector whose accent the bodies of that Sector wear. */
const WORN: Readonly<Record<number, TilesetId>> = {
  1: 'corroded_noir',
  2: 'sodium_lightbox',
  3: 'triptych_monolith',
  4: 'schematic_vellum',
  5: 'astrolabe_abyss',
};

/** Outposts and the last arena belong to no Sector's Zones and use their own accent. */
export function enemySeamOf(zone: TilesetId): number {
  const sector = SECTORS.find((s) => s.zones.includes(zone))?.sector ?? 0;
  return ZONE_PALETTES[WORN[sector] ?? zone].accent;
}

export const enemySeam = uniform(new THREE.Color(enemySeamOf('corroded_noir')));

export function setEnemySeam(zone: TilesetId): void {
  enemySeam.value.setHex(enemySeamOf(zone));
}
