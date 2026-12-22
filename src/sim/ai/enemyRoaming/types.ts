/** Names of the roaming behaviours, their phases, enemy rarities and patrol modes. */

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

export type RoamingBehavior = 'fixed_post' | 'small_corridor' | 'room_pack' | 'whole_map';

export type RoamingPhase = 'idle_scan' | 'patrol' | 'dwell' | 'chase' | 'return_to_post' | 'aggro';

export type EnemyRarity = 'common' | 'rare' | 'elite' | 'boss';

export type RareSpawnPolicy = 'never' | 'standard' | 'elevated';

export type PatrolMode = 'ping_pong' | 'loop';
