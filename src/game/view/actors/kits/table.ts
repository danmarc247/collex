/** Which named enemy wears which kit, by Sector and enemy kind. */

import type { EnemyKind } from '../../../../sim/level';
import { SECTORS, type TilesetId } from '../../level/tilesets';

type KitSector = 2 | 3 | 4 | 5;
export type ZoneKits = Partial<Record<EnemyKind, string>>;

/**
 * Which named enemy a body kind is in each Sector: the same table the behaviours follow. A kind that
 * is missing has no named enemy there and keeps the chassis.
 */
export const SECTOR_KITS: Readonly<Record<KitSector, ZoneKits>> = {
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

/** The named enemies of a zone, or null in hubs, in Sector I and in the finale. */
export function kitsOfZone(tileset: TilesetId): ZoneKits | null {
  const sector = SECTORS.find((s) => s.zones.includes(tileset))?.sector ?? 0;
  return SECTOR_KITS[sector as KitSector] ?? null;
}
