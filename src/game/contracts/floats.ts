/** Shared enemy nameplate constants and view contract between HUD sync and overlay floats. */
import type { ThreatBandColor } from '../../sim/enemies';
import type { EnemyBar } from './hudState';

export const MAX_NAMEPLATE_RANGE_M = 14;

/** Extended nameplate view fields supported alongside base `EnemyBar`. */
export interface EnemyBarView extends EnemyBar {
  level?: number;
  spawnLevel?: number;
  energyPct?: number;
  shieldPct?: number;
  resourcePct?: number;
  hasEnergy?: boolean;
  caster?: boolean;
  onScreen?: boolean;
  hovered?: boolean;
  targeted?: boolean;
  distance?: number;
  priority?: number;
  w?: number;
  h?: number;
  threatBand?: ThreatBandColor;
  threatHex?: string;
}

export const MINIMAP_SAFE_WIDTH = 220;
export const MINIMAP_SAFE_HEIGHT = 235;
export const MINIMAP_SAFE_MIN_VIEWPORT_W = 900;

/** Common ordering for the projection budget and the final overlay. */
export function barPriority(elite: boolean, hpPct: number, distance: number): number {
  return (elite ? 10_000 : 0) + (100 - hpPct) * 50 + Math.round((MAX_NAMEPLATE_RANGE_M - distance) * 10);
}

export function underRadar(x: number, y: number, width: number): boolean {
  return width >= MINIMAP_SAFE_MIN_VIEWPORT_W && x >= width - MINIMAP_SAFE_WIDTH && y <= MINIMAP_SAFE_HEIGHT;
}
