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
    standin: 'foundry_smelter',
  },
  3: {
    runner: 'optic_stalker',
    drone: 'prism_caster',
    heretic: 'refractive_sentinel',
    enforcer: 'monolith_warden',
    standin: 'refractive_sentinel',
  },
  4: {
    runner: 'vellum_phantom',
    drone: 'drafting_drone',
    heretic: 'monochrome_auditor',
    enforcer: 'cryo_lock_warden',
  },
  5: {
    runner: 'void_fracture_hound',
    drone: 'synaptic_weaver',
    heretic: 'astrolabe_arbiter',
    enforcer: 'astrolabe_arbiter',
  },
};

/**
 * Kits still made for the short skeleton of the source files, by scripts/forge-enemy-kits.mjs. All others
 * hang on the lean one (../leanRig.ts). Take a name out when its body is rebuilt. The two hounds run on all
 * fours with clips made for the short skeleton, so they may stay.
 */
const STOCK_KITS: ReadonlySet<string> = new Set([
  'ferrofluid_hound',
  'sodium_arc_drone',
  'foundry_smelter',
  'slag_brute',
  'optic_stalker',
  'prism_caster',
  'refractive_sentinel',
  'monolith_warden',
  'vellum_phantom',
  'drafting_drone',
  'monochrome_auditor',
  'cryo_lock_warden',
  'void_fracture_hound',
  'synaptic_weaver',
  'astrolabe_arbiter',
]);

/** Whether a figure stands on the lean skeleton. The plain chassis (null) does. */
export const isLean = (kit: string | null): boolean => !kit || !STOCK_KITS.has(kit);

/** The named enemies of a zone, or null in hubs and in the finale. */
export function kitsOfZone(tileset: TilesetId): ZoneKits | null {
  const sector = SECTORS.find((s) => s.zones.includes(tileset))?.sector ?? 0;
  return SECTOR_KITS[sector as KitSector] ?? null;
}
