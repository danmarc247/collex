/**
 * The four support roles: from which Zone on each appears, and their numbers. All of them use the
 * stand-in's body, health and damage, so a pack with one is not worth more health than before.
 * Behaviour: systems/supportRoles. Placement: level/placement/supportRoles.ts.
 */
import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import { SUPPORT_ROLES, type SupportRole } from '../../shared/supportRoles';
import { DEG } from '../math/angles';
import { ENEMY_STATS, type EnemyStats } from '../tuning/enemies';

export { SUPPORT_ROLES, type SupportRole };

/** The Zone that introduces each role. */
export const SUPPORT_FROM_ZONE: Readonly<Record<SupportRole, string>> = {
  carrier: 'subdeck_media',
  turret: 'cyanotype_vault',
  repairer: 'sodium_lightbox',
  caller: 'ferrofluid_forge',
};

/** The kind every support enemy is built on. It has no ability of its own in most Sectors. */
export const SUPPORT_KIND = 'standin';

export const SUPPORT = {
  carrier: {
    /** Shots from within this arc in front of it are stopped. */
    arc: 120 * DEG,
    /** Allies up to this far behind it are covered (m). */
    cover: 2,
    /** Steps without the shield after a stagger. */
    downSteps: 180,
    /** Share of the usual turn rate, so that a player can get round it. */
    turn: 0.12,
  },
  repairer: {
    range: 8,
    /** Share of the ally's maximum health per second. */
    healPerSecond: 0.04,
    interruptSteps: 90,
    /** Steps between two searches for a hurt ally. */
    searchEvery: 8,
  },
  caller: {
    count: 2,
    maxCalls: 3,
    windupSteps: 90,
    firstCallSteps: 60,
    pauseSteps: 300,
    /** It calls only when the player is this near and in sight (m). */
    range: 14,
    /** Distance of the called enemies from the caller (m). */
    spawnRadius: 1.8,
  },
  turret: {
    /** Steps between two shots of a burst, and the share of a normal hit each shot deals. */
    shotGap: 6,
    shotShare: 0.4,
  },
  /** Repairers and callers back off below `near` and come closer beyond `far` (m from the player). */
  hold: { near: 7, far: 9, speed: 0.85 },
} as const;

/** Three shots along one line that is marked for 45 steps. The long pause lets a player walk up to it. */
export const TURRET_STATS: EnemyStats = {
  ...ENEMY_STATS[SUPPORT_KIND],
  speed: 0,
  shape: 'burst',
  engage: 8,
  reach: 9,
  arc: 8 * DEG,
  windup: 45,
  active: 2 * SUPPORT.turret.shotGap + 2,
  recover: 30,
  cooldown: 150,
  keepMin: 0,
  keepMax: 8,
};

/** `share` of all packs get a support enemy, never more than `maxShare`, and only packs of `minPack` or more. */
export const SUPPORT_PLACEMENT = { minPack: 4, share: 0.25, maxShare: 1 / 3 } as const;

const ZONES: readonly string[] = Object.values(SECTOR_CATALOG).flatMap((s) => [...s.zoneTilesets]);

/** Roles that may appear in a Zone, in the order of their introduction. None outside the 15 Zones. */
export function supportRolesOf(zoneId: string): readonly SupportRole[] {
  const at = ZONES.indexOf(zoneId);
  return SUPPORT_ROLES.filter((role) => at >= ZONES.indexOf(SUPPORT_FROM_ZONE[role]));
}
