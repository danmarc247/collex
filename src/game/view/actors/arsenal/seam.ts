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

/** Metalwork follows the individual Zone. Only the signal lamps use the Sector colour. */
export const carriedInk = uniform(new THREE.Color(ZONE_PALETTES.corroded_noir.ink));
export const carriedMetal = uniform(new THREE.Color(ZONE_PALETTES.corroded_noir.metal));

export const enemySeam = uniform(new THREE.Color(enemySeamOf('corroded_noir')));

/** The grey in which the plates of a mark are baked, and how far a pale Zone may lift it. */
const BAKED = new THREE.Color(0x50555b);
const LIFT = { least: 0.3, most: 4 } as const;

/**
 * What turns the baked grey of a mark of rank into a colour of the Zone that stands off its floor: between the main
 * colour and the metal in a dark Zone, the ink in a white one.
 */
export const markPaint = uniform(new THREE.Color(1, 1, 1));

export function setEnemySeam(zone: TilesetId): void {
  enemySeam.value.setHex(enemySeamOf(zone));
  const share = (wanted: number, baked: number) =>
    THREE.MathUtils.clamp(wanted / baked, LIFT.least, LIFT.most);
  const { base: main, metal, ink, pale } = ZONE_PALETTES[zone];
  carriedInk.value.setHex(ink);
  carriedMetal.value.setHex(metal);
  const own = pale ? new THREE.Color(ink) : new THREE.Color(main).lerp(new THREE.Color(metal), 0.5);
  markPaint.value.setRGB(share(own.r, BAKED.r), share(own.g, BAKED.g), share(own.b, BAKED.b));
}
