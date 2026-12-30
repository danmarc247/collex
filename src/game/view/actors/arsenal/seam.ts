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

/** The grey in which the plates of a mark are baked, and how far a pale Zone may lift it. */
const BAKED = new THREE.Color(0x50555b);
const LIFT = { least: 0.5, most: 4 } as const;

/** What turns the baked grey of a mark of rank into the main colour of the Zone. */
export const markPaint = uniform(new THREE.Color(1, 1, 1));

export function setEnemySeam(zone: TilesetId): void {
  enemySeam.value.setHex(enemySeamOf(zone));
  const share = (own: number, baked: number) => THREE.MathUtils.clamp(own / baked, LIFT.least, LIFT.most);
  const base = new THREE.Color(ZONE_PALETTES[zone].base);
  markPaint.value.setRGB(share(base.r, BAKED.r), share(base.g, BAKED.g), share(base.b, BAKED.b));
}
