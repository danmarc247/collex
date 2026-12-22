/**
 * The owner's soundtrack: one loop per slot, and which slot the game is in.
 * `CUSTOM_MUSIC.md` lists the same slots for the person who adds the files.
 */
import { SECTORS, type TilesetId } from './view/level/tilesets';

const hubs = new Map(SECTORS.map((sector) => [sector.hub, `hub_${sector.sector}`]));
const zones = new Set(
  SECTORS.flatMap((sector) => [...sector.zones, ...(sector.finale ? [sector.finale] : [])]),
);

export const MUSIC_SLOTS: readonly string[] = [
  'menu',
  ...hubs.values(),
  ...Array.from(zones, (id) => `zone_${id}`),
  ...Array.from(zones, (id) => `boss_${id}`),
  'boss_cobalt_leviathan',
  'won',
  'refused',
  'credits',
];

/** A boss loop starts at the first distance and holds until the second, so it does not flap. */
const BOSS_ENTER_M = 30;
const BOSS_LEAVE_M = 45;

export interface MusicPlace {
  tileset: TilesetId;
  title: boolean;
  /** The credits panel is open on the title. */
  credits: boolean;
  /** The Pale Sovereign is defeated. */
  won: boolean;
  /** The finale was refused: its last words, and the prompt after the Collapse. */
  refused: boolean;
  /** The Collapse runs, or the HUD transition into it. */
  silent: boolean;
  finaleFight: boolean;
  /** Distance to the nearest awake, living boss; Infinity without one. */
  bossDistance: number;
  /** That boss is the Cobalt Leviathan, the second boss of Amber Dew. */
  capstone: boolean;
}

/** The slot for this frame. `previous` is the slot of the last frame on the same level. */
export function musicSlot(place: MusicPlace, previous: string | null): string | null {
  if (place.silent) return null;
  if (place.refused) return 'refused';
  if (place.title) return place.credits ? 'credits' : 'menu';
  if (place.won) return 'won';
  if (!zones.has(place.tileset)) return hubs.get(place.tileset) ?? null;
  const boss = place.capstone ? 'boss_cobalt_leviathan' : `boss_${place.tileset}`;
  const reach = previous === boss ? BOSS_LEAVE_M : BOSS_ENTER_M;
  return place.finaleFight || place.bossDistance <= reach ? boss : `zone_${place.tileset}`;
}
