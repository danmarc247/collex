/** Which named enemy wears which kit, by Sector and enemy kind. */

import type { EnemyKind } from '../../../../sim/level';
import { SECTORS, type TilesetId } from '../../level/tilesets';

type KitSector = 1 | 2 | 3 | 4 | 5;
export type ZoneKits = Partial<Record<EnemyKind, string>>;

/**
 * Which named enemy a body kind is in each Sector: the same table the behaviours follow. A kind that
 * is missing has no named enemy there and keeps the chassis.
 */
export const SECTOR_KITS: Readonly<Record<KitSector, ZoneKits>> = {
  1: {
    runner: 'noir_runner',
    drone: 'noir_drone',
    heretic: 'noir_heretic',
    enforcer: 'noir_enforcer',
    standin: 'noir_standin',
  },
  2: {
    runner: 'ferrofluid_hound',
    drone: 'sodium_arc_drone',
    heretic: 'foundry_smelter',
    enforcer: 'slag_brute',
    standin: 'foundry_hand',
  },
  3: {
    runner: 'optic_stalker',
    drone: 'prism_caster',
    heretic: 'refractive_sentinel',
    enforcer: 'monolith_warden',
    standin: 'gallery_usher',
  },
  4: {
    runner: 'vellum_phantom',
    drone: 'drafting_drone',
    heretic: 'monochrome_auditor',
    enforcer: 'cryo_lock_warden',
    standin: 'chalk_standin',
  },
  5: {
    runner: 'void_fracture_hound',
    drone: 'synaptic_weaver',
    heretic: 'astrolabe_arbiter',
    // The simulation knows one arbiter for both roles. The heavy one walks, so that they differ at a glance.
    enforcer: 'meridian_enforcer',
    standin: 'splinter_standin',
  },
};

/** The operatives of the last arena. No runner and no drone stands there. */
export const FINALE_KITS: ZoneKits = {
  heretic: 'court_heretic',
  enforcer: 'court_enforcer',
  standin: 'court_standin',
};

/**
 * Bodies on the short skeleton of the source files. The two hounds run on all fours with clips made for it.
 * All others hang on the lean one (../leanRig.ts).
 */
const STOCK_KITS: ReadonlySet<string> = new Set(['ferrofluid_hound', 'void_fracture_hound']);

/** Bodies whose full version wears baked maps and the shared material library (../skin/). */
export const TEXTURED_KITS: ReadonlySet<string> = new Set([
  'noir_runner',
  'noir_heretic',
  'noir_enforcer',
  'noir_standin',
  'noir_drone',
  'sodium_arc_drone',
  'prism_caster',
  'synaptic_weaver',
  'astrolabe_arbiter',
  'splinter_standin',
  'void_fracture_hound',
  'meridian_enforcer',
  'foundry_hand',
  'slag_brute',
  'foundry_smelter',
  'ferrofluid_hound',
  'gallery_usher',
  ...Object.values(SECTOR_KITS[4]),
]);

/** Whether a figure stands on the lean skeleton. The plain chassis (null) does. */
export const isLean = (kit: string | null): boolean => !kit || !STOCK_KITS.has(kit);

/**
 * The simulation gives the trooper and the caster of Sectors II and III one name and one behaviour. The
 * trooper has a body of its own, so that the two can be told apart.
 */
const TROOPERS: Readonly<Record<string, string>> = {
  foundry_smelter: 'foundry_hand',
  refractive_sentinel: 'gallery_usher',
};

/** The body that an enemy named `name` wears in the role `kind`. */
export const bodyOf = (name: string, kind: EnemyKind): string =>
  (kind === 'standin' && TROOPERS[name]) || name;

/** The bodies of a zone, or null in hubs. */
export function kitsOfZone(tileset: TilesetId): ZoneKits | null {
  if (tileset === 'wet_room_finale') return FINALE_KITS;
  const sector = SECTORS.find((s) => s.zones.includes(tileset))?.sector ?? 0;
  return SECTOR_KITS[sector as KitSector] ?? null;
}
