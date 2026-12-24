/** Distances, durations and margins the bot decides with. */

import { MANUAL_GEAR_PICKUP_RADIUS } from '../../systems/loot';
import { PLAYER } from '../../tuning';

export const STALL_DISTANCE_METERS = 0.25;
export const STALL_TICK_LIMIT = 60;
// Allow several normal detours before giving up on optional loot.
export const DROP_STALL_LIMIT = 6 * STALL_TICK_LIMIT;
export const BACKTRACK_DURATION_TICKS = 28;
export const COMBAT_ENGAGE_RADIUS = 16;
/** This long next to an awake enemy without a hit, and the bot stops waiting for a better moment. */
export const PATIENCE_TICKS = 8 * 60;
export const DODGE_THREAT_RADIUS = 2.9;
export const BOSS_TELEGRAPH_DODGE_RADIUS = 5.5;
export const PROJECTILE_DODGE_RADIUS = 2.6;
export const PICKUP_APPROACH_RADIUS = MANUAL_GEAR_PICKUP_RADIUS - 0.35;
export const EXIT_APPROACH_RADIUS = PLAYER.stationRange - 0.75;
export const STIM_HP_RATIO = 0.48;
export const VENT_HAZARD_MARGIN = 0.65;
export const POOL_HAZARD_MARGIN = 0.45;
